"""A small made-up world for tests: singers who sing in one language, and listeners who like a few singers."""

import numpy as np

from nextsong import choose, evaluate
from nextsong.score import Plays


def world(songs=300, singers=30, listeners=150, visits=14, seed=1, new_songs=20):
    """(plays, facts, open rows). The last `new_songs` songs are first played in the test months of the tuning turns."""
    rng = np.random.default_rng(seed)
    talk = np.array(["hi", "pa", "ta"])[np.arange(singers) % 3]
    known: dict[str, list[str]] = {}
    for name, code in choose.known().items():
        known.setdefault(code, []).append(name)
    names = [known[str(code)][k // 3] for k, code in enumerate(talk)]
    by = rng.integers(0, singers, songs)
    year = 2026 - rng.integers(0, 30, songs)
    year[-new_songs:] = 2026
    facts, rows = [], []
    for i in range(songs):
        film = f"film {by[i]} {year[i] // 4}"
        facts.append({"title": f"song {i}", "version": "", "singers": [names[by[i]]], "film": film, "film_sure": True,
                      "listeners": 0, "apple": 5000 + i, "year": int(year[i]), "sure_language": str(talk[by[i]])})  # fmt: skip
        rows.append({"film": film, "film_sure": True, "year": int(year[i]) if i % 4 else 0})
    old = np.arange(songs - new_songs)
    who, visit, song, month = [], [], [], []
    for p in range(listeners):
        likes = rng.choice(singers, 3, replace=False)
        for v in range(visits):
            when = evaluate.TUNE - 6 + (v * 9) // visits
            may = np.arange(songs) if when >= evaluate.TUNE else old
            may = may[np.isin(by[may], likes)]
            if len(may) < 5:
                continue
            for s in rng.choice(may, 5, replace=False):
                who.append(p), visit.append(p * visits + v), song.append(int(s)), month.append(when)
    return Plays(*(np.array(x) for x in (who, visit, song, month, np.full(len(who), -1))), songs), facts, rows
