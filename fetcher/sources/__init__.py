"""Each source module exposes `fetch(http) -> list[dict]` built with normalize.job()."""
from . import adzuna, arbeitnow, codeur, francetravail, freelancer, himalayas, hn, hn_freelance, jobicy, remoteok, remotive, weworkremotely, workingnomads

ALL = {
    "remoteok": remoteok.fetch,
    "remotive": remotive.fetch,
    "arbeitnow": arbeitnow.fetch,
    "himalayas": himalayas.fetch,
    "jobicy": jobicy.fetch,
    "weworkremotely": weworkremotely.fetch,
    "workingnomads": workingnomads.fetch,
    "hackernews": hn.fetch,
    # French sources: need free API keys (repository secrets); skipped when absent
    "francetravail": francetravail.fetch,
    "adzuna": adzuna.fetch,
}

# Freelance mission feeds (short projects). Contract/freelance roles from the job
# boards above are added to missions too (see fetcher/missions.py).
MISSIONS = {
    "codeur": codeur.fetch,
    "freelancer": freelancer.fetch,
    "hn_freelance": hn_freelance.fetch,
}
