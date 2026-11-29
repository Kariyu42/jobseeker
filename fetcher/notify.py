"""Phone alerts through ntfy.sh (free, no account): one digest per run when something good is new.

Set the repository secret NTFY_TOPIC (a long random name; anyone who knows it can read it).
"""
from __future__ import annotations

import logging
import os
from datetime import datetime, time as dtime
from zoneinfo import ZoneInfo

import requests

log = logging.getLogger("jobseeker")
NTFY = "https://ntfy.sh/"


def site_url(cfg: dict) -> str:
    if cfg.get("site_url"):
        return cfg["site_url"].rstrip("/") + "/"
    repo = os.environ.get("GITHUB_REPOSITORY", "")
    if "/" in repo:
        owner, name = repo.split("/", 1)
        return f"https://{owner.lower()}.github.io/{name}/"
    return ""


def in_quiet_hours(now: datetime, cfg: dict) -> bool:
    q = cfg.get("alerts", {}).get("quiet_hours")
    if not q:
        return False
    tz = ZoneInfo(cfg.get("alerts", {}).get("timezone", "Europe/Paris"))
    start, end = (dtime.fromisoformat(x) for x in q.split("-"))
    t = now.astimezone(tz).time()
    return (start <= t or t < end) if start > end else (start <= t < end)


def pick(data: dict, since: str | None, cfg: dict) -> tuple[list[dict], list[dict]]:
    a = cfg.get("alerts", {})
    years = float(cfg.get("me", {}).get("years_experience", 2) or 2)
    since = since or ""
    is_new = lambda x: x.get("first_seen", "") > since and x.get("active", True) and not x.get("closed")
    quick = [m for m in data.get("missions", []) if m.get("quick_win") and is_new(m)]
    top = [j for j in data.get("jobs", []) if is_new(j) and j.get("eligibility") == "eligible"
           and j.get("score", 0) >= a.get("min_job_score", 75)
           and (not j.get("experience") or j["experience"]["min"] <= years + 1)]
    return sorted(quick, key=lambda m: -m["score"]), sorted(top, key=lambda j: -j["score"])


def build(quick: list[dict], top: list[dict], cfg: dict, now: datetime) -> dict | None:
    if not quick and not top:
        return None
    n = cfg.get("alerts", {}).get("max_items", 5)
    parts = []
    if quick:
        parts.append(f"{len(quick)} new quick win{'s' if len(quick) > 1 else ''}")
    if top:
        parts.append(f"{len(top)} top job{'s' if len(top) > 1 else ''}")
    lines = []
    for m in quick[:n]:
        b = (m.get("budget") or {}).get("label", "")
        lines.append(f"⚡ {m['title']}" + (f" · {b}" if b else ""))
    for j in top[:max(0, n - len(lines))]:
        lines.append(f"🔎 {j['title']} · {j['company']}" + (f" · {j['salary']}" if j.get("salary") else ""))
    best_kind, best = ("mission", quick[0]) if quick else ("job", top[0])
    fresh_quick = any((now - datetime.fromisoformat(m["first_seen"])).total_seconds() < 6 * 3600 for m in quick)
    base = site_url(cfg)
    msg = {"title": "Jobseeker: " + " · ".join(parts), "message": "\n".join(lines),
           "priority": 4 if fresh_quick else 3, "tags": ["briefcase"]}
    if base:
        msg["click"] = f"{base}#{best_kind}/{best['id']}"
    return msg


def send_digest(data: dict, previous: dict, cfg: dict, now: datetime, post=None) -> dict:
    """Returns {'sent': bool, 'reason': str}. Updates data['last_alert_at'] when sent."""
    topic = os.environ.get("NTFY_TOPIC", "").strip()
    data["last_alert_at"] = previous.get("last_alert_at") or previous.get("generated_at")
    if not topic:
        return {"sent": False, "reason": "not configured (add NTFY_TOPIC secret)"}
    if in_quiet_hours(now, cfg):
        return {"sent": False, "reason": "quiet hours (will be included next run)"}
    quick, top = pick(data, data["last_alert_at"], cfg)
    msg = build(quick, top, cfg, now)
    if not msg:
        data["last_alert_at"] = now.isoformat()
        return {"sent": False, "reason": "nothing new"}
    msg["topic"] = topic
    post = post or (lambda body: requests.post(NTFY, json=body, timeout=15).raise_for_status())
    try:
        post(msg)
    except Exception as e:  # never fail the fetch because of an alert
        return {"sent": False, "reason": f"send failed: {e}"[:200]}
    data["last_alert_at"] = now.isoformat()
    return {"sent": True, "reason": msg["title"]}
