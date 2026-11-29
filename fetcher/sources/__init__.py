"""Each source module exposes `fetch(http) -> list[dict]` built with normalize.job()."""
from . import arbeitnow, codeur, freelancer, himalayas, hn, hn_freelance, jobicy, remoteok, remotive, weworkremotely, workingnomads

ALL = {
    "remoteok": remoteok.fetch,
    "remotive": remotive.fetch,
    "arbeitnow": arbeitnow.fetch,
    "himalayas": himalayas.fetch,
    "jobicy": jobicy.fetch,
    "weworkremotely": weworkremotely.fetch,
    "workingnomads": workingnomads.fetch,
    "hackernews": hn.fetch,
}

# Freelance mission feeds (short projects). Contract/freelance roles from the job
# boards above are added to missions too (see fetcher/missions.py).
MISSIONS = {
    "codeur": codeur.fetch,
    "freelancer": freelancer.fetch,
    "hn_freelance": hn_freelance.fetch,
}
