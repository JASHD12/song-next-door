"""Fixed examples in check/learn.json: the page and the tools must give the same answers as Python. python -m learn examples writes them."""

from __future__ import annotations

import random

from nextsong.rank import Shop, picks

from . import POOL
from .pools import pool_of
from .steps import reordered
from .votes import waves


def hours(seed: int, busy: int, waves_at: dict[int, int]) -> list[list[int]]:
    rng = random.Random(seed)
    quiet = [[h, busy * (h % 24) // 24 + rng.randrange(busy // 4 + 2)] for h in range(480_000, 480_000 + 24 * 21)]
    return [[h, n + waves_at.get(h - 480_000, 0)] for h, n in quiet if n or h - 480_000 in waves_at]


def examples(shop: Shop, version: str) -> dict:
    rng = random.Random(20261229)
    pools = []
    for row in [*range(40), *rng.sample(range(40, shop.shipped), 160)]:
        found = pool_of(shop, row)
        after = None
        if found:
            mixed = rng.sample(found, POOL)
            plain = shop.next[row]
            shop.next[row] = reordered(plain, mixed)
            after = [mixed, [p.row for p in picks(shop, [row], most=POOL + 1)]]
            shop.next[row] = plain
        pools.append([row, found, after])
    calm = [hours(1, 20, {}), hours(2, 20, {100: 299}), hours(3, 20, {100: 400}), hours(4, 900, {101: 500, 300: 6000}), hours(5, 60, {0: 900, 503: 900}), [[5, 1000]]]
    return {"version": version, "pools": pools, "waves": [[h, waves([tuple(x) for x in h])] for h in calm]}
