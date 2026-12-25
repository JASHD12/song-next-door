"""Reads the plain facts out of a wish, by rules alone: language, years, moods, "no remix". Python only, for the comparison.

On the site a language model does this. The rules show how far one gets without any, and they are what the model has to beat.
Words are compared in the folded form of nextsong/search.py, so "udaas", "udas" and "उदास" are the same word.
"""

from __future__ import annotations

import re
from collections.abc import Sequence
from dataclasses import dataclass

from nextsong.label import Tag
from nextsong.search import fold

LANGUAGES = {
    "hi": "hindi bollywood हिंदी हिन्दी", "pa": "punjabi panjabi पंजाबी", "ta": "tamil तमिल", "te": "telugu तेलुगु", "ml": "malayalam मलयालम",
    "ur": "urdu उर्दू", "bn": "bengali bangla बंगाली बांग्ला", "kn": "kannada कन्नड़", "hr": "haryanvi हरियाणवी", "mr": "marathi मराठी",
    "bh": "bhojpuri भोजपुरी", "gu": "gujarati गुजराती", "wo": "international western इंटरनेशनल",
}  # fmt: skip
_LANGUAGE = {fold(w): code for code, words in LANGUAGES.items() for w in words.split()}
_WORDS = {"sixties": 1960, "seventies": 1970, "eighties": 1980, "nineties": 1990}
OLD = {fold(w) for w in ("old", "purane", "purana", "purani", "पुराने", "पुराना", "पुरानी")}
OLD_UNTIL = 1989
# Words that only make the sentence. They say nothing about a song.
_EMPTY = """
        a an the for from by of in on and or with some any something song songs music track play me my i want need like please find
        gaana gaane gana gane geet ka ke ki ko se mein me ho wala wale wali koi kuch chahiye sunao mujhe aur dashak
        गाना गाने गीत का के की को से में हो वाला वाले वाली कोई कुछ चाहिए सुनाओ मुझे और दशक
"""
EMPTY = {fold(w) for w in _EMPTY.split()}


_WORD = re.compile(r"[^\s,.!?;:()\"]+")


@dataclass(frozen=True)
class Wish:
    language: str = ""
    since: int = 0
    until: int = 0
    moods: tuple[str, ...] = ()
    no_remix: bool = False
    singers: frozenset[int] = frozenset()  # places in the lists of songs.json. Several people or films can share a name
    films: frozenset[int] = frozenset()
    rest: tuple[str, ...] = ()  # words that are no language, year or mood, as typed
    more: bool = False  # some of these words are no name either: perhaps a title

    @property
    def empty(self) -> bool:
        return not (self.language or self.until or self.moods or self.singers or self.films)


class Reader:
    def __init__(self, tags: list[Tag], singers: Sequence[str] = (), films: Sequence[str] = ()) -> None:
        self.mood: dict[tuple[str, ...], str] = {}
        for t in tags:
            for phrase in (t.name, *t.english, *t.hinglish, *t.hindi):
                self.mood.setdefault(tuple(fold(w) for w in phrase.split()), t.name)
        self.longest = max(map(len, self.mood))
        # "3", "Party" and "Love Songs" are films or albums too, but in a wish they are mostly just words
        taken = EMPTY | _LANGUAGE.keys() | {w for words in self.mood for w in words}
        self.names: dict[tuple[str, ...], tuple[set[int], set[int]]] = {}
        for which, names in enumerate((singers, films)):
            for i, name in enumerate(names):
                words = tuple(f for w in _WORD.findall(name.lower()) if (f := fold(w)))
                if sum(map(len, words)) >= 4 and not all(w in taken for w in words):
                    self.names.setdefault(words, (set(), set()))[which].add(i)
        self.most = max(map(len, self.names), default=0)

    def read(self, wish: str) -> Wish:
        low = wish.lower()
        no_remix = bool(re.search(r"\b(no|without|not a) remix|\bbina remix|बिना रीमिक्स", low))
        if no_remix:
            low = re.sub(r"\b(no|without|not a|bina) remix\w*|बिना रीमिक्स", " ", low)
        language, since, until, moods, rest = "", 0, 0, [], []
        people: set[int] = set()
        films: set[int] = set()
        words = _WORD.findall(low)
        folded = tuple(map(fold, words))
        at, more = 0, False
        while at < len(words):
            word, plain = words[at], fold(words[at])
            decade = re.fullmatch(r"(?:(19|20))?([0-9])0(?:'?s)?", word)
            step = 1
            name = next((n for n in range(self.most, 0, -1) if folded[at : at + n] in self.names), 0)
            if name:
                people |= self.names[folded[at : at + name]][0]
                films |= self.names[folded[at : at + name]][1]
                rest += words[at : at + name]
                at += name
                continue
            size = next((n for n in range(self.longest, 0, -1) if tuple(map(fold, words[at : at + n])) in self.mood), 0)
            if plain in _LANGUAGE:
                language = language or _LANGUAGE[plain]
            elif decade and (word.endswith("s") or (at + 1 < len(words) and fold(words[at + 1]) in {"ke", "dasak"}) or (at + 2 < len(words) and fold(words[at + 2]) == "dasak")):
                tens = int(decade[2]) * 10
                since = (int(decade[1]) * 100 if decade[1] else 1900 if tens >= 30 else 2000) + tens
                until = since + 9
            elif word in _WORDS:
                since, until = _WORDS[word], _WORDS[word] + 9
            elif re.fullmatch(r"(19[3-9]|20[0-3])\d", word):
                since = until = int(word)
            elif plain in OLD:
                until = until or OLD_UNTIL
            elif size:
                step = size
                mood = self.mood[tuple(map(fold, words[at : at + size]))]
                if mood not in moods:
                    moods.append(mood)
            elif plain not in EMPTY:
                rest.append(word)
                more = True
            at += step
        return Wish(language, since, until, tuple(moods), no_remix, frozenset(people), frozenset(films), tuple(rest), more)
