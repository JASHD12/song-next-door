"""For step 2 of docs/ML-PLAN.md: may a new song borrow the lists of similar songs?

Run it in the engine folder, about half a minute: .venv/bin/python -m studies.new_songs

A known song is treated as new: its own list and all songs of its film are hidden. Each way then names five songs, by the
site's own rule of at most two per film and per main singer. We count how many of them are among the 30 songs that people
really played with the hidden song most. Songs to learn from and songs to test on never share a film.

This is a first hint, not a proof: the right answers are the engine's own lists, not what a listener played next. Nothing
learned here may go into the site, because some years and languages in songs.json come from Apple (section 3 of the plan).

The strict ways borrow only from songs that people did not often play together with the hidden song, because a really new
song has no plays at all. Such a lender is never a right answer, so nothing may tell the model which songs lend: it would
learn a fact about this test. That mistake once made the strict result 2 points too good.
"""

from __future__ import annotations

import math
import random
from collections import Counter, defaultdict
from collections.abc import Callable
from dataclasses import dataclass
from multiprocessing import get_context

import numpy as np

from nextsong import rank
from nextsong.trial import spread
from studies import website

HELPERS = 5  # similar songs that lend their lists
NEAR = 30  # so many real neighbours are the right answers
LEAST = 20  # a song needs so many of them to take part
KNOWN = 6000  # songs are drawn from the best-known ones, because the others have too few real neighbours
LEARN, TEST = 1300, 900  # songs
POOL = 600  # songs that the clues may suggest. The site keeps 100
RECENT = 2023


@dataclass(frozen=True)
class Way:
    name: str
    helpers: bool = True
    strict: bool = False  # borrow only from songs that were not often played together with the hidden song
    years: bool = True


WAYS = (
    Way("same facts, learned weights", helpers=False),
    Way("the same, without release years", helpers=False, years=False),
    Way("plus lists of 5 similar songs (strict)", strict=True),
    Way("the same, without release years", strict=True, years=False),
    Way("plus lists of 5 similar songs (as they come)"),
)
FACTS = (
    *("clue points today", "clue place today", "same language", "same main singer", "shared singers", "shared composers"),
    *("years apart (3)", "years apart (10)", "how little known", "pick is recent", "song is recent", "songs by its singer"),
)
BORROWED = ("borrowed points", "borrowed place", "helpers that list it", "helpers often played with it", "helpers found")


