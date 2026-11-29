"""How many years of experience a job asks for.

Reads the full description (English, French, German phrasings). If the posting
doesn't say, estimate from the title's seniority and mark it as estimated.

    extract(text, title, tags) -> {"min": 3, "max": 5, "label": "3–5 yrs", "source": "posting"}
"""
from __future__ import annotations

import re

from .score import job_level

WORDS = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8,
         "nine": 9, "ten": 10, "eleven": 11, "twelve": 12, "fifteen": 15,
         "un": 1, "deux": 2, "trois": 3, "quatre": 4, "cinq": 5,
         "zwei": 2, "drei": 3, "vier": 4, "fünf": 5}
NUM = r"(\d{1,2}|" + "|".join(WORDS) + r")"
DASH = r"(?:-|–|—|to|à|bis)"
MAX_YEARS = 15

# English (and the generic "N years" shape): context is checked separately.
EN_RE = re.compile(
    rf"(?<![\d/.,]){NUM}\s*(\+|plus)?\s*(?:{DASH}\s*{NUM}\s*\+?\s*)?(?:years?|yrs?)\b(?!\s*old)", re.I)
# French: "3 ans d'expérience", "3 à 5 ans d'expérience", "expérience de 3 ans"
FR_RE = re.compile(
    rf"(?<![\d/.,]){NUM}\s*(\+)?\s*(?:{DASH}\s*{NUM}\s*)?(?:ans|années)\s*(?:minimum\s*|au moins\s*)?(?:d['’]|de\s+)expérience", re.I)
FR2_RE = re.compile(
    rf"expérience\s+(?:professionnelle\s+)?(?:significative\s+)?(?:de|d['’]au moins|minimum(?: de)?|d['’]un minimum de|:)\s*{NUM}\s*(\+)?\s*(?:ans|années)", re.I)
# German: "3 Jahre Berufserfahrung", "mindestens 3 Jahre", "3+ Jahre Erfahrung"
DE_RE = re.compile(
    rf"(?<![\d/.,]){NUM}\s*(\+)?\s*(?:{DASH}\s*{NUM}\s*)?Jahre?n?\b(?:\s+\w+){{0,3}}?\s+\w*erfahrung", re.I)
DE2_RE = re.compile(rf"mindestens\s+{NUM}\s*(\+)?\s*Jahre?n?", re.I)

AFTER_OK = re.compile(
    r"experi|\bexp\b|professional|hands[- ]on|background|working (?:in|with|as|on)|industry|relevant|"
    r"\bin (?:a |an )?(?:devops|sre|site reliability|platform|infra|cloud|linux|production|similar|software|it\b|"
    r"engineering|operations|system|kubernetes|aws|azure|gcp|a similar|the field)|"
    r"\b(?:as|of) (?:a |an )?(?:devops|sre|platform|infra|cloud|systems?|software|site reliability|backend|linux)", re.I)
BEFORE_OK = re.compile(r"(at least|minimum(?: of)?|min\.|requires?|required|you have|you bring|you've got|with)\s*$", re.I)
REJECT = re.compile(
    r"found|existence|history|anniversar|in business|we['’]ve been|we have been|company|since|old\b|"
    r"customers|clients|warranty|age\b|aged|contract|visa|ago\b|over the (?:last|past)|for (?:over|more than)\s*$", re.I)


def _n(tok: str | None) -> int | None:
    if not tok:
        return None
    tok = tok.lower()
    return int(tok) if tok.isdigit() else WORDS.get(tok)


def _label(lo: int, hi: int | None, est: bool) -> str:
    core = f"{lo}–{hi} yrs" if hi is not None and hi != lo else f"{lo}+ yrs"
    return f"~{core}" if est else core


def _candidates(text: str):
    """Yield (min, max) for each experience requirement found in the text."""
    for m in EN_RE.finditer(text):
        lo, plus, hi = _n(m.group(1)), m.group(2), _n(m.group(3))
        before = text[max(0, m.start() - 30):m.start()]
        after = text[m.end():m.end() + 70]
        if REJECT.search(before[-20:]) or REJECT.search(after[:40]):
            continue
        if not (AFTER_OK.search(after) or BEFORE_OK.search(before)):
            continue
        yield lo, hi
    for rx in (FR_RE, DE_RE):
        for m in rx.finditer(text):
            yield _n(m.group(1)), _n(m.group(3))
    for rx in (FR2_RE, DE2_RE):
        for m in rx.finditer(text):
            yield _n(m.group(1)), None


def from_text(text: str) -> tuple[int, int | None] | None:
    found = [(lo, hi) for lo, hi in _candidates(text or "")
             if lo is not None and 0 <= lo <= MAX_YEARS and (hi is None or lo <= hi <= MAX_YEARS + 5)]
    if not found:
        return None
    # The real bar is the highest minimum asked ("5+ yrs DevOps, 2+ yrs Go" -> 5+)
    lo, hi = max(found, key=lambda x: (x[0], -(x[1] or 99)))
    return lo, hi


ESTIMATES = {0: (0, 2), 1: (2, 5), 2: (5, None), 3: (8, None)}
TAG_LEVEL = [(re.compile(r"entry|junior|graduate|intern", re.I), 0), (re.compile(r"mid", re.I), 1),
             (re.compile(r"senior", re.I), 2), (re.compile(r"staff|principal|lead|director|executive", re.I), 3)]


def estimate(title: str, tags=()) -> tuple[int, int | None]:
    level = job_level(title)
    if level == 1:  # title has no seniority word: try the board's seniority tag
        for t in tags or []:
            hit = next((lvl for rx, lvl in TAG_LEVEL if rx.search(str(t))), None)
            if hit is not None:
                level = hit
                break
    return ESTIMATES[level]


def extract(text: str, title: str = "", tags=()) -> dict:
    found = from_text(text)
    if found:
        lo, hi = found
        return {"min": lo, "max": hi, "label": _label(lo, hi, False), "source": "posting"}
    lo, hi = estimate(title, tags)
    return {"min": lo, "max": hi, "label": _label(lo, hi, True), "source": "estimated"}


# --- junior-friendly -------------------------------------------------------------
JUNIOR_TEXT_RE = re.compile(
    r"\b(junior|entry[- ]level|graduate|early[- ]career|young professional|"
    r"no (?:prior |previous )?experience (?:required|needed)|we(?:'ll| will) train you|"
    r"débutants? acceptés?|débutant\(e\)s? accepté|jeunes? diplômé|première expérience|"
    r"berufseinsteiger|einsteiger)\b", re.I)
NOT_REALLY_RE = re.compile(r"(mentor|coach|lead|manag|support|guide)\w*\s+(?:\w+\s+){0,2}$", re.I)


def junior_flag(text: str, title: str, exp: dict | None) -> tuple[bool, str]:
    """Is this realistic for ~2 years of experience? Returns (flag, short reason)."""
    if exp and exp.get("min", 0) >= 4:
        return False, ""
    if exp and exp.get("source") == "posting" and exp.get("min", 99) <= 2:
        return True, f"posting asks {exp['label']}"
    if exp and exp.get("source") == "estimated" and exp.get("min", 99) == 0:
        return True, "junior / entry-level title"
    for m in JUNIOR_TEXT_RE.finditer(f"{title}\n{text or ''}"):
        before = (f"{title}\n{text or ''}")[max(0, m.start() - 30):m.start()]
        if NOT_REALLY_RE.search(before):  # "mentor junior engineers" is not a junior role
            continue
        return True, f"says “{m.group(0)}”"
    return False, ""
