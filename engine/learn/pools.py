"""The pool of every song: the six songs that today's engine puts behind its best one. site/src/learn/trial.ts finds the same."""

from __future__ import annotations

import numpy as np

from nextsong.rank import Shop, picks

from . import POOL
from .fit import Pools


def pool_of(shop: Shop, row: int) -> list[int] | None:
    """Rows of the six songs, best first. None if the list of this song is too short: then nothing is drawn after it."""
    found = [p.row for p in picks(shop, [row], most=POOL + 1) if p.because == row]
    return found[1:] if len(found) == POOL + 1 else None


def pools_of(shop: Shop, rows: range | None = None) -> Pools:
    found = {row: pool for row in rows or range(shop.shipped) if (pool := pool_of(shop, row))}
    return Pools(np.array(list(found), np.int64), np.array(list(found.values()), np.int64).reshape(-1, POOL), len(shop.songs))
