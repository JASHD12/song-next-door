"""The main language of each song. Only Apple's genre is certain; the rest is worked out from singers, film and co-plays."""

from __future__ import annotations

from collections import Counter, defaultdict

import numpy as np
from scipy import sparse

NAMES = {
    "hi": "Hindi", "pa": "Punjabi", "ta": "Tamil", "te": "Telugu", "ml": "Malayalam", "kn": "Kannada", "bn": "Bengali",
    "mr": "Marathi", "gu": "Gujarati", "ur": "Urdu", "hr": "Haryanvi", "bh": "Bhojpuri", "or": "Odia", "as": "Assamese",
    "ra": "Rajasthani", "en": "English", "cl": "Classical", "": "Other", "wo": "International",
}  # fmt: skip
CODES = list(NAMES)
_WORDS = {
    "hindi": "hi", "punjabi": "pa", "tamil": "ta", "telugu": "te", "malayalam": "ml", "kannada": "kn", "bengali": "bn",
    "marathi": "mr", "gujarati": "gu", "urdu": "ur", "bhojpuri": "bh", "odia": "or", "english": "en",
}  # fmt: skip


def named(version: str) -> str:
    """The language that a version word names: 'telugu lofi' -> 'te'."""
    return next((_WORDS[w] for w in version.split() if w in _WORDS), "")


def guess(facts: list[dict], near: sparse.csr_array, singer_language: dict[str, str], sure: dict[int, str] | None = None) -> np.ndarray:
    """A number into CODES per song. Order of trust: sure > version word > film > singers > songs played around it."""
    sure = sure or {}
    out = np.full(len(facts), CODES.index(""), dtype=np.int64)
    found = np.zeros(len(facts), bool)
    talk = {k: v for k, v in singer_language.items() if v}
    for i, f in enumerate(facts):
        code = sure.get(i) or named(f["version"])
        if code:
            out[i], found[i] = CODES.index(code), True
    # Singers work in many languages, a film in one: "Chikni Chameli" is Hindi although its composers are Marathi.
    films: dict[str, Counter] = defaultdict(Counter)
    for i in sure:
        if facts[i]["film"] and facts[i]["film_sure"]:
            films[facts[i]["film"]][sure[i]] += 1
    for i, f in enumerate(facts):
        if not found[i] and f["film_sure"] and f["film"] in films:
            code, n = films[f["film"]].most_common(1)[0]
            if n >= 0.8 * films[f["film"]].total():
                out[i], found[i] = CODES.index(code), True
    for _ in range(2):
        for i, f in enumerate(facts):
            if not found[i]:
                votes = Counter(talk[s] for s in f["singers"] if s in talk).most_common(2)
                if votes and (len(votes) == 1 or votes[0][1] > votes[1][1]):
                    out[i], found[i] = CODES.index(votes[0][0]), True
        # Singers who are not on the list: the language of most of their songs so far.
        count: dict[str, Counter] = defaultdict(Counter)
        for i, f in enumerate(facts):
            if found[i]:
                for s in f["singers"]:
                    count[s][CODES[out[i]]] += f["listeners"]
        for s, c in count.items():
            code, n = c.most_common(1)[0]
            if s not in singer_language and n >= 0.8 * sum(c.values()):
                talk[s] = code
    film: dict[str, Counter] = defaultdict(Counter)
    for i, f in enumerate(facts):
        if found[i] and f["film"]:
            film[f["film"]][out[i]] += 1
    for i, f in enumerate(facts):
        if not found[i] and film.get(f["film"]):
            out[i], found[i] = film[f["film"]].most_common(1)[0][0], True
    for _ in range(3):
        table = sparse.csr_array((np.ones(found.sum()), (np.flatnonzero(found), out[found])), shape=(len(facts), len(CODES)))
        votes = (near @ table).toarray()
        new = ~found & (votes.sum(axis=1) > 0)
        out[new] = votes[new].argmax(axis=1)
        found |= new
    return out