class Study:
    def __init__(self, shop: rank.Shop, music: set[int]) -> None:
        self.shop, self.songs, self.music = shop, shop.songs, music
        self.by_singer: dict[int, list[int]] = defaultdict(list)
        self.by_language: dict[str, list[int]] = defaultdict(list)
        self.by_film: dict[int, set[int]] = defaultdict(set)
        for row, song in enumerate(self.songs):
            for k in song.singers:
                self.by_singer[k].append(row)
            self.by_language[song.language].append(row)
            self.by_film[song.film].add(row)
        self.played = [{row for row, _, why in shop.next.get(i, ()) if why == rank.PLAYED} for i in range(len(self.songs))]

    def hidden(self, i: int) -> set[int]:
        film = self.songs[i].film
        return self.by_film[film] if film >= 0 else {i}

    def near(self, i: int) -> list[int]:
        """The right answers for song i, best first."""
        gone = self.hidden(i)
        return [row for row, _, why in self.shop.next[i] if why == rank.PLAYED and row not in gone]

    def similar(self, i: int, way: Way) -> list[tuple[float, int]]:
        """(weight, row) of the helpers, best first: shared singers, the same language, from about the same time."""
        me, gone = self.songs[i], self.hidden(i)
        found: Counter[int] = Counter()
        for k in me.singers:
            rows = self.by_singer[k]
            for row in rows:  # a singer says more than a composer, and a name with few songs more than one with many
                found[row] += (1.0 if k in self.music else 1.6) / math.log(3 + len(rows)) ** 0.5
        if len(found) < HELPERS or way.strict:
            for row in self.by_language[me.language][:300]:
                found[row] += 0.1
        out = []
        for row, weight in found.items():
            if row in gone or (way.strict and (row in self.played[i] or i in self.played[row])):
                continue
            other = self.songs[row]
            if other.language != me.language:
                weight *= 0.4
            if way.years and me.year and other.year:
                weight *= math.exp(-abs(me.year - other.year) / 6)
            out.append((weight, row))
        return sorted(out, reverse=True)[:HELPERS]

    def pairs(self, i: int, way: Way, clues: list[tuple[int, int]]) -> tuple[list[int], np.ndarray]:
        """The songs that could follow song i, and for each of them the numbers named in FACTS and BORROWED."""
        me, gone = self.songs[i], self.hidden(i)
        clues = [c for c in (clues[: rank.KEEP] if way.helpers else clues) if c[0] not in gone]
        points, place = dict(clues), {row: k for k, (row, _) in enumerate(clues)}
        lent: Counter[int] = Counter()
        lists: Counter[int] = Counter()
        often: Counter[int] = Counter()
        helpers = self.similar(i, way) if way.helpers else []
        total = sum(weight for weight, _ in helpers) or 1
        for weight, helper in helpers:
            top = self.shop.next[helper][0][1] or 1
            for row, score, why in self.shop.next[helper]:
                if row not in gone:
                    lent[row] += weight / total * score / top
                    lists[row] += 1
                    often[row] += why == rank.PLAYED
        best = sorted(lent, key=lambda row: (-lent[row], row))
        lent_place = {row: k for k, row in enumerate(best)}
        rows = list(dict.fromkeys([row for row, _ in clues] + best[:160]))
        table = []
        for row in rows:
            other = self.songs[row]
            shared = set(me.singers) & set(other.singers)
            apart = abs(me.year - other.year) if way.years and me.year and other.year else 8
            table.append([
                *(points.get(row, 0) / 1e5, 1 / (5 + place.get(row, 200)), me.language == other.language),
                *(me.singers[:1] == other.singers[:1] != (), len(shared) / 3, len(shared & self.music) / 2),
                *(math.exp(-apart / 3), math.exp(-apart / 10), math.log(row + 20) / 9),
                *(way.years and other.year >= RECENT, way.years and me.year >= RECENT),
                math.log(1 + len(self.by_singer[me.singers[0]])) / 6,
            ])  # fmt: skip
            if way.helpers:
                table[-1] += [lent[row], 1 / (5 + lent_place.get(row, 300)), lists[row] / HELPERS, often[row] / HELPERS, len(helpers) / HELPERS]
        return rows, np.array(table, np.float32)

    def everything(self, i: int) -> tuple[int, list[int], list[tuple[list[int], np.ndarray]]]:
        """Song i, what the site would suggest today, and the pairs of each way."""
        me = self.songs[i]
        clues = [(row, points) for row, points, _ in from_clues(self.shop, rank.Song(me.id, me.title, -1, me.singers, me.year, me.language))]
        today = [row for row, _ in clues[: rank.KEEP] if row not in self.hidden(i)]
        return i, today, [self.pairs(i, way, clues) for way in WAYS]


def from_clues(shop: rank.Shop, song: rank.Song) -> list[tuple[int, int, int]]:
    """The site's own clues, but with the POOL best songs."""
    keep, rank.KEEP = rank.KEEP, POOL
    try:
        return rank.from_clues(shop, song)
    finally:
        rank.KEEP = keep


def learn(x: np.ndarray, right: np.ndarray) -> tuple[Callable[[np.ndarray], np.ndarray], np.ndarray]:
    """Logistic regression with Newton steps. It uses no random numbers, so it gives the same answer everywhere."""
    middle, width = x.mean(0), x.std(0) + 1e-6

    def scaled(rows: np.ndarray) -> np.ndarray:
        return np.c_[(rows - middle) / width, np.ones(len(rows))]

    z = scaled(x)
    weights = np.zeros(z.shape[1])
    for _ in range(12):
        chance = 1 / (1 + np.exp(-z @ weights))
        slope = z.T @ (chance - right) + weights
        bend = (z * (chance * (1 - chance))[:, None]).T @ z + np.eye(len(weights))
        weights -= np.linalg.solve(bend, slope)
    return lambda rows: scaled(rows) @ weights, weights


