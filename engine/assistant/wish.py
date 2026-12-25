"""Reads the plain facts out of a wish, by rules alone: language, years, moods, "no remix". Python only, for the comparison.

On the site a language model does this. The rules show how far one gets without any, and they are what the model has to beat.
Words are compared in the folded form of nextsong/search.py, so "udaas", "udas" and "उदास" are the same word.
"""

from __future__ import annotations

import re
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


@dataclass(frozen=True)
class Wish:
    language: str = ""
    since: int = 0
    until: int = 0
    moods: tuple[str, ...] = ()
    no_remix: bool = False
    rest: tuple[str, ...] = ()  # words that are none of this, as typed: perhaps a title or a name

    @property
    def empty(self) -> bool:
        return not (self.language or self.until or self.moods)


class Reader:
    def __init__(self, tags: list[Tag]) -> None:
        self.mood: dict[tuple[str, ...], str] = {}
        for t in tags:
            for phrase in (t.name, *t.english, *t.hinglish, *t.hindi):
                self.mood.setdefault(tuple(fold(w) for w in phrase.split()), t.name)
        self.longest = max(map(len, self.mood))

    def read(self, wish: str) -> Wish:
        low = wish.lower()
        no_remix = bool(re.search(r"\b(no|without|not a) remix|\bbina remix|बिना रीमिक्स", low))
        if no_remix:
            low = re.sub(r"\b(no|without|not a|bina) remix\w*|बिना रीमिक्स", " ", low)
        language, since, until, moods, rest = "", 0, 0, [], []
        words = re.findall(r"[^\s,.!?;:()\"]+", low)
        at = 0
        while at < len(words):
            word, plain = words[at], fold(words[at])
            decade = re.fullmatch(r"(?:(19|20))?([0-9])0(?:'?s)?", word)
            step = 1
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
                name = self.mood[tuple(map(fold, words[at : at + size]))]
                if name not in moods:
                    moods.append(name)
            elif plain not in EMPTY:
                rest.append(word)
            at += step
        return Wish(language, since, until, tuple(moods), no_remix, tuple(rest))
