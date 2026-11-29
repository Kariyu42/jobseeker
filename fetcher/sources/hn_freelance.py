"""Hacker News monthly "Ask HN: Freelancer? Seeking freelancer?": SEEKING FREELANCER posts only.

Clients are usually founders or small teams; you reply by email (free).
"""
import re

from ..normalize import job, strip_html
import logging
import time

from .hn import ITEM

LATEST = "https://hn.algolia.com/api/v1/search_by_date?tags=story,author_whoishiring&query=freelancer&hitsPerPage=10"
log = logging.getLogger("jobseeker")

SEEKING_RE = re.compile(r"seeking\s+(?:a\s+)?freelancers?|hiring\s+(?:a\s+)?freelancers?|looking\s+for\s+(?:a\s+)?freelancers?", re.I)
LOC_RE = re.compile(r"(?:location|based in)\s*:?\s*([^|<\n]{2,60})", re.I)


def latest_thread_id(data) -> str | None:
    """Newest 'Freelancer? Seeking freelancer?' thread among the hits."""
    best = None
    for h in data.get("hits", []):
        t = (h.get("title") or "").lower()
        if "freelancer" in t and "seeking" in t:
            if best is None or (h.get("created_at_i") or 0) > (best.get("created_at_i") or 0):
                best = h
    return best.get("objectID") if best else None


def parse_thread(data) -> list[dict]:
    out = []
    for c in data.get("children", []):
        text = c.get("text") or ""
        first = strip_html(text.split("<p>")[0])[:300]
        if not SEEKING_RE.search(first[:150]):
            continue
        rest = SEEKING_RE.sub("", first).strip(" |:-–")
        parts = [p.strip() for p in re.split(r"\s*\|\s*", rest) if p.strip()]
        title = next((p for p in parts if len(p) > 8 and "http" not in p and not p.lower().startswith(("remote", "location"))), None)
        if not title:
            body = strip_html(text)
            title = (body[len(first):].strip() or first)[:90]
        loc = LOC_RE.search(first)
        out.append(job(
            source="hn_freelance", key=c.get("id"), title=title[:140], company=(c.get("author") or "HN client"),
            url=f"https://news.ycombinator.com/item?id={c.get('id')}",
            posted_at=c.get("created_at_i") or c.get("created_at"), tags=["hn"],
            location=(loc.group(1) if loc else ("Remote" if re.search(r"\bremote\b", first, re.I) else "")),
            description=text, job_type="freelance",
        ))
    return out


def fetch(http) -> list[dict]:
    hits = http.get_json(LATEST)
    tid = latest_thread_id(hits)
    newest = max((h.get("created_at_i") or 0 for h in hits.get("hits", [])), default=0)
    if tid and time.time() - newest > 45 * 86400:
        log.info("hn_freelance: newest 'Seeking freelancer' thread is older than 45 days; skipping")
        return []
    if not tid:
        log.info("hn_freelance: no 'Seeking freelancer' thread found")
        return []
    data = http.get_json(ITEM.format(id=tid))
    out = parse_thread(data)
    log.info("hn_freelance: thread %s (%s) has %d comments, %d seeking a freelancer",
             tid, data.get("title", "?"), len(data.get("children", [])), len(out))
    return out
