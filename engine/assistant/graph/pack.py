"""The two small files: graph.json, which the tool needs for every question, and graph-numbers.json, the numbers at Wikidata
and MusicBrainz, which are only read for the answers that are shown."""

from __future__ import annotations

from collections import Counter

from nextsong.search import fold

from .build import OTHER_NAMES, WAYS, Graph

FORM = 1
VOICE = {"w": 1, "m": 2}


def pack(g: Graph, version: str) -> tuple[dict, dict]:
    """People and films with most songs first. Who has no song here stays out."""
    count: Counter = Counter()
    for s in g.songs:
        count.update({*s.singers, *s.composers, *s.lyricists})
    for f in g.films:
        count.update(dict.fromkeys(f.composers, 0))
    for k in list(count):
        count.update(dict.fromkeys(g.people[k].members, 0))
    order = sorted(count, key=lambda k: (-count[k], k))
    at = {k: i for i, k in enumerate(order)}
    films = sorted(range(len(g.films)), key=lambda i: (-len(g.films[i].songs), i))
    film_at = {i: n for n, i in enumerate(films)} | {-1: -1}
    languages = [name for name, _ in Counter(s.language for s in g.songs if s.language).most_common()]
    people = []
    for k in order:
        p = g.people[k]
        other = {fold(n): n for n in reversed(p.other)}
        other.pop(fold(p.name), None)
        people.append([p.name, VOICE.get(p.voice, 0), list(reversed(other.values()))[:OTHER_NAMES], sorted(at[m] for m in p.members if m in at)])
    body = {
        "data": version,
        "form": FORM,
        "ways": WAYS,
        "languages": languages,
        "people": people,
        "films": [[f.name, f.year, [at[k] for k in f.composers], f.other] for f in (g.films[i] for i in films)],
        "songs": [
            [
                film_at[s.film], s.film_way, [at[k] for k in s.singers], s.singers_way, [at[k] for k in s.composers], s.composers_way,
                [at[k] for k in s.lyricists], s.year, s.year_way, languages.index(s.language) if s.language else -1, s.language_way,
            ]
            for s in g.songs
        ],
    }  # fmt: skip
    numbers = {
        "data": version,
        "form": FORM,
        "people": [[g.people[k].item, g.people[k].mb] for k in order],
        "films": [[g.films[i].item, g.films[i].group] for i in films],
        "songs": [[s.recording, s.work, s.group] for s in g.songs],
    }
    return body, numbers


def coverage(g: Graph, before: list[bool]) -> dict[str, dict[str, int]]:
    """Language -> how many songs have what. before: does the site name a composer for this song today?"""
    out: dict[str, Counter] = {}
    for s, named in zip(g.songs, before, strict=True):
        for box in ("All", s.language or "Not known"):
            c = out.setdefault(box, Counter())
            c["songs"] += 1
            c["film"] += s.film >= 0
            c["film with a number"] += s.film >= 0 and bool(g.films[s.film].item or g.films[s.film].group)
            c["composer"] += bool(s.composers)
            c["composer today"] += named
            c["composer, today none"] += bool(s.composers) and not named
            c["lyricist"] += bool(s.lyricists)
            c["singer"] += bool(s.singers)
            c["singer with an item"] += any(g.people[k].item for k in s.singers)
            c["voice known"] += bool(s.singers) and all(g.people[k].voice for k in s.singers)
            c["year"] += bool(s.year)
            c["year of the film"] += s.year_way == 9
            c["recording"] += bool(s.recording)
            c["work"] += bool(s.work)
            c["language"] += bool(s.language)
    return {k: dict(c) for k, c in sorted(out.items(), key=lambda x: -x[1]["songs"])}
