"""Asks Wikidata (CC0), politely, and keeps every answer in a folder outside git, so that a stopped run goes on.

One question at a time, some seconds apart, many numbers in one question. MusicBrainz comes from its weekly file, see dump.py;
only live.py asks its server, one question a second.

About people we keep a name, a role, and for "sung by a woman" what Wikidata says in "sex or gender" (P21).
"""

from __future__ import annotations

import csv
import http.client
import io
import itertools
import json
import time
import urllib.error
import urllib.parse
import urllib.request
from collections.abc import Callable, Iterable
from pathlib import Path

AGENT = {"User-Agent": "song-graph/0.1"}  # no name and no address of anybody
MB, WD = "https://musicbrainz.org/ws/2/", "https://query.wikidata.org/sparql"
WIKIS = ("https://www.wikidata.org/", "https://en.wikipedia.org/")  # single pages, for live.py
APART = {MB: 1.2, WD: 3.0} | dict.fromkeys(WIKIS, 4.0)  # seconds between two questions
PEOPLE = 300  # numbers in one question
TRIES = 40  # a busy server turns many questions away, whoever asks, and says when to come again
LANDS = "wd:Q668 wd:Q843 wd:Q902"  # India, Pakistan, Bangladesh
YEARS = (1900, 1950, 1965, 1980, 1990, 1998, 2004, 2008, 2012, 2016, 2020, 2031)
_last: dict[str, float] = {}


def ask(url: str, data: bytes | None = None, kind: str = "application/json") -> bytes:
    server = next(s for s in APART if url.startswith(s))
    for attempt in range(TRIES):
        time.sleep(max(0.0, _last.get(server, 0.0) + APART[server] - time.monotonic()))
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=AGENT | {"Accept": kind}), timeout=120) as reply:
                return reply.read()
        except (urllib.error.URLError, http.client.HTTPException, TimeoutError, ConnectionError) as e:
            code = getattr(e, "code", 0)
            if code in (400, 404) or attempt == TRIES - 1:
                raise
            said = (e.headers.get("Retry-After") or "") if isinstance(e, urllib.error.HTTPError) else ""
            time.sleep(max(int(said), attempt) if said.isdigit() else min(120, 3 * 2**attempt))
        finally:
            _last[server] = time.monotonic()
    raise AssertionError


class Kept:
    """Answers by key, one line of JSON each. A line that was cut by a stop is asked for again."""

    def __init__(self, file: Path) -> None:
        self.file, self.got = file, {}
        if file.exists():
            for line in file.read_text(encoding="utf8").split("\n"):
                try:
                    key, value = json.loads(line)
                    self.got[key] = value
                except ValueError:
                    continue
            if not file.read_bytes().endswith(b"\n"):
                with file.open("a", encoding="utf8") as f:
                    f.write("\n")

    def add(self, some: dict) -> None:
        with self.file.open("a", encoding="utf8") as f:
            for key, value in some.items():
                f.write(json.dumps([key, value], ensure_ascii=False, separators=(",", ":")) + "\n")
        self.got |= some

    def fill(self, keys: Iterable[str], many: int, how: Callable[[list[str]], dict], log=print) -> dict:
        """how: a few keys -> what is known about them. A key without an answer is kept as null, so it is not asked again."""
        open_ = [k for k in dict.fromkeys(keys) if k not in self.got]
        for n, part in enumerate(itertools.batched(open_, many)):
            found = how(list(part))
            self.add({k: found.get(k) for k in part})
            if n % 25 == 0:
                log(f"{self.file.stem}: {n * many + len(part):,} of {len(open_):,}", flush=True)
        return self.got


# ---- Wikidata


def table(query: str) -> list[dict[str, str]]:
    text = ask(WD, urllib.parse.urlencode({"query": query}).encode(), "text/csv").decode("utf8")
    if "java.util.concurrent.TimeoutException" in text:
        raise TimeoutError("Wikidata gave only a part of the answer: ask for less at once")
    return [{k: v.replace("http://www.wikidata.org/entity/", "") for k, v in r.items()} for r in csv.DictReader(io.StringIO(text))]


FILMS = f"VALUES ?land {{ {LANDS} }} ?film wdt:P495 ?land ; wdt:P31 wd:Q11424 ."
FILM_PARTS = {
    "composer": "?film wdt:P86 ?x .",
    "lyricist": "?film wdt:P676 ?x .",
    "language": "?film wdt:P364 ?x .",
    "group": "?film wdt:P406 ?a . ?a wdt:P436 ?x .",  # its soundtrack album's number at MusicBrainz
}


