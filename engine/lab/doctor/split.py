"""The test songs, drawn before the first rule was written, and what is known about them.

Wrong: 60 of the songs in corrections.tsv, as they stood before they were corrected. Right: 60 songs that the check of all
songs on 24 December looked at and left as they are. The other corrected songs are for building the rules.
"""

from __future__ import annotations

import json
import random
import subprocess
from collections.abc import Collection
from dataclasses import dataclass

from nextsong.corrections import FILE, OWN, Fix, load

from .facts import HOME

BEFORE = "8762513^:site/public/data/cd06084581/songs.json"  # the last list before the corrections
SEED = 20261225
WRONG_NUMBERS, WRONG_FACTS, RIGHT = 40, 20, 60
DOUBTFUL = frozenset({2498, 3169, 6768, 10654, 10830, 12176, 12241, 12443, 7040, 7717, 6596, 1381})  # rows that docs/NOTES.md leaves open


@dataclass(frozen=True)
class Split:
    recordings: tuple[int, ...]  # old numbers of songs that had a wrong recording
    facts: tuple[int, ...]  # songs with a wrong year or film
    right: tuple[int, ...]
    practice: tuple[int, ...]  # the other corrected songs

    @property
    def test(self) -> frozenset[int]:
        return frozenset(self.recordings + self.facts + self.right)


def before() -> dict:
    """songs.json as it was before the corrections, out of the history of this repo."""
    return json.loads(subprocess.run(["git", "-C", str(HOME), "show", BEFORE], capture_output=True, check=True).stdout)


def kind(fix: Fix) -> str:
    return "recording" if fix.number != fix.old else "year" if fix.year else "film" if fix.film else "people" if fix.without else "title"


def split(body: dict, asked: Collection[int]) -> Split:
    """asked: the numbers that Apple had a record of. A song without one cannot be compared."""
    draw, fixes = random.Random(SEED), [f for f in load(FILE) if f.old in asked]
    corrected = {f.old for f in load(FILE)}
    numbers = sorted(f.old for f in fixes if kind(f) == "recording")
    facts = sorted(f.old for f in fixes if kind(f) in ("year", "film"))
    fine = sorted(s[0] for row, s in enumerate(body["songs"]) if s[0] not in corrected and s[0] in asked and s[0] not in OWN and row not in DOUBTFUL)
    a, b = draw.sample(numbers, WRONG_NUMBERS), draw.sample(facts, WRONG_FACTS)
    return Split(tuple(a), tuple(b), tuple(draw.sample(fine, RIGHT)), tuple(sorted(corrected - {*a, *b})))
