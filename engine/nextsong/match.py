"""Joins our songs with their Apple song numbers and decides which songs the website has."""

from __future__ import annotations

from collections import Counter
from pathlib import Path

import numpy as np

from . import corrections
from . import language as lang
from .apple import CERTAIN, Matcher, same_film
from .choose import known
from .lines import json_lines
from .score import Plays, Settings, listeners_per_song, normal, pairs
from .search import fold
from .site import merge
from .titles import HERE, film_name
from .wikidata import Released

LEAST = 5  # songs with fewer listeners are not looked up


def match(plays: Plays, facts: list[dict], tracks: list[dict], same: dict[str, str], released: Released, log=print) -> tuple[Plays, list[dict]]:
    """Adds apple, year, explicit, sure_language and own_film to the facts. Songs with the same Apple number become one song."""
    s = Settings(least=1)
    near = normal(pairs(plays, s)[0], listeners_per_song(plays), s)
    language = lang.guess(facts, near, known())
    matcher = Matcher(tracks, same)
    found: dict[int, dict] = {}
    fixes, fixed = corrections.load(), {}
    by_number = {t["id"]: t for t in tracks}
    for i, f in enumerate(facts):
        if f["listeners"] < LEAST:
            break
        hit = matcher.find(f, lang.CODES[language[i]])
        fix = corrections.for_song(fixes, f)
        if fix:
            fixed[i] = fix
            hit = by_number.get(fix.number) or {"id": fix.number, "title": f["title"], "credit": "", "album": "", "genre": "", "year": 0, "explicit": False}
        if hit:
            found[i] = hit
    log(f"{len(found):,} of {i:,} songs with {LEAST} or more listeners have an Apple number")
    albums = {fold(r) for r in (HERE / "albums.tsv").read_text(encoding="utf8").splitlines() if not r.startswith("#")}
    first: dict[int, int] = {}
    into = np.arange(len(facts))
    for i, hit in found.items():
        into[i] = first.setdefault(hit["id"], i)
    for f in facts:  # what listeners' files say, for learned.py: nothing from Apple may go into the learning
        f["own_film"] = (f["film"], f["film_sure"] and fold(f["film"]) not in albums)
    for i, hit in found.items():
        if into[i] == i:
            facts[i] |= {
                "apple": hit["id"],
                "explicit": hit["explicit"],
                "sure_language": CERTAIN.get(hit["genre"].lower(), ""),
            }
            # Several albums carry the song: the soundtrack that Apple sells it from settles which one is its film.
            movie, sure = film_name(hit["title"], hit["album"])
            for name in facts[i].get("films", ()) if sure else ():
                if same_film(fold(movie), fold(name)):
                    facts[i] |= {"film": name, "film_sure": True}
                    break
            facts[i]["film_sure"] &= fold(facts[i]["film"]) not in albums
            facts[i]["year"] = matcher.year(facts[i], hit, released)
            facts[i] |= corrections.facts(fixed[i], facts[i]) if i in fixed else {}
    log(f"{int((into != np.arange(len(facts))).sum()):,} doubles joined")
    plays, facts, _ = merge(plays, facts, into)
    # The hand-made list knows songs by title. Rare songs lose theirs in the pack, so what it says is written down here.
    for i, code in sure_languages(facts).items():
        facts[i]["sure_language"] = code
    log(f"{len(facts):,} songs, languages that are sure: {Counter(f['sure_language'] for f in facts if f.get('sure_language')).most_common(16)}")
    return plays, facts


def sure_languages(facts: list[dict], *lists: str) -> dict[int, str]:
    """Song -> language, from Apple's genre and from hand-made lists, which leave versions like "(Telugu)" alone."""
    by_hand: dict[str, list[tuple[str, str]]] = {}
    for row in "\n".join((HERE / name).read_text(encoding="utf8") for name in lists or ("languages.tsv",)).splitlines():
        if row and not row.startswith("#"):
            title, singer, code = row.split("\t")
            by_hand.setdefault(singer, []).append((fold(title), code))
    out = {}
    for i, f in enumerate(facts):
        code = f.get("sure_language")
        for singer in () if lang.named(f.get("version", "")) else f["singers"]:
            for title, right in by_hand.get(singer, ()):
                code = right if fold(f["title"]).startswith(title) else code
        if code:
            out[i] = code
    return out


def read_tracks(file: Path) -> list[dict]:
    return [r for r in json_lines(file) if "done" not in r]
