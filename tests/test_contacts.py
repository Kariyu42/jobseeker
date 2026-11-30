import pytest

from fetcher.contacts import find_contact_email


@pytest.mark.parametrize("text,email", [
    ("Interested? Send your CV to jobs@acme.io", "jobs@acme.io"),
    ("Apply at careers@beta.com with a short note.", "careers@beta.com"),
    ("Please email jane.doe@startup.dev with your GitHub.", "jane.doe@startup.dev"),
    ("Envoyez votre candidature à recrutement@societe.fr", "recrutement@societe.fr"),
    ("Pour postuler : rh@entreprise.fr", "rh@entreprise.fr"),
    ("Contact: hello@tiny.co for details", "hello@tiny.co"),
])
def test_found(text, email):
    assert find_contact_email(text) == email


@pytest.mark.parametrize("text", [
    "Questions? noreply@acme.io",
    "Privacy requests: privacy@acme.io",
    "Our logo: logo@2x.png",
    "Bug reports to support@acme.io",
    "If you need an accommodation, email reasonable-accommodations@dataiku.com",
    "Accessibility requests: accessibility@acme.io",
    "We work with john@acme.io on the backend.",  # not an application address, no apply context
    "",
])
def test_ignored(text):
    assert find_contact_email(text) is None
