"""The versions: which one is in use, what each look has found, and the way back. docs/ML-PLAN.md, 9.6."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from nextsong.rank import Shop

from . import AGAIN, FIRST, POOL
from .fit import Pools, held, learn
from .gate import Verdict, judge
from .pools import pool_of
from .pretend import today
from .votes import places, read

HEAD = ("day", "version", "ratings", "drawn", "lead", "low", "high", "range", "result", "in use")


@dataclass
class Books:
    """folder: engine/learn. live: the file that the build puts on the site, if there is one."""

    folder: Path
    live: Path

    @property
    def ledger(self) -> Path:
        return self.folder / "steps.tsv"

    def lines(self) -> list[dict[str, str]]:
        if not self.ledger.exists():
            return []
        rows = [line.split("\t") for line in self.ledger.read_text(encoding="utf8").splitlines() if line]
        return [dict(zip(rows[0], row, strict=True)) for row in rows[1:]]

    def write(self, **line: object) -> None:
        if not self.ledger.exists():
            self.ledger.write_text("\t".join(HEAD) + "\n", encoding="utf8")
        with self.ledger.open("a", encoding="utf8") as out:
            out.write("\t".join(str(line.get(name, "")) for name in HEAD) + "\n")

    def current(self) -> dict | None:
        return json.loads(self.live.read_text(encoding="utf8")) if self.live.exists() else None

    def file(self, step: int) -> Path:
        return self.folder / "steps" / f"{step}.json"

    def bring_in(self, body: dict) -> None:
        text = json.dumps(body, separators=(",", ":")) + "\n"
        self.file(body["step"]).parent.mkdir(exist_ok=True)
        self.file(body["step"]).write_text(text, encoding="utf8")
        self.live.write_text(text, encoding="utf8")

    def back(self, day: str) -> str:
        """The version before the one in use, or today's engine alone if there is none."""
        now = self.current()
        if not now:
            return "Nothing learned is in use."
        before = now["before"]
        if before:
            self.live.write_bytes(self.file(before).read_bytes())
        else:
            self.live.unlink()
        self.write(day=day, version=now["version"], result=f"back from {now['step']}", **{"in use": before})
        return f"Step {now['step']} is out. In use now: {f'step {before}' if before else 'today’s engine alone'}."


def order_of(body: dict | None, version: str, pools: Pools, ids: np.ndarray) -> np.ndarray:
    """The order in use, as places in the pools of today's engine. A file for other songs counts for nothing, on the site too."""
    order = today(pools)
    if not body or body["version"] != version:
        return order
    for i, start in enumerate(pools.starts):
        new = body["orders"].get(str(int(ids[start])))
        if new and sorted(new) == sorted("012345"[:POOL]):
            order[i] = [int(place) for place in new]
    return order


def reordered(found: list[tuple[int, int, int]], rows: list[int]) -> list[tuple[int, int, int]]:
    """The list of next songs with these songs in this order: they share out the places and points that they have among them. As in site/src/learn/trial.ts."""
    at = [i for i, x in enumerate(found) if x[0] in rows]
    if len(at) != len(rows):
        return found
    of = {row: why for row, _, why in found}
    out = list(found)
    for i, row in zip(at, rows, strict=True):
        out[i] = (row, found[i][1], of[row])
    return out


def orders(shop: Shop, pools: Pools, order: np.ndarray, ids: np.ndarray) -> dict[str, str]:
    """What the site has to know: "102345" for a song on screen says that the first two of its pool change places.

    Only the pools that change. One whose six songs would not stay the same six is left out."""
    out = {}
    for i in np.flatnonzero((order != np.arange(POOL)).any(1)):
        start, rows = int(pools.starts[i]), [int(x) for x in pools.songs[i][order[i]]]
        plain = shop.next[start]
        shop.next[start] = reordered(plain, rows)
        same = pool_of(shop, start) == rows
        shop.next[start] = plain
        if same:
            out[str(int(ids[start]))] = "".join(str(int(place)) for place in order[i])
    return out


@dataclass(frozen=True)
class Look:
    text: list[str]
    changed: bool


def points(v: Verdict) -> str:
    return f"{v.lead:+.1f} likes in 100 ratings ({100 * v.level:.0f}% range {v.low:+.1f} to {v.high:+.1f})"


def step(books: Books, shop: Shop, pools: Pools, answer: dict, version: str, day: str) -> Look:
    """One look. answer: what tools/votes.ts has written."""
    if version not in answer["versions"]:
        return Look([f"These votes are for other songs than {version}. Fetch them again: npm run votes"], False)
    lines = [line for line in books.lines() if line["range"]]
    # Fresh votes since the day of the last look. The day itself does not count, because part of it was judged already
    ratings = sum(n for of, n in answer["days"] if not lines or of > lines[-1]["day"])
    need = AGAIN if lines else FIRST
    if ratings < need:
        return Look([f"Not enough yet: {ratings:,} of {need:,} ratings{' since the last look' if lines else ''}. Nothing was looked at."], False)
    ids = np.array([s.id for s in shop.songs])
    votes, left = read(answer["sums"], pools, places(pools, ids))
    body = books.current()
    now, plain = order_of(body, version, pools, ids), today(pools)
    still = held(votes, pools)
    first = judge(votes, pools, now)
    verdicts = [first] if (now == plain).all() else [first, judge(votes, pools, now, against=plain)]
    text = [f"{ratings:,} new ratings, {first.votes:,} drawn cards could judge. {left:,} votes fit no pool and were left out."]
    if still.any():
        text.append(f"{int(still.sum())} pools stay as they are: far more votes for one song than for its neighbours, which looks like false ones.")
    text += [f"Against the {name}: {points(v)}" for name, v in zip(("order in use", "engine without votes"), verdicts, strict=False)]
    passed = all(v.passed for v in verdicts)
    used = body["step"] if body and body["version"] == version else 0
    if passed:
        number = max([0, *(int(p.stem) for p in (books.folder / "steps").glob("*.json"))]) + 1
        after = learn(votes, pools, now, still)
        found = orders(shop, pools, after, ids)
        books.bring_in({"version": version, "step": number, "before": used, "orders": found})
        used = number
        text += [
            f"Step {number} is ready: {len(found):,} songs get another order. It is on the site only after somebody has read this, committed it and put it online.",
            *risers(shop, pools, now, after),
        ]
    else:
        text.append("Not the whole range is above 0. Nothing changes.")
    books.write(day=day, version=version, ratings=ratings, drawn=first.votes, lead=f"{first.lead:.2f}", low=f"{first.low:.2f}", high=f"{first.high:.2f}",
                range=f"{first.level:.2f}", result="in" if passed else "nothing changes", **{"in use": used})  # fmt: skip
    return Look(text, passed)


def risers(shop: Shop, pools: Pools, before: np.ndarray, after: np.ndarray, most: int = 10) -> list[str]:
    """The songs that rise after most songs. Somebody has to read this: careful false likes look like any others."""
    up = np.argsort(before, axis=1) - np.argsort(after, axis=1)
    rise = np.bincount(pools.songs.ravel(), np.maximum(0, up).ravel(), pools.size)
    top = [int(r) for r in np.argsort(-rise, kind="stable")[:most] if rise[r] > 0]
    return [
        "Rises most. Is there a song that somebody might want to push?",
        *(f"  {shop.songs[r].title} ({shop.songs[r].id}): {rise[r]:.0f} places in all lists together" for r in top),
    ]