def draw(study: Study) -> tuple[list[int], list[int]]:
    """Songs to learn from and songs to test on. All songs of one film are on the same side."""
    rng = random.Random(3)
    fit = [i for i in range(KNOWN) if len(study.near(i)) >= LEAST]
    side = {i: study.songs[i].film if study.songs[i].film >= 0 else -1 - i for i in fit}
    films = sorted(set(side.values()))
    rng.shuffle(films)
    test = set(films[: len(films) // 3])
    a, b = [i for i in fit if side[i] not in test], [i for i in fit if side[i] in test]
    return rng.sample(a, min(LEARN, len(a))), rng.sample(b, min(TEST, len(b)))


def table(study: Study, name: str, five: dict[int, list[int]], today: np.ndarray | None) -> np.ndarray:
    """Prints one line and returns the share of right picks for each test song."""
    right = np.array([len(set(rows) & set(study.near(i)[:NEAR])) / 5 for i, rows in five.items()])
    gain = ""
    if today is not None:
        middle, low, high = spread(right - today)
        gain = f"{100 * middle:+.1f} ({100 * low:.1f} to {100 * high:.1f})"
    pairs = [(study.songs[i], study.songs[row]) for i, rows in five.items() for row in rows]
    shown = [row for rows in five.values() for row in rows]
    singer = np.mean([bool(set(a.singers) & set(b.singers)) for a, b in pairs])
    other = np.mean([a.language != b.language for a, b in pairs])
    print(f"{name:46s} {right.mean():6.1%}  {gain:21s} {singer:11.0%} {other:14.1%} {np.median(shown):12.0f} {len(set(shown)):15,} {np.mean(np.array(shown) < 100):13.0%}")
    return right


_study: Study  # set before the processes split up, so that each of them has it


def _everything(i: int) -> tuple[int, list[int], list[tuple[list[int], np.ndarray]]]:
    return _study.everything(i)


def main() -> None:
    global _study
    shop, places = website()
    _study = study = Study(shop, places.music)
    to_learn, to_test = draw(study)
    with get_context("fork").Pool(4) as team:
        seen = {i: (today, ways) for i, today, ways in team.imap_unordered(_everything, to_learn + to_test, chunksize=25)}
    print(f"learned from {len(to_learn):,} songs, tested on {len(to_test)} others\n")
    print(f"{'five picks from':46s} {'right':>6s}  {'gain (95% range)':21s} same singer other language middle place different songs from top 100")

    asked = rank.Shop(shop.songs, {})

    def five(i: int, order: list[int]) -> list[int]:
        asked.next[i] = [(row, len(order) - k, rank.GUESS) for k, row in enumerate(order)]
        return [p.row for p in rank.picks(asked, [i])]

    today = table(study, "today's clues", {i: five(i, seen[i][0]) for i in to_test}, None)
    for k, way in enumerate(WAYS):
        x = np.concatenate([seen[i][1][k][1] for i in to_learn])
        right = np.concatenate([np.isin(seen[i][1][k][0], study.near(i)[:NEAR]) for i in to_learn]).astype(np.float32)
        score, weights = learn(x, right)
        orders = {i: [seen[i][1][k][0][n] for n in np.argsort(-score(seen[i][1][k][1]), kind="stable")] for i in to_test}
        table(study, way.name, {i: five(i, order) for i, order in orders.items()}, today)
        if way.helpers and way.strict and way.years:
            names = FACTS + BORROWED
            strongest = [f"{names[n]} {weights[n]:+.2f}" for n in np.argsort(-abs(weights[:-1]), kind="stable")[:9]]
    print("\nstrongest weights of the strict way:", ", ".join(strongest))


if __name__ == "__main__":
    main()
