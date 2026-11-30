"""Find an application email address in a posting (only when it's clearly meant for applying)."""
from __future__ import annotations

import re

EMAIL_RE = re.compile(r"(?<![\w.+-])([a-z0-9][a-z0-9._%+-]{0,63}@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,24})(?![\w-])", re.I)
GOOD_LOCAL = re.compile(r"^(apply|applications?|jobs?|careers?|career|hiring|hr|talent|recruit\w*|recrutement|rh|"
                        r"candidatures?|emploi|work|join|joinus|join-us|hello|contact)$", re.I)
BAD_LOCAL = re.compile(r"no-?reply|do-?not-?reply|privacy|gdpr|dpo|support|abuse|security|billing|invoice|legal|press|"
                       r"accommodat|accessib|disabilit|\bada\b|eeo|benefits|payroll|compliance|"
                       r"unsubscribe|newsletter|sales|marketing|info@?$", re.I)
CONTEXT_RE = re.compile(
    r"(send|email|e-mail|mail|apply|reach out|contact|write|drop)\b[^.\n]{0,60}$|"
    r"(envoy\w*|adress\w*|postul\w*|candidat\w*|écri\w*|contact\w*)\b[^.\n]{0,60}$", re.I)
ASSET_RE = re.compile(r"\.(png|jpe?g|gif|svg|webp|css|js)$", re.I)


def find_contact_email(text: str) -> str | None:
    """Return the most likely application email, or None."""
    if not text:
        return None
    best, best_rank = None, 0
    for m in EMAIL_RE.finditer(text):
        addr = m.group(1).strip(".").lower()
        local = addr.split("@", 1)[0]
        if ASSET_RE.search(addr) or BAD_LOCAL.search(local) or "example." in addr:
            continue
        before = text[max(0, m.start() - 80):m.start()]
        rank = 0
        if GOOD_LOCAL.match(local):
            rank = 2
        if CONTEXT_RE.search(before):
            rank += 2
        if rank > best_rank:
            best, best_rank = addr, rank
    return best if best_rank >= 2 else None
