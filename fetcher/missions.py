"""Freelance missions: relevance, category, budget, quick-win flag and score.

A mission is a normal job dict (see normalize.job) plus:
    kind="mission", category ("infra" | "website"), budget {label, eur_max, hourly},
    quick_win (bool), client_country, platform, reply_how, score, skills
"""
from __future__ import annotations

import re
from datetime import datetime

from .contacts import find_contact_email
from .score import age_days, matched_skills

DEFAULT_INFRA = ["devops", "sysadmin", "server", "serveur", "vps", "docker", "kubernetes", "k8s", "aws",
                 "azure", "gcp", "google cloud", "cloud", "linux", "nginx", "apache", "ci/cd", "pipeline",
                 "deploy", "déploiement", "déployer", "hosting", "hébergement", "migration", "ssl", "https",
                 "dns", "backup", "sauvegarde", "monitoring", "terraform", "ansible", "infrastructure",
                 "proxmox", "database", "postgres", "mysql", "cpanel", "plesk", "ovh", "scaleway"]
DEFAULT_WEBSITE = ["site web", "website", "site internet", "wordpress", "landing page", "site vitrine",
                   "e-commerce", "ecommerce", "woocommerce", "shopify", "prestashop", "webflow", "web app"]
DEFAULT_EXCLUDE = ["logo", "graphic design", "graphiste", "rédaction", "redaction", "copywriting",
                   "traduction", "translation", "community manager", "video", "vidéo", "montage",
                   "illustration", "data entry", "saisie", "seo only", "voice over", "tiktok", "instagram",
                   "training", "trainer", "mentor", "tutor", "tutoring", "course", "formation", "cours",
                   "trading bot", "crypto", "nft", "game", "jeu", "android app", "ios app", "mobile app"]
QUICK_RE = re.compile(
    r"\b(fix|bug|error|erreur|issue|problème|probleme|broken|cassé|down|urgent|asap|install|installation|"
    r"setup|set up|configure|configuration|configurer|migrat\w*|transfer|renew|ssl|https|dns|backup|"
    r"sauvegarde|update|mise à jour|debug|dépannage|depannage|small|petit|quick|rapide|corriger|réparer|repair)\b", re.I)
CONTRACT_RE = re.compile(r"contract|freelance|contractor|temporary|temp\b|part[- ]time|b2b|mission", re.I)

REPLY_HOW = {
    "codeur": "Reply on Codeur.com. Sending an offer needs a paid Codeur subscription; a free account only gets the project alerts by email.",
    "freelancer": "Bid on Freelancer.com. Free accounts get a limited number of bids per month, and the platform takes a fee on projects you win.",
    "hn_freelance": "Email the poster directly (contact is usually in the post). Free, and you talk to the decision maker.",
}
BOARD_REPLY = "Apply on the job board (free). It's a contract/freelance role, so you'd invoice as a freelancer (e.g. micro-entreprise) or via portage salarial."
CLIENT_COUNTRY = {"codeur": "France", "freelancer": "Worldwide"}

# Rough conversion to euros, only for sorting/quick-win thresholds (not shown as exact).
TO_EUR = {"EUR": 1.0, "USD": 0.92, "GBP": 1.17, "CAD": 0.67, "AUD": 0.6, "INR": 0.011, "CHF": 1.05,
          "NZD": 0.55, "SGD": 0.68, "HKD": 0.12, "PHP": 0.016, "PKR": 0.0033}
SYMBOL = {"€": "EUR", "$": "USD", "£": "GBP", "₹": "INR"}
CUR_RE = r"(€|\$|£|₹|EUR|USD|GBP|CAD|AUD|INR|CHF|NZD|SGD|HKD|PHP|PKR)"
NUM_RE = r"(\d{1,3}(?:[   .,]\d{3})+|\d+(?:[.,]\d+)?)\s*[kK]?"
BUDGET_RE = re.compile(r"budget\s*:?\s*(.{0,80})", re.I)
HOURLY_RE = re.compile(r"/\s*h(?:our|r)?\b|per hour|hourly|par heure|/heure|\bTJM\b|par jour|/day|per day", re.I)


def _num(tok: str) -> float:
    t = tok.strip().lower()
    mult = 1000 if t.endswith("k") else 1
    t = t.rstrip("k").strip()
    if re.fullmatch(r"\d{1,3}(?:[   .,]\d{3})+", t):
        t = re.sub(r"[   .,]", "", t)
    else:
        t = t.replace(",", ".")
    return float(t) * mult


