"""For step 5 of docs/ML-PLAN.md: can real plays tell a good label from a bad one?

Run it in the engine folder, a few seconds: .venv/bin/python -m studies.themes

There are no labels yet, so words in the titles stand in for them. If a label means something, songs that carry it are
played together more often than their look-alikes: songs in the same language, from the same decade and about as well known.
Songs of the same film do not count, because people play them together anyway.
"""

from __future__ import annotations

import re
from collections import defaultdict

import numpy as np

from nextsong import rank
from studies import website

NEAR = 30  # real neighbours of each song
ALIKE = 12  # look-alikes of each song
LEAST = 8  # songs that a theme needs
THEMES = {
    "rain": r"\b(baarish\w*|barish\w*|barsaat\w*|sawan|saawan|saavan|barso|megha|mazhai|rain|baadal|badal)\b",
    "wedding": r"\b(shaadi|shadi|dulhan\w*|mehndi|mehendi|baraat|baarat|doli|sangeet|dulhe|dulha|kalyana\w*|viah|jhanjar|bride)\b",
    "holi": r"\b(holi|rang barse|balam pichkari|gulaal|phagun)\b",
    "devotional": r"(chalisa|aarti|bhajan|mantra|stotram|tandav|krishna|govind|hanuman|ganesha|shri ram|shree ram|jai shri|waheguru|satnam|shabad|mahadev|bholenath)",
    "lo-fi": r"lo-?fi",
    "party": r"\b(party|daaru|daru|sharab\w*|desi kalakaar|dj|naach\w*|nach\w*|dance)\b",
    "heartbreak": r"\b(bewafa\w*|judai|judaai|dard|tanha\w*|alvida|channa mereya|tadap|aansu|rona|broken|gham|bichh?d\w*)\b",
    "night and moon": r"\b(raat\w*|raatein|night|nindiya|lori|chand|chaand)\b",
    "garba": r"\b(garba|dholida|chogada|navratri|nagada)\b",
    "patriotic": r"\b(vande mataram|watan|desh|bharat|india|sarfaroshi|teri mitti)\b",
}


def main() -> None:
    shop, _ = website()
    songs = shop.songs
    near = [[row for row, _, why in shop.next.get(i, ()) if why == rank.PLAYED][:NEAR] for i in range(len(songs))]
    alike = defaultdict(list)
    for i, song in enumerate(songs):
        alike[song.language, song.year // 10].append(i)

    def share(i: int, theme: set[int]) -> float | None:
        """How many of the song's real neighbours from other films carry the theme."""
        others = [row for row in near[i] if songs[i].film < 0 or songs[row].film != songs[i].film]
        return sum(row in theme for row in others) / len(others) if others else None

    rng = np.random.default_rng(1)
    print(f"{'theme':16s} songs  neighbours with it  for look-alikes  times more often (95% range)")
    for name, words in THEMES.items():
        rows = [i for i, song in enumerate(songs) if re.search(words, song.title, re.I) and near[i]]
        if len(rows) < LEAST:
            print(f"{name:16s} {len(rows):5d}  too few")
            continue
        theme, mine, theirs = set(rows), [], []
        for i in rows:
            own = share(i, theme)
            if own is None:
                continue
            pool = [j for j in alike[songs[i].language, songs[i].year // 10] if j not in theme and near[j]]
            found = [share(j, theme) for j in sorted(pool, key=lambda j: abs(j - i))[:ALIKE]]
            found = [x for x in found if x is not None]
            mine.append(own)
            theirs.append(np.mean(found) if found else 0.0)
        a, b = np.array(mine), np.array(theirs)
        again = rng.integers(0, len(a), (2000, len(a)))
        low, high = np.quantile(a[again].mean(1) / np.maximum(b[again].mean(1), 1e-9), (0.025, 0.975))
        times = f"{a.mean() / b.mean():.1f} ({low:.1f} to {high:.1f})" if b.mean() > 0.001 else "look-alikes have almost none"
        print(f"{name:16s} {len(rows):5d}  {a.mean():18.1%}  {b.mean():15.1%}  {times}")


if __name__ == "__main__":
    main()
