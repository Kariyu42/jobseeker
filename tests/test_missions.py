from datetime import datetime, timedelta, timezone

import pytest

from fetcher.missions import categorize, enrich_mission, parse_budget, process_missions
from fetcher.normalize import job
from fetcher.sources import codeur, freelancer, hn_freelance

NOW = datetime(2026, 11, 29, tzinfo=timezone.utc)
CFG = {"skills": {"docker": 2, "aws": 2, "linux": 2, "wordpress": 1}}


@pytest.mark.parametrize("text,label,eur,hourly", [
    ("Budget : 500 € à 1 000 €", "€500–€1 000", 1000, False),
    ("Budget : Moins de 500 €", "< €500", 500, False),
    ("Budget : 1 000 € à 10 000 €", "€1 000–€10 000", 10000, False),
    ("Need help (Budget: $30 - $250 USD, Jobs: Linux)", "$30–$250", 230, False),
    ("Budget: $15 - $25 USD / hour", "$15–$25/h", 23, True),
    ("Budget: €8 - €30 EUR", "€8–€30", 30, False),
    ("Budget: ₹600 - ₹1500 INR", "₹600–₹1 500 (≈ €7–€16)", 16, False),
])
def test_parse_budget(text, label, eur, hourly):
    b = parse_budget(text)
    assert b["label"] == label and b["eur_max"] == eur and b["hourly"] == hourly


def test_no_budget():
    assert parse_budget("We need a DevOps person for 3 months") is None


def test_categories():
    assert categorize("Migration serveur OVH vers Scaleway", "", CFG) == "infra"
    assert categorize("Création site vitrine WordPress", "", CFG) == "website"
    assert categorize("Logo pour boulangerie", "", CFG) is None


def mk(title, desc="", source="codeur", days=1):
    return job(source=source, key=title, title=title, company="c", url="https://x/" + title,
               posted_at=(NOW - timedelta(days=days)).isoformat(), description=desc, location="France")


def test_enrich_and_quick_win():
    m = mk("Corriger erreur SSL sur mon site WordPress", "Budget : Moins de 500 €")
    assert enrich_mission(m, CFG, NOW)
    assert m["category"] == "infra" and m["quick_win"]  # SSL fix = infra work, even on WordPress and m["budget"]["label"] == "< €500"
    assert "subscription" in m["reply_how"] and m["client_country"] == "France"
    big = mk("Plateforme SaaS complète sur AWS avec Kubernetes", "Budget : 10 000 € à 30 000 €")
    assert enrich_mission(big, CFG, NOW) and not big["quick_win"] and big["category"] == "infra"


def test_irrelevant_and_excluded_dropped():
    assert not enrich_mission(mk("Logo moderne pour restaurant", "site web"), CFG, NOW)
    assert not enrich_mission(mk("Rédaction d'articles de blog"), CFG, NOW)


def test_board_contract_roles_become_infra_missions():
    j = mk("DevOps Engineer (contract)", source="remotive")
    j["job_type"] = "contract"
    assert enrich_mission(j, CFG, NOW) and j["category"] == "infra" and not j["quick_win"]
    assert "job board" in j["reply_how"]


def test_freshness_drives_score_and_age_limit():
    fresh, old = mk("Installer Docker sur VPS", days=0), mk("Installer Docker sur VPS ", days=10)
    out = process_missions([fresh, old, mk("Installer Docker", days=30)], CFG, NOW)
    assert len(out) == 2 and out[0]["score"] > out[1]["score"]


RSS = """<?xml version="1.0"?><rss><channel>
<item><title>{t}</title><link>https://example.com/p/1</link><guid>https://example.com/p/1</guid>
<description>{d}</description><pubDate>Fri, 27 Nov 2026 10:00:00 +0000</pubDate><category>Linux</category></item>
</channel></rss>"""


def test_codeur_parser():
    (j,) = codeur.parse(RSS.format(t="Migration serveur", d="&lt;p&gt;Budget : 500 € à 1 000 €&lt;/p&gt;"))
    assert j["source"] == "codeur" and j["location"] == "France" and "500" in j["description"]


