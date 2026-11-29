from datetime import datetime, timedelta, timezone

import pytest

from fetcher.experience import extract, junior_flag
from fetcher.linkcheck import check_links, verdict
from fetcher.notify import build, in_quiet_hours, pick, send_digest
from fetcher.skillgap import report
from fetcher.sources import adzuna, francetravail

NOW = datetime(2026, 11, 30, 12, tzinfo=timezone.utc)


# ---------- junior-friendly ----------
@pytest.mark.parametrize("text,title,flag", [
    ("We need 1-2 years of experience.", "DevOps Engineer", True),
    ("Great team.", "Junior Cloud Engineer", True),
    ("Débutant accepté.", "Ingénieur DevOps", True),
    ("No experience required, we'll train you.", "Cloud Support", True),
    ("You will mentor junior engineers. 5+ years of experience.", "Senior SRE", False),
    ("You will mentor junior engineers.", "DevOps Engineer", False),
    ("5+ years of experience; junior developers welcome to apply", "Platform Engineer", False),
    ("Great team.", "DevOps Engineer", False),
])
def test_junior_flag(text, title, flag):
    assert junior_flag(text, title, extract(text, title))[0] is flag


# ---------- skill gap ----------
def test_skill_gap_counts_reachable_jobs_only():
    cfg = {"me": {"years_experience": 2}, "skills": {"docker": 2, "k8s": 3}}
    mk = lambda d, where="from_home", mn=2: {"title": "DevOps", "description": d, "where": where,
                                             "experience": {"min": mn}}
    jobs = [mk("Terraform and Kubernetes"), mk("Terraform, Docker"), mk("terraform helm"),
            mk("Terraform", where="not_allowed"), mk("Terraform", mn=8)]
    r = report(jobs, cfg)
    assert r["considered"] == 3
    assert r["missing"][0] == {"skill": "terraform", "pct": 100, "project_idea": r["missing"][0]["project_idea"]}
    assert "Terraform" in r["missing"][0]["project_idea"]
    assert {h["skill"] for h in r["have"]} == {"kubernetes", "docker"}


# ---------- link check ----------
@pytest.mark.parametrize("url,status,final,text,v", [
    ("https://b.com/jobs/123", 404, None, "", "closed"),
    ("https://b.com/jobs/123", 410, None, "", "closed"),
    ("https://b.com/jobs/123", 200, "https://b.com/", "", "closed"),
    ("https://b.com/jobs/123", 200, "https://b.com/jobs/123", "<h1>This job has expired</h1>", "closed"),
    ("https://b.com/p/1", 200, "https://b.com/p/1", "Cette offre n'est plus disponible", "closed"),
    ("https://b.com/jobs/123", 403, None, "", "unknown"),
    ("https://b.com/jobs/123", 429, None, "", "unknown"),
    ("https://b.com/jobs/123", None, None, "", "unknown"),
    ("https://b.com/jobs/123", 200, "https://b.com/jobs/123", "Apply now", "open"),
])
def test_verdict(url, status, final, text, v):
    assert verdict(url, status, final, text) == v


def test_check_links_daily_and_skips():
    items = [{"source": "remoteok", "url": "https://x/1"},
             {"source": "remoteok", "url": "https://x/2", "link_checked_at": NOW.isoformat()},
             {"source": "hackernews", "url": "https://news.ycombinator.com/item?id=1"},
             {"source": "remoteok", "url": "https://x/3"}]
    probe = lambda u: (404, u, "") if u.endswith("/1") else (403, u, "")
    s = check_links(items, NOW, probe=probe)
    assert s == {"checked": 2, "closed": 1, "unknown": 1}
    assert items[0]["closed"] and not items[3].get("closed") and items[3]["link_checked_at"]  # unknown -> retried tomorrow


# ---------- alerts ----------
def _data():
    t_new, t_old = NOW.isoformat(), (NOW - timedelta(days=2)).isoformat()
    return {"missions": [
        {"id": "m1", "title": "Fix SSL", "quick_win": True, "score": 70, "first_seen": t_new, "budget": {"label": "€300"}},
        {"id": "m2", "title": "Old quick", "quick_win": True, "score": 90, "first_seen": t_old},
        {"id": "m3", "title": "Big project", "quick_win": False, "score": 95, "first_seen": t_new}],
        "jobs": [
        {"id": "j1", "title": "DevOps", "company": "A", "eligibility": "eligible", "score": 80, "first_seen": t_new, "experience": {"min": 2}},
        {"id": "j2", "title": "Staff SRE", "company": "B", "eligibility": "eligible", "score": 90, "first_seen": t_new, "experience": {"min": 8}},
        {"id": "j3", "title": "US only", "company": "C", "eligibility": "not_eligible", "score": 90, "first_seen": t_new}]}


CFG = {"me": {"years_experience": 2}, "alerts": {"min_job_score": 75, "max_items": 5, "quiet_hours": "23:00-07:00"},
       "site_url": "https://me.github.io/jobseeker"}


def test_pick_and_build():
    quick, top = pick(_data(), (NOW - timedelta(hours=6)).isoformat(), CFG)
    assert [m["id"] for m in quick] == ["m1"] and [j["id"] for j in top] == ["j1"]
    msg = build(quick, top, CFG, NOW)
    assert msg["title"] == "Jobseeker: 1 new quick win · 1 top job"
    assert msg["click"] == "https://me.github.io/jobseeker/#mission/m1" and msg["priority"] == 4
    assert "€300" in msg["message"]