def films(kept: Kept, log=print) -> dict:
    for a, b in itertools.pairwise(YEARS):
        when = f"?film wdt:P577 ?d . FILTER(YEAR(?d) >= {a} && YEAR(?d) < {b})"
        for name, query in {
            f"name {a}": f'SELECT ?film ?x (MIN(YEAR(?d)) AS ?year) WHERE {{ {FILMS} {when} ?film rdfs:label ?x . FILTER(LANG(?x) = "en") }} GROUP BY ?film ?x',
            f"other {a}": f'SELECT DISTINCT ?film ?x WHERE {{ {FILMS} {when} ?film skos:altLabel ?x . FILTER(LANG(?x) = "en") }}',
        }.items():
            if name not in kept.got:
                kept.add({name: table(query)})
                log(f"films, {name}: {len(kept.got[name]):,}", flush=True)
    if "name none" not in kept.got:  # films without a date
        rows = table(f'SELECT DISTINCT ?film ?x WHERE {{ {FILMS} ?film rdfs:label ?x . FILTER(LANG(?x) = "en") FILTER NOT EXISTS {{ ?film wdt:P577 ?d }} }}')
        kept.add({"name none": [r | {"year": "0"} for r in rows]})
        log(f"films without a date: {len(rows):,}", flush=True)
    for name, what in FILM_PARTS.items():
        if name not in kept.got:
            kept.add({name: table(f"SELECT DISTINCT ?film ?x WHERE {{ {FILMS} {what} }}")})
            log(f"films, {name}: {len(kept.got[name]):,}", flush=True)
    return kept.got


MADE_UP = "wd:Q11424 wd:Q24862 wd:Q506240 wd:Q29168811 wd:Q5398426 wd:Q526877 wd:Q1259759 wd:Q580850"  # films, series


def named_films(names: list[str]) -> dict:
    """Films and series of any country with exactly these names, for those that the list of `films` does not have."""
    out: dict[str, list] = {n: [] for n in names}
    for r in table(
        f"""SELECT ?name ?film (MIN(YEAR(?d)) AS ?year) (GROUP_CONCAT(DISTINCT ?c; separator=" ") AS ?composer) (GROUP_CONCAT(DISTINCT ?l; separator=" ") AS ?language)
        WHERE {{ VALUES ?name {{ {" ".join(json.dumps(n, ensure_ascii=False) + "@en" for n in names)} }} VALUES ?kind {{ {MADE_UP} }} ?film rdfs:label ?name ; wdt:P31 ?kind .
        OPTIONAL {{ ?film wdt:P577|wdt:P580 ?d }} OPTIONAL {{ ?film wdt:P86 ?c }} OPTIONAL {{ ?film wdt:P364 ?l }} }} GROUP BY ?name ?film"""
    ):
        out[r["name"]].append({"film": r["film"], "year": r["year"], "composer": r["composer"].split(), "language": r["language"].split()})
    return out


def _values(ids: list[str], text: bool) -> str:
    return " ".join(json.dumps(i) if text else "wd:" + i for i in ids)


def items(ids: list[str]) -> dict:
    """MusicBrainz number of an artist -> items of Wikidata that name it."""
    out: dict[str, list[str]] = {}
    for r in table(f"SELECT ?mb ?item WHERE {{ VALUES ?mb {{ {_values(ids, True)} }} ?item wdt:P434 ?mb }}"):
        out.setdefault(r["mb"], []).append(r["item"])
    return out


def people(ids: list[str]) -> dict:
    """Item -> name, other names, MusicBrainz number, P21, jobs, and the members of a group."""
    out: dict[str, dict] = {i: {} for i in ids}
    for r in table(
        f"""SELECT ?item ?what ?x WHERE {{ VALUES ?item {{ {_values(ids, False)} }}
        {{ ?item rdfs:label ?x . FILTER(LANG(?x) = "en") BIND("name" AS ?what) }} UNION
        {{ ?item skos:altLabel ?x . FILTER(LANG(?x) = "en") BIND("other" AS ?what) }} UNION
        {{ ?item wdt:P434 ?x BIND("mb" AS ?what) }} UNION {{ ?item wdt:P21 ?x BIND("p21" AS ?what) }} UNION
        {{ ?item wdt:P106 ?x BIND("job" AS ?what) }} UNION {{ ?item wdt:P527 ?x BIND("member" AS ?what) }} UNION
        {{ ?x wdt:P463 ?item BIND("member" AS ?what) }} }}"""
    ):
        out[r["item"]].setdefault(r["what"], []).append(r["x"])
    return out
