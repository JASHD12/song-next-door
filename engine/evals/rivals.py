"""Three simple systems without any model. Whoever is not better than these has built nothing.

    words        plain word search over titles, films and names. No idea of languages, years, moods or "not"
    best known   the best-known songs of the language that the wish names, else of all. Reads nothing else
    both         words, and where they find nothing, best known

They never ask back and never see through a trick. They say no only when they find nothing. That is meant to be so.
The searching here is written for this file, on purpose without a look at the assistant's own word search.
"""

from __future__ import annotations

import math
import re
import time
from collections import Counter, defaultdict

from nextsong.search import fold

from .facts import FOREIGN, Facts, Song

FIVE = 5
# Words around a wish that name no song. Written before any result was seen.
EMPTY = """
a an the i me my we you it is are was of in on at to for from by with and or but not no than so do did does have has that this these those what which who
song songs music play give show want need some something any more like please pls film movie album singer composer new old famous best good all other sing sang
gaana gana gaane gane geet ka ke ki ko se me mein mai hai h ho hain aur ya par nahi na jo wo woh ye yeh koi kuch bhi sunao bajao lagao dikhao chahiye wala wale wali sab
गाना गाने गीत संगीत फिल्म का के की को से में है हैं हो और या पर नहीं न जो वो वह ये यह कोई कुछ भी सुनाओ बजाओ लगाओ दिखाओ चाहिए वाला वाले वाली साथ बाद लिए मत दो
"""
LANGUAGES = {
    "hi": "hindi bollywood हिंदी हिन्दी", "ta": "tamil तमिल", "pa": "punjabi panjabi पंजाबी", "te": "telugu तेलुगु तेलुगू", "ml": "malayalam मलयालम",
    "ur": "urdu उर्दू", "bn": "bengali bangla बंगाली बांग्ला", "kn": "kannada कन्नड़ कन्नड", "hr": "haryanvi हरियाणवी", "mr": "marathi मराठी",
    "en": "english अंग्रेज़ी अंग्रेजी", "bh": "bhojpuri भोजपुरी", "gu": "gujarati गुजराती", "as": "assamese असमिया", "ra": "rajasthani राजस्थानी",
    "or": "odia oriya ओड़िया", FOREIGN: "international western",
}  # fmt: skip


def split(text: str) -> list[str]:
    # Vowel signs of Hindi are no letters for \w, so the words are cut at everything that is neither.
    return [f for w in re.findall(r"[\w\u0900-\u097f]+", text) if (f := fold(w))]


class Words:
    """Points for each word that a song shares with the wish: the rarer the word, the more (BM25 with its usual numbers)."""

    def __init__(self, facts: Facts, much: float = 1.2, length: float = 0.75) -> None:
        self.facts = facts
        self.empty = frozenset(split(EMPTY))
        self.at: dict[str, dict[int, float]] = defaultdict(dict)
        texts = [Counter(split(" ".join([s.title, s.film if s.film != s.title else "", *s.singers]))) for s in facts.songs]
        middle = sum(map(Counter.total, texts)) / max(1, len(texts))
        for row, words in enumerate(texts):
            for word, n in words.items():
                self.at[word][row] = n * (much + 1) / (n + much * (1 - length + length * words.total() / middle))

    def find(self, text: str, most: int = FIVE) -> list[Song]:
        points: dict[int, float] = defaultdict(float)
        for word in set(split(text)) - self.empty:
            have = self.at.get(word, {})
            weight = math.log(1 + (len(self.facts.songs) - len(have) + 0.5) / (len(have) + 0.5))
            for row, p in have.items():
                points[row] += weight * p
        return [self.facts.songs[row] for row in sorted(points, key=lambda r: (-points[r], r))[:most]]


def language(text: str) -> str:
    words = set(split(text))
    return next((code for code, names in LANGUAGES.items() if words & set(split(names))), "")


def best_known(facts: Facts, text: str, most: int = FIVE) -> list[Song]:
    code = language(text)
    return [s for s in facts.songs if not code or s.language == code][:most]


def reasons(text: str, song: Song, facts: Facts) -> list[dict]:
    """Only what holds: a name that stands in the wish, the language that it asks for, or that the song is well known."""
    words = set(split(text))
    out = [{"is": "singers", "of": n} for n in song.singers if words & set(split(n))][:1]
    if song.film and words & set(split(song.film)):
        out.append({"is": "film", "of": song.film})
    if song.language and song.language == language(text):
        out.append({"is": "language", "of": song.language})
    if not out and facts.known(song, "well"):
        out.append({"is": "known", "of": "well"})
    return out


def answers(facts: Facts, wishes: list[dict]) -> dict[str, dict[int, dict]]:
    words = Words(facts)
    ways = {
        "words": words.find,
        "best known": lambda text: best_known(facts, text),
        "both": lambda text: words.find(text) or best_known(facts, text),
    }
    out: dict[str, dict[int, dict]] = {}
    for name, way in ways.items():
        out[name] = {}
        for w in wishes:
            began = time.perf_counter()
            songs = way(w["text"])
            took = round(1000 * (time.perf_counter() - began), 2)
            line = {"n": w["n"], "outcome": "answer" if songs else "no", "songs": [{"id": s.id, "reasons": reasons(w["text"], s, facts)} for s in songs]}
            out[name][w["n"]] = line | {"questions": [], "sentences": "" if songs else "Nothing found.", "ms": took, "units": 0, "calls": 0}
    return out