def test_quiet_hours_paris():
    assert in_quiet_hours(datetime(2026, 11, 30, 23, 30, tzinfo=timezone.utc), CFG)       # 00:30 Paris
    assert not in_quiet_hours(datetime(2026, 11, 30, 12, 0, tzinfo=timezone.utc), CFG)


def test_send_digest(monkeypatch):
    sent = []
    prev = {"generated_at": (NOW - timedelta(hours=6)).isoformat()}
    monkeypatch.delenv("NTFY_TOPIC", raising=False)
    d = _data()
    assert send_digest(d, prev, CFG, NOW, post=sent.append)["reason"].startswith("not configured")
    monkeypatch.setenv("NTFY_TOPIC", "secret-topic")
    r = send_digest(d, prev, CFG, NOW, post=sent.append)
    assert r["sent"] and sent[0]["topic"] == "secret-topic" and d["last_alert_at"] == NOW.isoformat()
    # nothing new next time
    assert send_digest(_data() | {"missions": [], "jobs": []}, d, CFG, NOW + timedelta(hours=6), post=sent.append)["reason"] == "nothing new"
    # quiet hours: not sent, last_alert_at unchanged so next run includes them
    d2 = _data()
    night = datetime(2026, 11, 30, 23, 30, tzinfo=timezone.utc)
    assert not send_digest(d2, prev, CFG, night, post=sent.append)["sent"]
    assert d2["last_alert_at"] == prev["generated_at"]


# ---------- French sources ----------
def test_francetravail_parse():
    data = {"resultats": [
        {"id": "1A", "intitule": "Ingénieur DevOps H/F", "description": "Télétravail 3 jours/semaine. Kubernetes.",
         "dateCreation": "2026-11-28T10:00:00.000Z", "lieuTravail": {"libelle": "75 - Paris"},
         "entreprise": {"nom": "Acme"}, "typeContratLibelle": "Contrat à durée indéterminée",
         "experienceLibelle": "Débutant accepté", "salaire": {"libelle": "Annuel de 40000 Euros"}},
        {"id": "2B", "intitule": "Ingénieur DevOps", "description": "Sur site uniquement.",
         "lieuTravail": {"libelle": "69 - Lyon"}}]}
    (j,) = francetravail.parse(data)
    assert j["location"] == "Paris, France" and j["company"] == "Acme" and "Débutant accepté" in j["description"]
    assert j["url"].endswith("/detail/1A")


def test_adzuna_parse():
    data = {"results": [
        {"id": "9", "title": "DevOps Engineer (full remote)", "description": "AWS", "redirect_url": "https://adzuna/9",
         "created": "2026-11-28T10:00:00Z", "company": {"display_name": "Beta"}, "location": {"display_name": "Lyon"},
         "salary_min": 45000, "salary_max": 55000, "salary_is_predicted": "0", "contract_type": "permanent"},
        {"id": "10", "title": "DevOps Engineer", "description": "on site", "redirect_url": "https://adzuna/10"}]}
    (j,) = adzuna.parse(data)
    assert j["location"] == "Lyon, France" and j["salary"] == "€45k–€55k"


def test_sources_skip_without_keys(monkeypatch):
    for k in ("FT_CLIENT_ID", "FT_CLIENT_SECRET", "ADZUNA_APP_ID", "ADZUNA_APP_KEY"):
        monkeypatch.delenv(k, raising=False)
    assert francetravail.fetch(None) == [] and adzuna.fetch(None) == []


def test_francetravail_login_falls_back_and_reports(monkeypatch):
    monkeypatch.setenv("FT_CLIENT_ID", "id"); monkeypatch.setenv("FT_CLIENT_SECRET", "secret")

    class R:
        def __init__(self, code, body): self.status_code, self._b, self.ok = code, body, code < 400
        def json(self): return self._b
        def raise_for_status(self): pass

    scopes = []

    class S:
        def post(self, url, data, timeout):
            scopes.append(data["scope"])
            return R(400, {"error": "invalid_scope", "error_description": "bad"}) if "o2dsoffre" in data["scope"] else R(200, {"access_token": "tok"})
        def get(self, url, params, headers, timeout):
            assert headers["Authorization"] == "Bearer tok"
            return R(200, {"resultats": []})

    class H: s = S()
    assert francetravail.fetch(H()) == [] and scopes[:2] == ["api_offresdemploiv2 o2dsoffre", "api_offresdemploiv2"]

    class S2(S):
        def post(self, url, data, timeout): return R(400, {"error": "invalid_client", "error_description": "nope"})

    class H2: s = S2()
    with pytest.raises(RuntimeError, match="invalid_client"):
        francetravail.fetch(H2())


def test_credential_shape_never_leaks_values():
    cid, sec = "PAR_myapp_" + "a" * 64, "b" * 64
    out = francetravail.credential_shape(cid, sec)
    assert cid not in out and sec not in out and "starts with PAR_: True" in out and "64 chars (hex)" in out
    assert "SWAPPED" in francetravail.credential_shape(sec, cid)
    assert "whitespace" in francetravail.credential_shape("PAR_x y", sec)
