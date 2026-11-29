"""Hide postings that have closed (404/410, redirected to the board's home/search, or 'expired' pages).

Polite: each link at most once a day, limited per run, robots-blocked answers (403/429/5xx,
timeouts) count as 'unknown' and never hide anything.
"""
from __future__ import annotations

import logging
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from urllib.parse import urlparse

import requests

log = logging.getLogger("jobseeker")
CLOSED_TEXT_RE = re.compile(
    r"(this job (?:has )?expired|job (?:is )?no longer available|position (?:has been )?filled|"
    r"no longer accepting applications|this (?:job|position|listing) (?:has been )?closed|"
    r"offre (?:n'est )?plus disponible|offre (?:a été )?pourvue|annonce (?:a )?expiré|"
    r"project (?:is )?closed|ce projet est (?:clos|fermé))", re.I)
SKIP_SOURCES = {"hackernews", "hn_freelance"}  # HN comments don't "close"
HOME_PATHS = {"", "/", "/jobs", "/jobs/", "/remote-jobs", "/remote-jobs/", "/projects", "/search"}


def verdict(orig_url: str, status: int | None, final_url: str | None, text: str) -> str:
    """'closed' | 'open' | 'unknown'"""
    if status in (404, 410):
        return "closed"
    if status is None or status in (401, 403, 429) or status >= 500:
        return "unknown"
    if final_url and final_url != orig_url:
        op, fp = urlparse(orig_url), urlparse(final_url)
        if op.path not in HOME_PATHS and fp.path in HOME_PATHS:
            return "closed"
    if CLOSED_TEXT_RE.search(text or ""):
        return "closed"
    return "open"


def _probe(session, url: str):
    try:
        r = session.get(url, timeout=10, allow_redirects=True, stream=True)
        text = ""
        if "html" in r.headers.get("content-type", "") and r.status_code < 400:
            text = r.raw.read(60000, decode_content=True).decode("utf-8", "ignore")
        r.close()
        return r.status_code, r.url, text
    except requests.RequestException:
        return None, None, ""


def check_links(items: list[dict], now: datetime, max_checks: int = 300, probe=None) -> dict:
    """Update items in place (closed, link_checked_at). Returns a summary."""
    session = requests.Session()
    adapter = requests.adapters.HTTPAdapter(pool_connections=32, pool_maxsize=16)
    session.mount("https://", adapter)
    session.mount("http://", adapter)
    session.headers["User-Agent"] = "Mozilla/5.0 (compatible; jobseeker/1.0; link check)"
    probe = probe or (lambda url: _probe(session, url))
    day_ago = (now - timedelta(hours=24)).isoformat()
    due = [j for j in items if j.get("source") not in SKIP_SOURCES and j.get("url", "").startswith("http")
           and (j.get("link_checked_at") or "") < day_ago and not j.get("closed")]
    due = due[:max_checks]
    if not due:
        return {"checked": 0, "closed": 0, "unknown": 0}

    def one(j):
        status, final, text = probe(j["url"])
        return j, verdict(j["url"], status, final, text)

    closed = unknown = 0
    with ThreadPoolExecutor(max_workers=16) as ex:
        for j, v in ex.map(one, due):
            if v == "closed":
                j["closed"] = True
                closed += 1
            if v == "unknown":
                unknown += 1  # blocked/timeout: try again tomorrow, never hide
            j["link_checked_at"] = now.isoformat()
    log.info("link check: %d checked, %d closed, %d unknown", len(due), closed, unknown)
    return {"checked": len(due), "closed": closed, "unknown": unknown}
