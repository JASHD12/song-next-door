"""Keeps the exam out of the training. The 200 golden wishes are only compared with: nothing of them is printed, kept or given to a caller."""

from __future__ import annotations

import re
from collections import Counter
from collections.abc import Iterable, Sequence
from pathlib import Path

from evals import golden
from nextsong.search import fold

NEAR = 0.75  # as much of the letters, or of the words, may not be the same
LONG = 4  # a golden wish of so many words may not stand inside another text either
_WORD = re.compile(r"[^\s,.!?;:()\"'|/&\-।]+")
# Words that carry nothing: two wishes that differ only here ask for the same
_FILLER = """
a an the for from by of in on at and or with to me i we want need like please pls find play give show put some any something songs song music track tracks
numbers number can you is are was that this it my film movie sung singer singing sings voice recommend suggest looking let hear good got have thanks years year
gaana gaane gana gane geet ka ke ki ko se mein me ho hai hain wala wale wali koi kuch chahiye sunao mujhe aur bajao dikhao batao lagao do na yaar bhai jo us uske
गाना गाने गीत नग़मे सॉन्ग का के की को से में हो है वाला वाले वाली कोई कुछ चाहिए सुनाओ मुझे और बजाओ दिखाओ बताओ लगाओ दो ना यार भाई जो उस उसके फ़िल्म फिल्म मूवी दशक dashak
"""
FILLER = {fold(w) for w in _FILLER.split()}


def _grams(s: str) -> frozenset[str]:
    s = f"  {s} "
    return frozenset(s[i : i + 3] for i in range(len(s) - 2))


class Sketch:
    """What is compared of a text. `fold` writes Hindi and Latin letters the same way, so the same wish in the other script is found too."""

    def __init__(self, text: str) -> None:
        self.words = tuple(f for w in _WORD.findall(text) if (f := fold(w)))
        self.line = " ".join(self.words)
        self.grams = _grams(self.line)
        self.meat = frozenset(w for w in self.words if w not in FILLER) or frozenset(self.words)


def dice(a: frozenset, b: frozenset) -> float:
    return 2 * len(a & b) / (len(a) + len(b)) if a and b else 0.0


def jaccard(a: frozenset, b: frozenset) -> float:
    return len(a & b) / len(a | b) if a and b else 0.0


def why(new: Sketch, old: Sketch) -> str:
    """How a new text is too near to an old one, or "" if it is not."""
    if new.line == old.line:
        return "equal"
    if new.meat == old.meat:
        return "asks the same"
    if dice(new.grams, old.grams) >= NEAR:
        return "letters"
    if jaccard(frozenset(new.words), frozenset(old.words)) >= NEAR or jaccard(new.meat, old.meat) >= NEAR:
        return "words"
    if len(old.words) >= LONG and f" {old.line} " in f" {new.line} ":
        return "inside"
    return ""


class Guard:
    def __init__(self, texts: Iterable[str]) -> None:
        self._old = [Sketch(t) for t in texts]
        self.dropped: Counter[str] = Counter()

    @classmethod
    def exam(cls, file: Path = golden.FILE) -> Guard:
        return cls(w["text"] for w in golden.read(file))

    def near(self, texts: str | Sequence[str]) -> str:
        for text in [texts] if isinstance(texts, str) else texts:
            new = Sketch(text)
            for old in self._old:
                if found := why(new, old):
                    return found
        return ""

    def keeps(self, texts: str | Sequence[str]) -> bool:
        found = self.near(texts)
        if found:
            self.dropped[found] += 1
        return not found
