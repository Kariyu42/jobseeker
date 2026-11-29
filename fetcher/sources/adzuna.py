"""Adzuna France: job aggregator API, remote/télétravail DevOps roles in France.

Free key from developer.adzuna.com; add ADZUNA_APP_ID and ADZUNA_APP_KEY as repository secrets.
"""
import logging
import os
import re

from ..normalize import fmt_salary, job

log = logging.getLogger("jobseeker")
URL = "https://api.adzuna.com/v1/api/jobs/fr/search/{page}"
QUERIES = ["devops", "sre", "kubernetes", "ingénieur cloud"]
REMOTE_RE = re.compile(r"t[ée]l[ée]travail|remote|full[- ]remote|à distance", re.I)


def parse(data) -> list[dict]:
    out = []
    for r in (data or {}).get("results", []):
        text = f"{r.get('title', '')} {r.get('description', '')}"
        if not REMOTE_RE.search(text):
            continue
        loc = (r.get("location") or {}).get("display_name", "")
        out.append(job(
            source="adzuna", key=r.get("id"), title=r.get("title", ""),
            company=(r.get("company") or {}).get("display_name") or "Unknown",
            url=r.get("redirect_url", ""), posted_at=r.get("created"),
            tags=[r.get("contract_type") or "", r.get("contract_time") or ""],
            salary=fmt_salary(r.get("salary_min"), r.get("salary_max"), "EUR") if r.get("salary_is_predicted") in (0, "0", None) else "",
            location=f"{loc}, France" if loc and "france" not in loc.lower() else (loc or "France"),
            description=r.get("description", ""), job_type=r.get("contract_type") or "",
        ))
    return out


def fetch(http) -> list[dict]:
    app_id, key = os.environ.get("ADZUNA_APP_ID"), os.environ.get("ADZUNA_APP_KEY")
    if not app_id or not key:
        log.info("adzuna: not configured (add ADZUNA_APP_ID / ADZUNA_APP_KEY secrets)")
        return []
    out = []
    for q in QUERIES:
        r = http.s.get(URL.format(page=1), params={"app_id": app_id, "app_key": key, "what": q,
                                                   "results_per_page": 50, "max_days_old": 14},
                       timeout=30)
        r.raise_for_status()
        out += parse(r.json())
    return out
