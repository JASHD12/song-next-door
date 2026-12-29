"""The sums of votes: the question to the database, and the way from its answer to arrays."""

from __future__ import annotations

import re
import sqlite3
from pathlib import Path
from statistics import median

import numpy as np

from . import DAILY, FULL, HOURLY, PARTS, POOL
from .fit import Pools, Votes

HERE = Path(__file__).parent
VERSION = re.compile(r"^[0-9a-f]{10}$")
FIELDS = ("part", "from_id", "to_id", "card", "arm", "chance", "step", "likes", "votes")

# A wave, as in tools/watchman.ts, but with the days on both sides, because here the past is known
WAVE = 300
FAR = 6
ALIKE = 0.35
BUNCH = 25


def waves(hours: list[tuple[int, int]]) -> list[int]:
    """The hours with a sudden wave of votes, from (hour, votes). Hours without votes may be missing."""
    if not hours:
        return []
    count = dict(hours)
    first, last = min(count), max(count)
    out = []
    for hour, votes in hours:
        if votes < WAVE:
            continue
        same = [count.get(h, 0) for d in range(-7, 8) if d for h in range(hour + 24 * d - 1, hour + 24 * d + 2) if first <= h <= last]
        middle = median(same) if same else 0
        spread = max(1.4826 * median([abs(n - middle) for n in same]) if same else 0, ALIKE * middle, (BUNCH * middle) ** 0.5, 10)
        if votes > middle + FAR * spread:
            out.append(hour)
    return sorted(out)


def question(versions: list[str], left_out: list[int]) -> str:
    """The text of sums.sql with everything filled in."""
    if not versions or not all(VERSION.match(v) for v in versions):
        raise ValueError("a version has ten characters of 0-9 and a-f")
    text = (HERE / "sums.sql").read_text(encoding="utf8")
    names = ", ".join(f"'{v}'" for v in versions)
    fill = {"versions": names, "waves": ", ".join(str(int(h)) for h in left_out), "hourly": str(HOURLY), "daily": str(DAILY)}
    for name, value in fill.items():
        text = text.replace(f"[{name}]", value)
    return text


def ask(db: sqlite3.Connection, versions: list[str]) -> list[tuple]:
    """The same two questions that tools/votes.ts asks the live database, for tests and pretend visitors."""
    hours = db.execute("SELECT hour, count(*) FROM tries GROUP BY hour").fetchall()
    return db.execute(question(versions, waves(hours))).fetchall()


def read(rows: list[tuple], pools: Pools, place: dict[tuple[int, int], tuple[int, int]]) -> tuple[Votes, int]:
    """The drawn votes as arrays, and how many had to be left out. place: (song on screen, song on the card) -> (place in Pools.starts, rank), by Apple number.

    Whoever writes a script can send anything, so a pair that is in no pool, an impossible card or a chance that no page has said counts for nothing."""
    good, left = [], 0
    for part, start, to, card, arm, chance, _, likes, votes in rows:
        if arm != "draw":
            continue
        at = place.get((start, to))
        if at is None or not 0 <= part < PARTS or not 2 <= card <= 5 or not FULL <= chance <= 1000 or not 0 <= likes <= votes:
            left += votes
            continue
        good.append((part, *at, card, chance == FULL, likes, votes))
    table = np.array(good, dtype=np.int64).reshape(-1, 7).T
    part, start, rank, card, draw, likes, votes = table
    return Votes(part, start, rank, card, draw.astype(bool), likes.astype(float), votes.astype(float)), left


def places(pools: Pools, ids: np.ndarray) -> dict[tuple[int, int], tuple[int, int]]:
    """ids: the Apple number of each row"""
    return {(int(ids[s]), int(ids[pools.songs[i, r]])): (i, r) for i, s in enumerate(pools.starts) for r in range(POOL)}
