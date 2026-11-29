"""Freelancer.com: worldwide freelance projects, per-skill public RSS feeds.

Free accounts get a limited number of bids; the platform takes a fee on awarded projects.
"""
import re

from ..normalize import job
from .rss import items

URL = "https://www.freelancer.com/rss/job_{skill}.xml"
SKILLS = ["DevOps", "Linux", "Amazon-Web-Services", "Docker", "Kubernetes", "Cloud-Computing",
          "System-Admin", "WordPress", "Website-Design"]
# Titles often end with " -- 2" (repost counter); drop it.
REPOST_RE = re.compile(r"\s+--\s*\d+\s*$")


def parse(xml_text: str) -> list[dict]:
    out = []
    for it in items(xml_text):
        out.append(job(
            source="freelancer", key=it["guid"], title=REPOST_RE.sub("", it["title"]),
            company="Client on Freelancer.com", url=it["link"], posted_at=it["pubDate"],
            tags=it["categories"], location="Worldwide", description=it["description"],
            job_type="freelance",
        ))
    return out


def fetch(http) -> list[dict]:
    out = []
    for s in SKILLS:
        out += parse(http.get_text(URL.format(skill=s)))
    return out
