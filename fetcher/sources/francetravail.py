"""France Travail (ex Pôle emploi) official job offers API, French jobs with télétravail.

Free: create an app on francetravail.io, subscribe it to "API Offres d'emploi v2",
then add FT_CLIENT_ID and FT_CLIENT_SECRET as GitHub repository secrets.
"""
import logging
import os
import re

from ..normalize import fmt_salary, job

log = logging.getLogger("jobseeker")
TOKEN_URL = "https://entreprise.francetravail.fr/connexion/oauth2/access_token?realm=%2Fpartenaire"
SEARCH_URL = "https://api.francetravail.io/partenaire/offresdemploi/v2/offres/search"
KEYWORDS = ["devops", "kubernetes", "terraform", "sre", "cloud aws", "ingénieur système linux"]
REMOTE_RE = re.compile(r"t[ée]l[ée]travail|remote|full[- ]remote|à distance|teletravail", re.I)
EXP_RE = re.compile(r"(\d+)\s*an", re.I)


def _experience_text(r: dict) -> str:
    lib = r.get("experienceLibelle") or ""
    if re.search(r"d[ée]butant", lib, re.I):
        return "Débutant accepté."
    m = EXP_RE.search(lib)
    return f"{m.group(1)} ans d'expérience." if m else ""


def parse(data) -> list[dict]:
    out = []
    for r in (data or {}).get("resultats", []):
        desc = r.get("description") or ""
        if not REMOTE_RE.search(desc + " " + (r.get("intitule") or "")):
            continue  # on-site only: not what you're looking for
        sal = (r.get("salaire") or {}).get("libelle", "")
        lieu = (r.get("lieuTravail") or {}).get("libelle", "")
        lieu = re.sub(r"^\d+\s*-\s*", "", lieu)
        url = (r.get("origineOffre") or {}).get("urlOrigine") or \
            f"https://candidat.francetravail.fr/offres/recherche/detail/{r.get('id')}"
        out.append(job(
            source="francetravail", key=r.get("id"), title=r.get("intitule", ""),
            company=(r.get("entreprise") or {}).get("nom") or "Entreprise (France Travail)",
            url=url, posted_at=r.get("dateCreation"), tags=[r.get("typeContratLibelle") or ""],
            salary=fmt_salary(raw=sal), location=f"{lieu}, France" if lieu else "France",
            description=f"{desc}\n{_experience_text(r)}", job_type=r.get("typeContratLibelle") or "",
        ))
    return out


def credential_shape(cid: str, secret: str) -> str:
    """Describe the secrets' format WITHOUT revealing them (run logs of a public repo are public)."""
    def shape(v):
        kinds = []
        if re.fullmatch(r"[0-9a-f]+", v):
            kinds.append("hex")
        if any(c.isspace() for c in v):
            kinds.append("contains whitespace!")
        if any(c in "\"'" for c in v):
            kinds.append("contains quotes!")
        return f"{len(v)} chars" + (f" ({', '.join(kinds)})" if kinds else "")
    hint = ""
    if not cid.startswith("PAR_") and secret.startswith("PAR_"):
        hint = " -> looks SWAPPED: FT_CLIENT_ID should be the value starting with PAR_"
    elif not cid.startswith("PAR_"):
        hint = " -> client ID usually starts with PAR_"
    return f"client id {shape(cid)}, starts with PAR_: {cid.startswith('PAR_')}; secret {shape(secret)}{hint}"


def fetch(http) -> list[dict]:
    cid, secret = os.environ.get("FT_CLIENT_ID"), os.environ.get("FT_CLIENT_SECRET")
    if not cid or not secret:
        log.info("francetravail: not configured (add FT_CLIENT_ID / FT_CLIENT_SECRET secrets)")
        return []
    cid, secret = cid.strip().strip('"\''), secret.strip().strip('"\'')
    log.info("francetravail: %s", credential_shape(cid, secret))
    token = None
    errors = []
    for scope in ("api_offresdemploiv2 o2dsoffre", "api_offresdemploiv2",
                  f"api_offresdemploiv2 o2dsoffre application_{cid}"):
        tok = http.s.post(TOKEN_URL, data={"grant_type": "client_credentials", "client_id": cid,
                                           "client_secret": secret, "scope": scope}, timeout=30)
        if tok.ok:
            token = tok.json()["access_token"]
            break
        try:  # OAuth errors are like {"error": "invalid_scope", "error_description": "..."}; no secrets inside
            body = tok.json()
            errors.append(f"{tok.status_code} {body.get('error')}: {body.get('error_description', '')}"[:160])
        except ValueError:
            errors.append(f"{tok.status_code}")
    if not token:
        raise RuntimeError("France Travail login refused: " + " | ".join(errors) +
                           " (check the app is subscribed to 'API Offres d'emploi v2' and the secrets have no extra spaces)")
    headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}
    out = []
    for kw in KEYWORDS:
        r = http.s.get(SEARCH_URL, params={"motsCles": kw, "publieeDepuis": 7, "range": "0-149"},
                       headers=headers, timeout=30)
        if r.status_code == 204:
            continue
        r.raise_for_status()
        out += parse(r.json())
    return out
