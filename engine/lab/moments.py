"""Moments of strangers with everything the engine says about them: its five picks, its scores, and the place of the song that
was really played next among all songs of the site.

The site's songs are chosen here by the learners alone. The shipped list is not used: it knows which songs became popular later.
"""

from __future__ import annotations

import pickle
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass, fields, replace
from multiprocessing import get_context

import numpy as np
from scipy import sparse

from nextsong import choose, evaluate
from nextsong.engine import Clues, Engine
from nextsong.rank import FADE, PLAYED, UNIT, WORLD, Shop, counting, picks, scores
from nextsong.score import Plays, Settings
from nextsong.site import Site
from nextsong.trial import make_guesses

from . import data, limits, world_pages

FIVE = 5
# Three ways to make the list longer until it holds the right song. Each has its own settings, from short to long.
LENGTHS = np.unique(np.geomspace(1, 14_000, 160).astype(int))  # so many songs, the same number for every moment
CHANCES = np.geomspace(0.5, 1e-6, 159)  # all songs with at least this score
MASSES = np.linspace(0.01, 1, 100)  # so much of all points of the list
WAYS = {"same length": len(LENGTHS), "songs above a score": len(CHANCES), "share of all points": len(MASSES)}


@dataclass
class Moments:
    """One entry for each moment. The start song is always on the site, the song played next need not be."""

    listener: np.ndarray
    month: np.ndarray
    foreign: np.ndarray  # is the start song a foreign one
    language: np.ndarray
    reach: np.ndarray  # listeners of the start song among the learners
    place: np.ndarray  # of the start song in the order of popularity, Indian and foreign songs apart
    same_film: np.ndarray
    there: np.ndarray  # is the song played next on the site
    hit: np.ndarray  # which of the five picks it was, or -1
    said: np.ndarray  # the score of each of the five picks, as a share: 1 would be "certain"
    whole: np.ndarray  # all points of the list, so that the five can be compared with them
    played: np.ndarray  # how many of the five have the reason "Often played with"
    first_hit: np.ndarray  # hit and said once more for a page that was just opened: only the start song is known
    first_said: np.ndarray
    rank: np.ndarray  # place of the song played next among all songs of the site, 1 = first. 0: it is not there
    need: np.ndarray  # for each of WAYS the first setting whose list holds the song. One more than the last: none does
    size: np.ndarray  # for each of WAYS and each setting the length of the list, all in one row

    def where(self, keep: np.ndarray) -> Moments:
        return Moments(*(getattr(self, f.name)[keep] for f in fields(self)))

    @property
    def right(self) -> np.ndarray:
        return self.hit >= 0

    @property
    def five(self) -> np.ndarray:
        """The signal: what the engine says about its five picks together."""
        return self.said.sum(axis=1)


def together(parts: list[Moments]) -> Moments:
    return Moments(*(np.concatenate([getattr(p, f.name) for p in parts]) for f in fields(Moments)))


def any_number(facts: list[dict]) -> None:
    """Every song may be on the site, without asking Apple."""
    for i, f in enumerate(facts):
        f["apple"] = 10**12 + i


def at_the_time(facts: list[dict], plays: Plays, split: evaluate.Split) -> list[dict]:
    """The facts with the listeners of the learners. Those in the files count all months and all people."""
    some = plays.where(split.learners[plays.listener] & (plays.month < split.until))
    reach = evaluate.listeners_per_song(some)
    return [f | {"listeners": int(n)} for f, n in zip(facts, reach, strict=True)]


def score_table(engine: Engine, at: np.ndarray, row: np.ndarray, songs: int, of: np.ndarray) -> sparse.csr_array:
    """The scores of all songs of the site after each song of `of`, not only the best 100. Rows and columns are the rows of the page."""
    parts, where = [], row[at]
    onto = sparse.csr_array((np.ones(len(at), np.float32), (np.arange(len(at)), where)), shape=(len(at), songs))
    for start in range(0, len(of), 500):
        some = of[start : start + 500]
        ask = sparse.csr_array((np.ones(len(some), np.float32), (np.arange(len(some)), some)), shape=(len(some), engine.songs))
        parts.append(sparse.csr_array(engine.score(ask, Clues())[:, at] @ onto))
    found = sparse.coo_array(sparse.vstack(parts))
    return sparse.csr_array((found.data, (row[of][found.coords[0]], found.coords[1])), shape=(songs, songs))


