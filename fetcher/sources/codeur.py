"""Codeur.com: French freelance projects (small businesses: websites, servers, hosting...).

Public RSS search feeds, one per keyword. Reading is free; *replying* on Codeur
needs a paid Codeur subscription (a free account only gets email alerts).
"""
from urllib.parse import quote_plus

from ..normalize import job
from .rss import items

URL = "https://www.codeur.com/projects?format=rss&keywords={kw}&order=recent"
KEYWORDS = ["devops", "serveur", "hébergement", "docker", "aws", "linux", "kubernetes",
            "déploiement", "site web", "wordpress", "site vitrine"]


def parse(xml_text: str) -> list[dict]:
    out = []
    for it in items(xml_text):
        out.append(job(
            source="codeur", key=it["guid"], title=it["title"], company="Client on Codeur.com",
            url=it["link"], posted_at=it["pubDate"], tags=it["categories"],
            location="France", description=it["description"], job_type="freelance",
        ))
    return out


def fetch(http) -> list[dict]:
    out = []
    for kw in KEYWORDS:
        out += parse(http.get_text(URL.format(kw=quote_plus(kw))))
    return out