def parse_budget(text: str) -> dict | None:
    """'Budget : 500 € à 1 000 €' / 'Budget: $30 - $250 USD' / 'Moins de 500 €' -> {label, eur_max, hourly}."""
    if not text:
        return None
    m = BUDGET_RE.search(text)
    seg = m.group(1) if m else text
    curs = re.findall(CUR_RE, seg)
    nums = [n for n in re.findall(NUM_RE, seg)][:2]
    if not curs or not nums:
        return None
    codes = [c for c in curs if c not in SYMBOL]  # an explicit code ("USD") beats a symbol ("$")
    cur = codes[0] if codes else SYMBOL[curs[0]]
    vals = []
    for n in nums:
        try:
            vals.append(_num(n))
        except ValueError:
            pass
    if not vals:
        return None
    lo, hi = vals[0], vals[-1]
    hourly = bool(HOURLY_RE.search(seg[:60]))
    less = re.search(r"moins de|less than|under|<", seg, re.I)
    sym = {v: k for k, v in SYMBOL.items()}.get(cur)

    def fmt(v):
        s = f"{v:,.0f}".replace(",", " ")
        return f"{sym}{s}" if sym else f"{s} {cur}"

    if less:
        label = f"< {fmt(hi)}"
    elif lo != hi:
        label = f"{fmt(lo)}–{fmt(hi)}"
    else:
        label = fmt(hi)
    if cur != "EUR" and cur in TO_EUR:
        lo_e, hi_e = round(lo * TO_EUR[cur]), round(hi * TO_EUR[cur])
        approx = f"€{lo_e:,}–€{hi_e:,}" if lo != hi and not less else f"€{hi_e:,}"
        if cur not in ("USD", "GBP", "CHF"):  # $/£ are familiar enough; show € for the rest
            label += f" (≈ {approx.replace(',', ' ')})"
    if hourly:
        label += "/h"
    return {"label": label, "eur_max": round(hi * TO_EUR.get(cur, 1.0)), "hourly": hourly, "currency": cur}


def _hits(words, text: str) -> int:
    return sum(1 for w in words if re.search(rf"(?<![a-z0-9]){re.escape(w)}(?![a-z0-9])", text, re.I))


def categorize(title: str, text: str, cfg: dict) -> str | None:
    """infra | website | None. Needs a keyword in the title, or 3+ distinct ones in the text."""
    mc = cfg.get("missions", {})
    infra = mc.get("infra_keywords", DEFAULT_INFRA)
    web = mc.get("website_keywords", DEFAULT_WEBSITE)
    ti, tw = _hits(infra, title), _hits(web, title)
    di, dw = _hits(infra, text), _hits(web, text)
    if ti + tw == 0 and di + dw < 3:
        return None  # one passing mention ("hosted on AWS") isn't the job
    i, w = 2 * ti + di, 2 * tw + dw
    return "infra" if i >= w else "website"


def excluded(title: str, cfg: dict) -> bool:
    return _hits(cfg.get("missions", {}).get("exclude_keywords", DEFAULT_EXCLUDE), title) > 0


def is_contract(j: dict) -> bool:
    return bool(CONTRACT_RE.search(j.get("job_type", "") or "")) or "contract" in [t.lower() for t in j.get("tags", [])]


def mission_score(m: dict, cfg: dict, now: datetime | None = None) -> tuple[int, list[str]]:
    skills = cfg.get("skills", {})
    hits = matched_skills(m, skills)
    w = sum(skills[s] for s in hits)
    pts = min(35, round(35 * w / 8))
    age = age_days(m, now)
    pts += 15 if age is None else 30 if age <= 1 else 22 if age <= 3 else 12 if age <= 7 else 5 if age <= 14 else 0
    pts += 15 if m.get("quick_win") else 0
    pts += 10 if m.get("budget") else 0
    pts += 10 if m.get("category") == "infra" else 6
    home = str(cfg.get("me", {}).get("home_country", "")).lower()
    if home and str(m.get("client_country", "")).lower() == home:
        pts += 8  # same country/language: easiest first clients, no currency or timezone friction
    return max(0, min(100, pts)), hits


def enrich_mission(m: dict, cfg: dict, now: datetime) -> bool:
    """Fill mission fields in place. False if it's not a relevant mission."""
    text = m.get("_fulltext") or m.get("description", "")
    from_board = m["source"] not in REPLY_HOW
    for k in ("category", "budget", "quick_win"):  # always re-evaluate with today's rules
        m.pop(k, None)
    if excluded(m["title"], cfg):
        return False
    cat = categorize(m["title"], text, cfg)
    if not cat:
        if not from_board:
            return False
        cat = "infra"  # contract roles from the DevOps job boards
    m["kind"] = "mission"
    m["category"] = cat
    m["budget"] = parse_budget(m["title"] + " " + text) or (
        {"label": m["salary"], "eur_max": None, "hourly": False, "currency": ""} if m.get("salary") else None)
    b = m["budget"] or {}
    floor = cfg.get("missions", {}).get("min_budget_eur", 50)
    if not from_board and b.get("eur_max") is not None and not b.get("hourly") and b["eur_max"] < floor:
        return False  # not worth your time
    cap = cfg.get("missions", {}).get("quick_win_max_eur", 1000)
    big = bool(b.get("eur_max")) and (b.get("hourly") or b["eur_max"] > cap)
    # quick win = clearly small task ("fix", "install", "migrate", "SSL"...) without a big budget
    m["quick_win"] = not from_board and bool(QUICK_RE.search(m["title"])) and not big
    m["platform"] = m["source"]
    m["client_country"] = CLIENT_COUNTRY.get(m["source"]) or m.get("location") or "See posting"
    m["reply_how"] = REPLY_HOW.get(m["source"], BOARD_REPLY)
    m["contact_email"] = find_contact_email(text) or m.get("contact_email")
    m["score"], m["skills"] = mission_score(m, cfg, now)
    return True


def process_missions(raw: list[dict], cfg: dict, now: datetime) -> list[dict]:
    max_age = cfg.get("missions", {}).get("max_age_days", 14)
    out, seen = [], set()
    for m in raw:
        if not m.get("title") or not m.get("url") or m["id"] in seen:
            continue
        a = age_days(m, now)
        if a is not None and a > max_age:
            continue
        if enrich_mission(m, cfg, now):
            seen.add(m["id"])
            out.append(m)
    return out