def test_freelancer_parser_strips_repost_counter():
    (j,) = freelancer.parse(RSS.format(t="Fix my AWS EC2 -- 2", d="Help (Budget: $30 - $250 USD, Jobs: AWS)"))
    assert j["title"] == "Fix my AWS EC2" and j["location"] == "Worldwide"


def test_hn_freelance_parser():
    assert hn_freelance.latest_thread_id({"hits": [
        {"title": "Ask HN: Who is hiring? (November 2026)", "objectID": "1"},
        {"title": "Ask HN: Freelancer? Seeking freelancer? (November 2026)", "objectID": "2"}]}) == "2"
    data = {"children": [
        {"id": 5, "author": "acme", "created_at_i": 1764000000,
         "text": "SEEKING FREELANCER | Remote | DevOps to set up CI/CD on AWS<p>Email me.</p>"},
        {"id": 6, "author": "bob", "created_at_i": 1764000000, "text": "SEEKING WORK | Paris | Go dev"},
    ]}
    (j,) = hn_freelance.parse_thread(data)
    assert j["title"] == "DevOps to set up CI/CD on AWS" and j["location"] == "Remote"


@pytest.mark.parametrize("title,desc,keep", [
    ("Build Mac US Stock Trading Bot", "Python, deploy on AWS cloud server with docker", False),
    ("Hands-On AWS Azure DevOps Training", "teach me", False),
    ("Créer une IA personnelle", "hébergée sur un serveur", False),
    ("Python API for CRM-Email Sync", "runs on AWS", False),
    ("Need help with my website", "WordPress site on OVH, SSL broken, nginx", True),
    ("Configurer un VPS pour mon application", "", True),
])
def test_relevance_on_real_examples(title, desc, keep):
    assert enrich_mission(mk(title, desc), CFG, NOW) is keep


def test_quick_win_is_selective():
    small_but_vague = mk("Backend Enhancement & AWS Optimization", "Budget: $30 - $250 USD")
    fix = mk("Fix 502 error on nginx server", "Budget: $30 - $250 USD")
    big_fix = mk("Migrate our whole platform to Kubernetes", "Budget : 10 000 € à 30 000 €")
    for m in (small_but_vague, fix, big_fix):
        enrich_mission(m, CFG, NOW)
    assert (small_but_vague["quick_win"], fix["quick_win"], big_fix["quick_win"]) == (False, True, False)


def test_inr_budget_shows_euro_approx():
    assert parse_budget("Budget: ₹12500 - ₹37500 INR")["label"] == "₹12 500–₹37 500 (≈ €138–€412)"


def test_tiny_budgets_dropped():
    assert not enrich_mission(mk("Quick WordPress fix", "Budget: ₹100 - ₹400 INR"), CFG, NOW)
    assert enrich_mission(mk("Quick WordPress fix", "no budget given"), CFG, NOW)


def test_home_country_clients_get_a_bonus():
    cfg = {**CFG, "me": {"home_country": "France"}}
    fr, ww = mk("Migration de site internet", "Budget : Moins de 500 €"), mk("Migration de site internet ", "Budget : Moins de 500 €", source="freelancer")
    enrich_mission(fr, cfg, NOW); enrich_mission(ww, cfg, NOW)
    assert fr["client_country"] == "France" and fr["score"] == ww["score"] + 8


def test_old_labels_are_re_evaluated():
    m = mk("Build Mac US Stock Trading Bot", "deploy on AWS")
    m.update({"category": "infra", "quick_win": True, "budget": {"label": "$30", "eur_max": 28, "hourly": False}})
    assert not enrich_mission(m, CFG, NOW)


def test_hn_picks_newest_thread_and_broad_match():
    hits = {"hits": [
        {"title": "Ask HN: Freelancer? Seeking freelancer? (October 2025)", "objectID": "old", "created_at_i": 1},
        {"title": "Ask HN: Freelancer? Seeking freelancer? (November 2026)", "objectID": "new", "created_at_i": 9}]}
    assert hn_freelance.latest_thread_id(hits) == "new"
    data = {"children": [{"id": 7, "author": "x", "created_at_i": 1764000000,
                          "text": "Acme (YC) | Remote | We are looking for a freelancer to set up Terraform on AWS<p>..."}]}
    assert len(hn_freelance.parse_thread(data)) == 1
