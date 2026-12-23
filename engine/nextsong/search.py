"""Search that forgives spelling. The website has the same rules in TypeScript; check/search.json keeps both equal."""

from __future__ import annotations

import unicodedata
from bisect import bisect_left
from dataclasses import dataclass
from functools import lru_cache

# Hindi letters to one Latin sound each. Vowel signs and full vowels share a sound; the silent sign and dots vanish.
_HINDI = {
    "अ": "a", "आ": "a", "इ": "i", "ई": "i", "उ": "u", "ऊ": "u", "ऋ": "ri", "ए": "e", "ऐ": "e", "ओ": "o", "औ": "o", "ऑ": "o",
    "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "ृ": "ri", "े": "e", "ै": "e", "ो": "o", "ौ": "o", "ॉ": "o",
    "ं": "n", "ँ": "n", "ः": "", "्": "", "़": "",
    "क": "k", "ख": "k", "ग": "g", "घ": "g", "ङ": "n", "च": "c", "छ": "c", "ज": "j", "झ": "j", "ञ": "n",
    "ट": "t", "ठ": "t", "ड": "d", "ढ": "d", "ण": "n", "त": "t", "थ": "t", "द": "d", "ध": "d", "न": "n",
    "प": "p", "फ": "f", "ब": "b", "भ": "b", "म": "m", "य": "y", "र": "r", "ल": "l", "ळ": "l", "व": "v",
    "श": "s", "ष": "s", "स": "s", "ह": "h",
}  # fmt: skip
# Latin spellings of one sound. Applied one after the other, in this order. The consonants come before the Hindi letters
# are turned into Latin ones, because the two letters of "पहला" (p, h) are not an English "ph".
_CONSONANTS = (
    ("chh", "c"), ("ch", "c"), ("sh", "s"), ("ph", "f"), ("th", "t"), ("dh", "d"), ("bh", "b"), ("kh", "k"),
    ("gh", "g"), ("jh", "j"), ("w", "v"), ("z", "j"), ("x", "ks"), ("q", "k"), ("ck", "k"),
)  # fmt: skip
_VOWELS = (
    ("ee", "i"), ("ii", "i"), ("oo", "u"), ("uu", "u"), ("ou", "o"), ("au", "o"), ("ai", "e"), ("ei", "e"), ("ey", "e"), ("ia", "iya"),
)  # fmt: skip


@lru_cache(maxsize=1 << 20)
def fold(text: str) -> str:
    """'Tumhi Ho', 'tum hi ho' and 'तुम ही हो' all become 'tumhiho'. Only a-z and 0-9 are left."""
    out = unicodedata.normalize("NFD", text.lower())
    for old, new in _CONSONANTS:
        out = out.replace(old, new)
    out = "".join(_HINDI.get(c, c) for c in out)
    for old, new in _VOWELS:
        out = out.replace(old, new)
    kept = [c for c in out if "a" <= c <= "z" or "0" <= c <= "9"]
    # Two equal letters in a row become one. Digits stay: 'Track 11' is not 'Track 1'.
    return "".join(c for i, c in enumerate(kept) if i == 0 or c != kept[i - 1] or c.isdigit())


def bones(folded: str) -> str:
    """The first letter, then only the consonants: vowels are where spellings differ most."""
    return folded[:1] + "".join(c for c in folded[1:] if c not in "aeiouyhn")


def pairs_of(folded: str) -> frozenset[str]:
    """Every two neighbouring letters, plus a mark for the first letter."""
    return frozenset([folded[i : i + 2] for i in range(len(folded) - 1)] + ["^" + folded[:1]])


@dataclass(frozen=True)
class Entry:
    title: str
    film: str
    singers: tuple[str, ...]


class Index:
    """Songs must come in order of popularity: the place in the list settles close calls."""

    def __init__(self, entries: list[Entry]) -> None:
        self.titles = [fold(e.title) for e in entries]
        self.bones = [bones(t) for t in self.titles]
        self.pairs = [pairs_of(t) for t in self.titles]
        self.where: dict[str, list[int]] = {}
        for i, found in enumerate(self.pairs):
            for p in sorted(found):
                self.where.setdefault(p, []).append(i)
        # Films and singers, from every word on: "Arijit Singh" is found by "arijit" and by "singh".
        names: dict[str, set[int]] = {}
        for i, e in enumerate(entries):
            for text in (e.film, *e.singers):
                words = text.split()
                for k in range(len(words)):
                    names.setdefault(fold(" ".join(words[k:])), set()).add(i)
        names.pop("", None)
        self.names = sorted(names)
        self.rows = [names[n] for n in self.names]

    def _titles(self, asked: str) -> dict[int, float]:
        mine = pairs_of(asked)
        shared: dict[int, int] = {}
        for p in mine:
            for i in self.where.get(p, ()):
                shared[i] = shared.get(i, 0) + 1
        frame, out = bones(asked), {}
        for i, n in shared.items():
            score = 2 * n / (len(mine) + len(self.pairs[i]))
            if self.titles[i] == asked:
                score += 0.5
            elif self.titles[i].startswith(asked):
                score += 0.3
            if self.bones[i] == frame:
                score += 0.2
            out[i] = score
        return out

    def _people_and_films(self, asked: str) -> set[int]:
        """Songs with a film or singer that has a word where `asked` begins."""
        out: set[int] = set()
        if len(asked) >= 3:
            for j in range(bisect_left(self.names, asked), len(self.names)):
                if not self.names[j].startswith(asked):
                    break
                out |= self.rows[j]
        return out

    def find(self, text: str, most: int = 5) -> list[int]:
        """Places of the best songs. Title first, then film or singer, then title followed by film or singer."""
        asked = fold(text)
        if len(asked) < 2:
            return []
        score = self._titles(asked)
        for i in self._people_and_films(asked):
            score[i] = max(score.get(i, 0.0), 0.9)
        words = text.split()
        for cut in range(1, len(words)):
            left, right = fold(" ".join(words[:cut])), fold(" ".join(words[cut:]))
            if len(left) < 2 or len(right) < 3:
                continue
            extra = self._people_and_films(right)
            if extra:
                for i, s in self._titles(left).items():
                    if i in extra:
                        score[i] = max(score.get(i, 0.0), s + 0.25)
        total = len(self.titles)
        ranked = sorted(((-(s + 0.15 * (total - i) / total), i) for i, s in score.items() if s >= 0.45))
        return [i for _, i in ranked[:most]]
