"""Sixty questions of one, two and three steps, and the comparison with word search and with search by meaning.

The right answers are worked out here a second time, song by song from the links of build.py, without the tool and without the
packed files. So they show that the tool works, and nothing about whether the open data are right: that is what the 30 answers
in checked.tsv are for. The questions are made from data with a fixed seed. No wish of engine/evals was read for them.
"""

from __future__ import annotations

import random
from collections.abc import Callable
from dataclasses import dataclass

from nextsong.search import fold

from .build import Graph

SEED = 20261226
EACH = 20  # questions with one, two and three steps
LEAST, MOST = 3, 400  # songs in a right answer
SHOWN = 10


@dataclass(frozen=True)
class Question:
    steps: int  # how many facts have to be joined
    typed: str  # for the searches by words and by meaning
    asked: tuple[dict, ...]
    kind: str  # "songs" or what people or films are asked for
    right: frozenset  # rows, or names


def questions(g: Graph, known: int = 6000) -> list[Question]:
    """known: only the best-known songs start a question, so that it is about something people ask for."""
    rng = random.Random(SEED)
    out: list[Question] = []
    seen: set[str] = set()
    names: dict[str, int] = {}
    for f in g.films:
        names[fold(f.name)] = names.get(fold(f.name), 0) + 1
    folded: dict[str, set[int]] = {}
    for k, p in enumerate(g.people):
        folded.setdefault(fold(p.name), set()).add(k)
    alone = {k for some in folded.values() if len(some) == 1 for k in some}
    groups = {k: {j for j, p in enumerate(g.people) if k in p.members} | {k} for k in alone}

    def songs(fits: Callable) -> frozenset:
        return frozenset(row for row, s in enumerate(g.songs) if fits(s))

    def by(what: str, k: int) -> Callable:
        return lambda s: bool(groups[k] & set(getattr(s, what)))

    def of_film(i: int) -> set[int]:
        return {*g.films[i].composers, *(k for row in g.films[i].songs for k in g.songs[row].composers)}

    def forms(row: int) -> dict[int, list[Callable]]:
        s, film = g.songs[row], g.songs[row].film
        f = g.films[film] if film >= 0 else None
        year, language = s.year // 10 * 10, s.language
        makers = of_film(film) if f else set()
        one = next(iter(makers)) if len(makers) == 1 else -1
        singer = next((k for k in s.singers if k in alone and g.people[k].item), -1)
        composer = next((k for k in s.composers if k in alone), -1)
        words = next((k for k in s.lyricists if k in alone), -1)
        clear = f and names[fold(f.name)] == 1
        name = lambda k: g.people[k].name  # noqa: E731
        a: list[Callable] = []
        b: list[Callable] = []
        c: list[Callable] = []
        if clear:
            a.append(lambda: (f"songs from the film {f.name}", [{"from": "film", "is": f.name}, {"to": "songs"}], "songs", frozenset(f.songs)))
            if makers:
                a.append(lambda: (f"who composed the music of {f.name}", [{"from": "film", "is": f.name}, {"to": "composer"}], "composer", frozenset(map(name, makers))))
        if composer >= 0:
            a.append(lambda: (f"songs composed by {name(composer)}", [{"from": "composer", "is": name(composer)}, {"to": "songs"}], "songs", songs(by("composers", composer))))
        if words >= 0:
            a.append(lambda: (f"songs with lyrics by {name(words)}", [{"from": "lyricist", "is": name(words)}, {"to": "songs"}], "songs", songs(by("lyricists", words))))
        if clear and one >= 0 and one in alone:
            start = [{"from": "film", "is": f.name}, {"to": "composer"}, {"to": "songs"}]
            theirs = by("composers", one)
            b.append(lambda: (f"songs by the composer of {f.name}", start, "songs", songs(theirs)))
            if year:
                old = [*start, {"keep": "years", "before": year + 1}]
                c.append(lambda: (f"songs by the composer of {f.name} up to {year}", old, "songs", songs(lambda o: theirs(o) and 0 < o.year <= year)))
            women = [*start, {"keep": "voice", "is": "woman"}]
            c.append(
                lambda: (f"songs by the composer of {f.name} sung by a woman", women, "songs", songs(lambda o: theirs(o) and any(g.people[k].voice == "w" for k in o.singers)))
            )
            if singer >= 0 and singer != one:
                both = [*start, {"keep": "singer", "is": name(singer)}]
                c.append(lambda: (f"{name(singer)} singing for the composer of {f.name}", both, "songs", songs(lambda o: theirs(o) and by("singers", singer)(o))))
        if singer >= 0 and composer >= 0 and singer != composer:
            pair = [{"from": "singer", "is": name(singer)}, {"to": "songs"}, {"keep": "composer", "is": name(composer)}]
            both_ = lambda o: by("singers", singer)(o) and by("composers", composer)(o)  # noqa: E731
            b.append(lambda: (f"{name(singer)} songs composed by {name(composer)}", pair, "songs", songs(both_)))
            if language and year:
                more = [*pair, {"keep": "language", "is": language}, {"keep": "years", "after": year - 1, "before": year + 10}]
                right = lambda o: both_(o) and o.language == language and year <= o.year < year + 10  # noqa: E731
                c.append(lambda: (f"{language} songs by {name(singer)} composed by {name(composer)} in the {year}s", more, "songs", songs(right)))
        if words >= 0 and singer >= 0 and singer != words:
            ask = [{"from": "lyricist", "is": name(words)}, {"to": "songs"}, {"keep": "singer", "is": name(singer)}]
            b.append(lambda: (f"{name(singer)} songs with lyrics by {name(words)}", ask, "songs", songs(lambda o: by("lyricists", words)(o) and by("singers", singer)(o))))
        return {1: a, 2: b, 3: c}

    for steps in (1, 2, 3):
        rows = list(range(min(known, len(g.songs))))
        rng.shuffle(rows)
        used: dict[str, int] = {}
        for row in rows:
            some = forms(row)[steps]
            if not some:
                continue
            typed, asked, kind, right = rng.choice(some)()
            shape = " ".join(str(sorted(s.items())[0][1]) if "to" in s else next(iter(s)) + s.get("keep", s.get("from", "")) for s in asked)
            if typed in seen or used.get(shape, 0) >= EACH // 3 + 1 or (kind == "songs" and not LEAST <= len(right) <= MOST):
                continue
            used[shape] = used.get(shape, 0) + 1
            seen.add(typed)
            out.append(Question(steps, typed, tuple(asked), kind, right))
            if sum(q.steps == steps for q in out) == EACH:
                break
    return out


def same(q: Question, music) -> bool:
    """Does the tool give exactly the right answer?"""
    got = music.ask(list(q.asked), 50)
    if not got["ok"]:
        return False
    if q.kind == "songs":
        rows = [x["row"] for x in got["found"]]
        return got["count"] == len(q.right) and rows == sorted(q.right)[:50] and all(x["path"] for x in got["found"])
    return {x["name"] for x in got["found"]} == q.right


def right_of_ten(found: list[int], right: frozenset) -> float:
    """Of the ten songs shown first, how many are right. If fewer than ten are right at all, of that many."""
    return sum(r in right for r in found[:SHOWN]) / min(SHOWN, len(right))


def table(some: list[Question], searches: dict[str, Callable[[Question], list[int]]]) -> dict[str, dict[int, float]]:
    out = {}
    for name, find in searches.items():
        out[name] = {}
        for steps in (1, 2, 3):
            marks = [right_of_ten(find(q), q.right) for q in some if q.steps == steps and q.kind == "songs"]
            out[name][steps] = sum(marks) / len(marks) if marks else 0.0
    return out