def _five(shop: Shop, visit: list[int], target: int) -> tuple[int, list[float], float, int]:
    points = scores(shop, visit, [])
    found = picks(shop, visit)
    most = UNIT * sum(FADE[: len(counting(shop, visit))])  # so that a visit with many songs does not look more certain
    said = [points[p.row][0] / most if p.row in points else 0.0 for p in found]
    hit = next((k for k, p in enumerate(found) if p.row == target), -1)
    return hit, said + [0.0] * (FIVE - len(said)), sum(x[0] for x in points.values()) / most, sum(p.reason == PLAYED for p in found)


def _places(row: np.ndarray, value: np.ndarray, visit: list[int], target: int, songs: int, world: int) -> tuple[int, list[int], np.ndarray]:
    """(place of the target, first setting of each way that holds it, sizes). row and value: the songs with a score."""
    new = ~np.isin(row, visit) & (value > 0)
    row, value = row[new], value[new].astype(np.float64)
    order = np.lexsort((row, -value))
    row, value = row[order], value[order]
    mass = np.cumsum(value) / max(float(value.sum()), 1e-12)
    n = len(row)
    size = np.concatenate(
        [
            LENGTHS,
            np.searchsorted(-value, -CHANCES, side="right"),
            np.minimum(np.searchsorted(mass, MASSES - 1e-9) + 1, n),
        ]
    )
    if target < 0:
        return 0, list(WAYS.values()), size
    at = np.flatnonzero(row == target)
    if len(at):
        k = int(at[0])
        need = [int(np.searchsorted(LENGTHS, k + 1)), int(np.searchsorted(-CHANCES, -value[k])), int(np.searchsorted(MASSES, (mass[k - 1] if k else 0.0) + 1e-9))]
        return k + 1, [min(a, b) for a, b in zip(need, WAYS.values(), strict=True)], size
    # Behind all songs with a score come the others by popularity, first those of the same side.
    side = np.arange(world, songs) if world >= 0 else np.arange(songs)
    others = np.setdiff1d(np.r_[side, np.setdiff1d(np.arange(songs), side)], row, assume_unique=False)
    before = others[others >= world] if world >= 0 else others
    place = n + 1 + (int((before < target).sum()) if world < 0 or target >= world else len(before) + int((others < target).sum()))
    return place, [min(int(np.searchsorted(LENGTHS, place)), WAYS["same length"]), WAYS["songs above a score"], WAYS["share of all points"]], size


def look(shop: Shop, table: sparse.csr_array, row: np.ndarray, reach: np.ndarray, plays: Plays, split: evaluate.Split, foreign: bool, most: int = 60) -> Moments:
    """All of it for the strangers of one turn. row: song of the plays -> row of the page, or -1. table: see score_table."""
    songs = len(shop.songs)
    world = next((r for r, s in enumerate(shop.songs) if s.language == WORLD), songs)
    some = plays.where(split.strangers[plays.listener])
    here = row[some.song]
    before = np.r_[-1, here[:-1]]
    fits = before >= world if foreign else (before >= 0) & (before < world)
    # A visit lies in one month, so the month can travel inside the song's number, and the same moments are chosen.
    dated = replace(some, song=some.song + some.month.astype(np.int64) * plays.songs)
    g = make_guesses(dated, split.until, split.end, most, fits=fits)
    visits = [[int(row[x % plays.songs]) for x in v if row[x % plays.songs] >= 0] for v in g.visits]
    start = [v[-1] for v in visits]
    target, month = row[g.answer % plays.songs], g.answer // plays.songs
    out: dict[str, list] = {k: [] for k in ("hit", "said", "whole", "played", "first_hit", "first_said", "rank", "need", "size")}
    for k in range(0, len(visits), 500):
        part = visits[k : k + 500]
        some_songs = [counting(shop, v)[::-1] for v in part]
        ask = sparse.csr_array(
            (
                np.array([FADE[i] / sum(FADE[: len(v)]) for v in some_songs for i in range(len(v))], np.float32),
                (np.array([i for i, v in enumerate(some_songs) for _ in v]), np.array([x for v in some_songs for x in v])),
            ),
            shape=(len(part), songs),
        )
        found = sparse.csr_array(ask @ table)
        for i, v in enumerate(part):
            to = int(target[k + i])
            hit, said, whole, played = _five(shop, v, to)
            one = (hit, said) if len(v) == 1 else _five(shop, v[-1:], to)[:2]
            a, b = found.indptr[i], found.indptr[i + 1]
            rank, need, size = _places(found.indices[a:b], found.data[a:b], v, to, songs, world if foreign else -1)
            for name, x in zip(out, (hit, said, whole, played, *one, rank, need, size), strict=True):
                out[name].append(x)
    place = np.array(start) - (world if foreign else 0)
    known = np.array([reach[v[-1] % plays.songs] for v in g.visits])
    language = np.array([shop.songs[r].language for r in start])
    small = {"hit": np.int8, "first_hit": np.int8, "played": np.int8, "rank": np.int32, "need": np.int16, "size": np.int16}
    rest = {k: np.array(v, small.get(k, np.float64)) for k, v in out.items()}
    return Moments(g.listener, month, np.full(len(start), foreign), language, known, place, g.same_film, target >= 0, **rest)


