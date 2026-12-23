"""Two public-domain lists from Wikidata: films with their release years, and Apple's numbers of singers."""

from __future__ import annotations

import csv
import io
import itertools
import json
import time
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

from .search import fold
from .source import AGENT
from .titles import table

PARTS = (1930, 1960, 1980, 1995, 2000, 2005, 2008, 2012, 2018, 2030)  # small enough for one question each
FAR = 15  # years


def _ask(query: str, kind: str) -> bytes:
    body = urllib.parse.urlencode({"query": query}).encode()
    ask = urllib.request.Request("https://query.wikidata.org/sparql", data=body, headers=AGENT | {"Accept": kind})
    with urllib.request.urlopen(ask, timeout=90) as reply:
        return reply.read()


def fetch_films(out: Path, log=print) -> None:
    """films.tsv: name and year of films from India and Pakistan. Wikidata allows about one long question a minute."""
    rows = set()
    for a, b in itertools.pairwise(PARTS):
        text = _ask(
            f"""SELECT ?film ?name (YEAR(MIN(?d)) AS ?year) WHERE {{ VALUES ?land {{ wd:Q668 wd:Q843 }}
            ?film wdt:P495 ?land ; wdt:P31 wd:Q11424 ; wdt:P577 ?d ; rdfs:label ?name . FILTER(LANG(?name) = "en")
            FILTER(YEAR(?d) >= {a} && YEAR(?d) < {b}) }} GROUP BY ?film ?name""",
            "text/csv",
        ).decode("utf8")
        found = [(r["name"], int(r["year"])) for r in csv.DictReader(io.StringIO(text))]
        rows |= set(found)
        log(f"films {a} to {b - 1}: {len(found):,}")
        time.sleep(60)
    out.write_text("".join(f"{name}\t{year}\n" for name, year in sorted(rows)), encoding="utf8")


def singer_numbers(ids: list[str]) -> dict[str, list[int]]:
    """MusicBrainz artist id -> Apple singer numbers. One question for up to about 900 artists."""
    query = "SELECT ?mb ?apple WHERE { VALUES ?mb { " + " ".join(f'"{i}"' for i in ids) + " } ?item wdt:P434 ?mb ; wdt:P2850 ?apple }"
    out: dict[str, list[int]] = defaultdict(list)
    for r in json.loads(_ask(query, "application/sparql-results+json"))["results"]["bindings"]:
        if r["apple"]["value"].isdigit():
            out[r["mb"]["value"]].append(int(r["apple"]["value"]))
    return dict(out)


class Released:
    """Film name -> release years. Several films can share one name."""

    def __init__(self, rows: list[tuple[str, int]]) -> None:
        self.years: dict[str, set[int]] = defaultdict(set)
        for name, year in rows:
            self.years[fold(name)].add(year)
        self.by_hand = {fold(name): int(year) for name, year in table("film_years.tsv").items()}

    @classmethod
    def read(cls, file: Path) -> Released:
        rows = (r.split("\t") for r in file.read_text(encoding="utf8").splitlines())
        return cls([(name, int(year)) for name, year in rows])

    def year(self, film: str, about: int) -> int:
        """The year of the film with this name that came out nearest to `about`, or 0. A longer name may be cut:
        "Kapoor & Sons (Since 1921)" is listed as "Kapoor & Sons"."""
        if fold(film) in self.by_hand:
            return self.by_hand[fold(film)]
        words = film.split()
        for k in range(len(words), 0, -1):
            key = fold(" ".join(words[:k]))
            if key in self.years and (k == len(words) or len(key) >= 8):
                best = min(self.years[key], key=lambda y: (abs(y - about), y))
                return best if abs(best - about) <= FAR else 0
        return 0
