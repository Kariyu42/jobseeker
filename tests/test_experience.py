import pytest

from fetcher.experience import extract, from_text


@pytest.mark.parametrize("text,lo,hi", [
    ("You have 3+ years of experience in DevOps.", 3, None),
    ("3-5 years of professional experience with Kubernetes", 3, 5),
    ("3 to 5 years in a DevOps or SRE role", 3, 5),
    ("At least 4 years working with AWS", 4, None),
    ("Minimum of 2 years experience", 2, None),
    ("Three years of hands-on experience with Terraform", 3, None),
    ("5 yrs exp. with Linux", 5, None),
    ("7+ years as a software engineer", 7, None),
    ("Requirements: 2+ years in a similar role", 2, None),
    ("Vous avez 3 ans d'expérience en tant que DevOps", 3, None),
    ("Au moins 2 à 4 ans d’expérience", 2, 4),
    ("Une expérience de 5 ans minimum sur Kubernetes", 5, None),
    ("Du hast mindestens 3 Jahre Berufserfahrung", 3, None),
    ("2+ Jahre Erfahrung mit Kubernetes", 2, None),
    ("5+ years DevOps experience, 2+ years of experience with Go", 5, None),
])
def test_found(text, lo, hi):
    assert from_text(text) == (lo, hi)


@pytest.mark.parametrize("text", [
    "For over 20 years, Smartsheet has empowered teams.",
    "In 5 years of existence, we've managed to grow fast.",
    "Founded 12 years ago in Berlin.",
    "We provide 24/7 on-call support and a 401k.",
    "Salary 70,000 - 90,000 EUR. Contract for 2 years.",
    "Our customers have trusted us for 10 years.",
    "Applicants must be 18 years old.",
    "",
])
def test_not_a_requirement(text):
    assert from_text(text) is None


def test_estimates_when_posting_is_silent():
    assert extract("Great team.", "Senior DevOps Engineer")["label"] == "~5+ yrs"
    assert extract("Great team.", "Junior Cloud Engineer")["label"] == "~0–2 yrs"
    assert extract("Great team.", "Staff SRE")["label"] == "~8+ yrs"
    e = extract("Great team.", "DevOps Engineer")
    assert e == {"min": 2, "max": 5, "label": "~2–5 yrs", "source": "estimated"}
    assert extract("", "DevOps Engineer", tags=["Entry-level"])["min"] == 0


def test_posting_wins_over_title():
    e = extract("We need 2+ years of experience.", "Senior DevOps Engineer")
    assert e == {"min": 2, "max": None, "label": "2+ yrs", "source": "posting"}