def indian(plays: Plays, facts: list[dict], split: evaluate.Split, songs: int) -> tuple[Shop, Moments]:
    """The page without foreign songs, as in world_pages.page_before, and the moments after an Indian song."""
    now = at_the_time(facts, plays, split)
    lesson = evaluate.Lesson(plays, now, choose.known(), split, Settings())
    site = Site(lesson.engine(), now, lesson.language, lesson.count, songs)
    shop, row = site.shop(Clues()), np.full(len(facts), -1)
    row[site.at] = np.arange(len(site.at))
    table = score_table(site.engine, site.at, row, len(site.at), site.at)
    reach = lesson.reach
    del lesson, site
    limits.free()
    return shop, look(shop, table, row, reach, plays, split, False)


class Turn(world_pages.Turn):
    """The page with foreign songs, and the moments after a foreign song."""

    def also(self, engine: Engine, made: Site) -> None:
        self.table = score_table(engine, made.at[self.row[made.at] >= 0], self.row, len(self.now.songs), made.at[self.row[made.at] >= self.n])

    def after_foreign(self, plays: Plays) -> Moments:
        return look(self.now, self.table, self.row, self.reach, plays, self.split, True)


def _all_indian(name: str, songs: int) -> list[bytes]:
    limits.guard()
    heard = data.load(name)
    any_number(heard.facts)
    ours, facts = world_pages.indian(heard.plays, heard.facts)
    splits = heard.splits()
    del heard
    out = []
    for split in splits:
        limits.free()
        out.append(pickle.dumps(indian(ours, facts, split, songs), protocol=5))
    return out


def _all_foreign(name: str, songs: int, foreign: int, before: list[bytes]) -> list[bytes]:
    limits.guard()
    heard = data.load(name)
    any_number(heard.facts)
    out = []
    for k, split in enumerate(heard.splits()):
        shop, _ = pickle.loads(before[k])  # made by our own process a minute ago
        before[k] = b""
        turn = Turn(heard.plays, at_the_time(heard.facts, heard.plays, split), split, shop, songs, foreign)
        limits.free()
        out.append(pickle.dumps(turn.after_foreign(heard.plays), protocol=5))
        del turn, shop
        limits.free()
    return out


def collect(name: str, songs: int = world_pages.SONGS, foreign: int = world_pages.FOREIGN, log=print) -> Moments:
    """All moments of the five turns. Each half in a process of its own, which gives all its memory back.
    The engine learns before May and guesses May to July 2026."""
    with ProcessPoolExecutor(1, mp_context=get_context("spawn")) as team:  # a Pool would wait for ever if limits.guard stops its process
        before = team.submit(_all_indian, name, songs).result()
    log("the moments after Indian songs are there")
    parts = [pickle.loads(b)[1] for b in before]
    with ProcessPoolExecutor(1, mp_context=get_context("spawn")) as team:
        parts += [pickle.loads(b) for b in team.submit(_all_foreign, name, songs, foreign, before).result()]
    log("the moments after foreign songs are there")
    return together(parts)
