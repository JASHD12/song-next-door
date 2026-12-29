"""Pretend visitors whose taste is known, to see what a learning step can and cannot do. python -m learn pretend

NOBODY REAL IS IN HERE. How much people's taste differs, which songs they start with and how they rate are guesses, written down below. The songs and
their pools are the real ones. Every pretend vote goes through the same table, the same questions and the same sums as a real one would.
"""

from __future__ import annotations

import sqlite3
from dataclasses import dataclass, replace
from pathlib import Path

import numpy as np

from . import FULL, PARTS, POOL
from .fit import Pools, Votes, held, learn, new_order, shown
from .gate import Verdict, judge
from .votes import ask, read

VERSION = "0000000000"
TABLE = Path(__file__).resolve().parents[2] / "worker/migrations/0007_learning.sql"
CARDS_OF_A_PAGE = 5  # one of them is drawn, so one rating in five can teach
PLACES = np.array([0, 0, 0.1, 0.0, -0.05, -0.1])  # cards further down are liked a little less
NOW = 20_000 * 24  # an hour, in the count since 1970


@dataclass(frozen=True)
class World:
    """All in the scale of log-odds. 0.4 is about 10 likes in 100 ratings."""

    song: float = 0.4  # how much songs differ, whoever starts with whatever
    pair: float = 0.4  # and how much a song fits one start better than another
    place: float = 0.05  # how much better each place of today's engine is
    visitor: float = 0.8  # some like nearly everything
    middle: float = 0.0  # half of all ratings are likes
    flat: float = 20.0  # the larger, the more songs people start with. The first song gets 1 / flat
    days: int = 90


def taste(world: World, pools: Pools, rng: np.random.Generator) -> np.ndarray:
    """Log-odds of a like for each song of each pool."""
    song = rng.normal(0, world.song, pools.size) if world.song else np.zeros(pools.size)
    pair = rng.normal(0, world.pair, pools.songs.shape) if world.pair else 0
    return world.middle + song[pools.songs] + pair - world.place * (np.arange(POOL) - (POOL - 1) / 2)


def likely(world: World, odds: np.ndarray) -> np.ndarray:
    """The share of likes that such log-odds give over all visitors."""
    return 1 / (1 + np.exp(-odds / np.sqrt(1 + 0.346 * world.visitor**2)))


def starts(world: World, pools: Pools) -> np.ndarray:
    weight = 1 / (pools.starts + world.flat)
    return weight / weight.sum()


def points(world: World, pools: Pools, odds: np.ndarray, new: np.ndarray, old: np.ndarray) -> float:
    """What a new order is really worth: likes in 100 ratings on the two cards."""
    return float(100 * (starts(world, pools)[:, None] * (shown(new) - shown(old)) / 2 * likely(world, odds)).sum())


def visits(world: World, pools: Pools, odds: np.ndarray, ratings: int, rng: np.random.Generator) -> list[np.ndarray]:
    """The columns of the table `tries` for so many ratings on all five cards."""
    n = ratings // CARDS_OF_A_PAGE
    load = np.cumsum(rng.random(n) < 1 / 3)  # three drawn cards rated by each page load, on average
    lean = rng.normal(0, world.visitor, load[-1] + 1)[load]
    part = rng.integers(0, PARTS, load[-1] + 1)[load]
    day = rng.integers(0, world.days, load[-1] + 1)[load]
    hour = NOW + day * 24 + (13 + np.round(rng.normal(0, 4, load[-1] + 1)[load]).astype(int)) % 24
    start, rank, card = rng.choice(len(pools.starts), n, p=starts(world, pools)), rng.integers(0, POOL, n), rng.integers(2, 6, n)
    liked = rng.random(n) < 1 / (1 + np.exp(-(odds[start, rank] + lean + PLACES[card])))
    return [hour, part, start, rank, card, liked.astype(int)]


def false_likes(pools: Pools, start: int, rank: int, days: int, each_hour: int, rng: np.random.Generator, careful: bool = False) -> list[np.ndarray]:
    """Likes for one pair from a script, in every hour of these days. careful: it also skips the five others as often, so that the votes look evenly spread."""
    ranks = np.arange(POOL) if careful else np.array([rank])
    hour = np.repeat(NOW + np.arange(days * 24), each_hour * len(ranks))
    song = np.tile(ranks, days * 24 * each_hour)
    n = len(hour)
    return [hour, rng.integers(0, PARTS, n), np.full(n, start), song, rng.integers(2, 6, n), (song == rank).astype(int)]


def table() -> sqlite3.Connection:
    db = sqlite3.connect(":memory:")
    db.executescript(TABLE.read_text(encoding="utf8"))
    return db


def collected(pools: Pools, ids: np.ndarray, place: dict, columns: list[list[np.ndarray]]) -> Votes:
    """The votes, written into the table and read again as a real step does it."""
    hour, part, start, rank, card, liked = (np.concatenate(c) for c in zip(*columns, strict=True))
    late = np.argsort(hour, kind="stable")
    rows = zip(*(x[late].tolist() for x in (hour, part, ids[pools.starts[start]], ids[pools.songs[start, rank]], card, liked)), strict=True)
    db = table()
    db.executemany(f"INSERT INTO tries (hour, part, from_id, to_id, card, arm, chance, step, version, liked) VALUES (?, ?, ?, ?, ?, 'draw', {FULL}, 0, '{VERSION}', ?)", rows)
    return read(ask(db, [VERSION]), pools, place)[0]


def today(pools: Pools) -> np.ndarray:
    return np.tile(np.arange(POOL), (len(pools.starts), 1))


@dataclass(frozen=True)
class Outcome:
    verdict: Verdict
    gain: float  # what the learned order is really worth, whether it came in or not
    best: float  # what the best order within two places would be worth
    order: np.ndarray


def one_step(world: World, pools: Pools, ids: np.ndarray, place: dict, ratings: int, seed: int, more: list | None = None) -> Outcome:
    rng = np.random.default_rng(seed)
    odds = taste(world, pools, rng)
    votes = collected(pools, ids, place, [visits(world, pools, odds, ratings, rng), *(more or [])])
    now = today(pools)
    order = learn(votes, pools, now, held(votes, pools))
    return Outcome(judge(votes, pools, now), points(world, pools, odds, order, now), points(world, pools, odds, new_order(odds, now), now), order)


NOTHING = replace(World(), song=0, pair=0)
