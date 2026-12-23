"""Which songs are from the same film or album. A shared album name is not enough: "Rockstar" is a film and also a single."""

from __future__ import annotations

from collections import defaultdict

import numpy as np

from .songs import COLLECTION, Join


def film_groups(facts: list[dict], apart: int = 3) -> np.ndarray:
    """One number per song; the same number means the same film or album, -1 means none.

    Songs with the same album name belong together if they share a singer, composer or lyricist. Parts of a soundtrack by
    different composers are joined as well, unless Apple's years are more than `apart` years away from each other: "Don"
    of 1978 is not "Don" of 2006.
    """
    named: dict[str, list[int]] = defaultdict(list)
    for i, f in enumerate(facts):
        if f["film"] and not COLLECTION.search(f["film"]):
            named[f["film"]].append(i)
    join = Join(len(facts))
    out = np.full(len(facts), -1, np.int64)
    for songs in named.values():
        by_name: dict[str, int] = {}
        for i in songs:
            for s in facts[i]["singers"]:
                join.one(by_name.setdefault(s, i), i)
        parts: dict[int, tuple[int, int]] = {}  # part -> (best known song that is surely from a film, its year)
        for i in songs:
            if facts[i]["film_sure"]:
                parts.setdefault(join.root(i), (i, facts[i].get("year", 0)))
        done: list[tuple[int, int]] = []
        for i, year in parts.values():
            for j, other in done:
                if not year or not other or abs(year - other) <= apart:
                    join.one(i, j)
                    break
            else:
                done.append((i, year))
        for i in songs:
            out[i] = join.root(i)
    _, out[out >= 0] = np.unique(out[out >= 0], return_inverse=True)
    return out
