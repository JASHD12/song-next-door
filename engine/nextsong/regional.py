"""More songs for languages that have few on the site, such as Kannada, Marathi or Haryanvi.

Our listeners play more of their songs than the 12,000 best known ones show. So a language with fewer than FULL songs on
the site also gets its songs with only LEAST listeners. Some of them had no Apple number, because their singers are not
among those whose songs were looked up. So we look up these singers too. (Searching song by song does not work: after about
three searches a minute Apple refuses.)
"""

from __future__ import annotations

from collections import Counter
from collections.abc import Iterable

import numpy as np

from . import language as lang
from .apple import numbers_from_credits

FULL = 300  # a language with fewer songs than this on the site is thin
LEAST = 5  # listeners that a song of a thin language needs
NOT_THESE = ("en", "cl", "", "wo")  # English, classical and foreign music are no regional languages, "" is not known


def without_number(facts: list[dict], language: np.ndarray, full: int = FULL, least: int = LEAST) -> list[int]:
    """Songs of thin languages that need an Apple number, best known first."""
    code = np.array(lang.CODES)[language]
    heard = np.array([f["listeners"] >= least for f in facts])
    number = np.array(["apple" in f for f in facts])
    thin = [c for c in lang.CODES if c not in NOT_THESE and (heard & number & (code == c)).sum() < full]
    return np.flatnonzero(heard & ~number & np.isin(code, thin)).tolist()


def more_songs(known: list[int], there: set[int], language: np.ndarray, full: int = FULL) -> list[int]:
    """Songs that lift each regional language to `full` songs, as far as there are any. known: best known first."""
    count = Counter(lang.CODES[language[i]] for i in there)
    out = []
    for i in known:
        code = lang.CODES[language[i]]
        if i not in there and code not in NOT_THESE and count[code] < full:
            count[code] += 1
            out.append(i)
    return out


def their_singers(facts: list[dict], songs: Iterable[int], tracks: Iterable[dict], same: dict[str, str], known: dict[str, list[int]]) -> list[int]:
    """Apple numbers of the singers of these songs, those with the most songs first.

    known: singer -> numbers from MusicBrainz. For the others: Apple gives a track the number of its first singer.
    """
    count = Counter(n for i in songs for n in facts[i]["singers"][:3])
    credit = numbers_from_credits(tracks, set(count), same)
    found = [n for who, _ in count.most_common() for n in [*known.get(who, [])[:2], *([credit[who]] if who in credit else [])]]
    return list(dict.fromkeys(found))
