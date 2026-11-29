"""End-to-end run with fake sources (no network)."""
import json
from datetime import datetime, timedelta, timezone

import pytest

from fetcher import main, sources
from fetcher.normalize import job


@pytest.fixture(autouse=True)
def no_network_missions(monkeypatch):
    """Tests replace the sources they need; mission feeds default to none (no real HTTP)."""
    monkeypatch.setattr(sources, "MISSIONS", {})
    monkeypatch.setattr(main, "check_links", lambda items, now, max_checks=300: {"checked": 0, "closed": 0, "unknown": 0})
    monkeypatch.delenv("NTFY_TOPIC", raising=False)


def fake_jobs():
    t = (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()
    mk = lambda **k: job(source="fake", url="https://example.com/" + k["key"], posted_at=t, **k)
    return [
        mk(key="1", title="DevOps Engineer", company="Acme", location="Europe", description="Kubernetes Terraform AWS"),
        mk(key="2", title="Senior SRE", company="Beta", location="USA only", description="k8s"),
        mk(key="3", title="Platform Engineer", company="Gamma", location="Remote", description="must be authorized to work in the US"),
        mk(key="4", title="Marketing Lead", company="Delta", location="Worldwide"),
    ]


def test_run_end_to_end(tmp_path, monkeypatch):
    def boom(http):
        raise RuntimeError("site down")

    monkeypatch.setattr(sources, "ALL", {"fake": lambda http: fake_jobs(), "broken": boom})
    out = tmp_path / "jobs.json"
    data = main.run(out_path=out)
    saved = json.loads(out.read_text())
    assert saved["sources"]["broken"]["error"].startswith("RuntimeError")
    assert saved["sources"]["fake"]["kept"] == 3
    by = {j["company"]: j for j in saved["jobs"]}
    assert by["Acme"]["eligibility"] == "eligible"
    assert by["Beta"]["eligibility"] == "not_eligible"
    assert by["Gamma"]["eligibility"] == "not_eligible"
    assert "_fulltext" not in by["Acme"]
    assert saved["jobs"][0]["company"] == "Acme"  # best score first
    # second run keeps first_seen
    data2 = main.run(out_path=out)
    assert {j["id"]: j["first_seen"] for j in data2["jobs"]} == {j["id"]: j["first_seen"] for j in data["jobs"]}


def test_failed_board_keeps_jobs_active_and_total_outage_writes_nothing(tmp_path, monkeypatch):
    out = tmp_path / "jobs.json"
    monkeypatch.setattr(sources, "ALL", {"fake": lambda http: fake_jobs()})
    main.run(out_path=out)
    before = out.read_text()

    def boom(http):
        raise RuntimeError("down")

    monkeypatch.setattr(sources, "ALL", {"fake": boom})
    assert main.run(out_path=out).get("failed")
    assert out.read_text() == before

    monkeypatch.setattr(sources, "ALL", {"fake": boom, "other": lambda http: []})
    data = main.run(out_path=out)
    assert data["jobs"] and all(j["active"] for j in data["jobs"])


def test_missions_end_to_end(tmp_path, monkeypatch):
    from fetcher.normalize import job as mkjob
    t = (datetime.now(timezone.utc) - timedelta(hours=5)).isoformat()

    def codeur_fake(http):
        return [mkjob(source="codeur", key="m1", title="Migration site WordPress vers nouveau serveur",
                      company="Client on Codeur.com", url="https://c/1", posted_at=t,
                      description="Budget : 500 € à 1 000 €", location="France", job_type="freelance"),
                mkjob(source="codeur", key="m2", title="Logo pour boulangerie", company="c", url="https://c/2",
                      posted_at=t, description="Budget : Moins de 500 €", location="France")]

    def board_fake(http):
        j = mkjob(source="board", key="b1", title="DevOps Engineer", company="Z", url="https://b/1",
                  posted_at=t, location="Europe", description="Kubernetes, 6-month contract", job_type="Contract")
        return fake_jobs() + [j]

    monkeypatch.setattr(sources, "ALL", {"board": board_fake})
    monkeypatch.setattr(sources, "MISSIONS", {"codeur": codeur_fake})
    data = main.run(out_path=tmp_path / "jobs.json")
    titles = {m["title"]: m for m in data["missions"]}
    assert set(titles) == {"Migration site WordPress vers nouveau serveur", "DevOps Engineer"}
    assert titles["Migration site WordPress vers nouveau serveur"]["quick_win"]
    assert data["sources"]["codeur"]["kept"] == 1
    assert data["mission_counts"]["total"] == 2
    # the contract role is still a normal job too, sharing its id (tracker status is shared)
    assert any(j["title"] == "DevOps Engineer" and j["company"] == "Z" for j in data["jobs"])
