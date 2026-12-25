"""How long does a browser need for the order of 30 songs? The goal is 50 milliseconds on a slowed processor.

python -m lab.order_time takes the first 30 next songs of 200 songs from the files of the website, with prices like those
that were learned, and lets Chromium order them, 4 and 6 times slower than this machine. Writes its part of docs/lab-order.json.
"""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

import numpy as np
from scipy import sparse

from nextsong import language as lang
from studies import website

from .order import MOST_SONGS, Facts, tables
from .order_exam import RESULT

HOW_MANY = 200
SLOWER = (1, 4, 6)
PRICES = {"years": (0, 0.05, 0.07, 0.1, 0.13, 0.07), "language": (0, 0.34, -0.12), "film": (0, -0.6), "singer": (0, -0.25), "lists": (0, 0.2, 0.3, 0.4, 0.5, 0.55, 0.7)}


def main() -> None:
    shop, places = website()
    songs = shop.songs
    at, who = zip(*((i, k) for i, s in enumerate(songs) for k in s.singers), strict=True)
    pairs = [(a, b, k + 1) for a, some in shop.next.items() for k, (b, *_) in enumerate(some)]
    a, b, place = (np.array(x) for x in zip(*pairs, strict=True))
    facts = Facts(
        np.array([lang.CODES.index(s.language) for s in songs]), np.array([s.year for s in songs]),
        sparse.csr_array((np.ones(len(at), int), (at, who)), shape=(len(songs), len(places.singers))), np.array([s.film for s in songs]),
        np.zeros(len(songs)), np.full(len(songs), -1), sparse.csr_array((place, (a, b)), shape=(len(songs), len(songs))),
    )  # fmt: skip
    full = [i for i in shop.next if len(shop.next[i]) >= MOST_SONGS]
    asked = np.random.default_rng(1).choice(full, HOW_MANY, replace=False)
    lists = [[int(i), *(r for r, *_ in shop.next[int(i)][: MOST_SONGS - 1])] for i in asked]
    text = "\n".join(json.dumps(q) for q in tables(facts, lists, PRICES, 0.5, 0.5))
    out = {}
    for slower in SLOWER:
        run = subprocess.run(
            ["node", "--disable-warning=ExperimentalWarning", str(Path(__file__).with_name("order_time.cjs")), str(slower)], input=text, capture_output=True, text=True, check=True
        )
        for name, times in json.loads(run.stdout).items():
            middle, most = np.quantile(times, (0.5, 0.95))
            out.setdefault(f"{slower} times slower", {})[name] = {"middle": round(float(middle), 1), "95 of 100": round(float(most), 1), "slowest": round(max(times), 1)}
    print(out)
    old = json.loads(RESULT.read_text()) if RESULT.exists() else {}
    RESULT.write_text(json.dumps(old | {"milliseconds": out}, indent=1) + "\n")


if __name__ == "__main__":
    main()
