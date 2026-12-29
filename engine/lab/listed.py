"""Which plays does a list of songs know? One rule for the lab and for the report on GitHub (drift_report.py).

listed   a song of the list has the same title, without words like "remix", and shares a singer
unknown  the list knows one of the singers, but not the song: a new song, or one that was too little known
other    the list knows none of the singers. This says nothing about the list, so it is not counted
"""

from __future__ import annotations

from collections import Counter
from collections.abc import Iterable

import numpy as np

LEAST = 10  # a listener needs this many counted plays, or their share says nothing
KNOWN = 5  # songs on the list that make a singer known
OTHER, UNKNOWN, LISTED = range(3)


class List:
    def __init__(self, songs: Iterable[tuple[str, Iterable[str], int]], known: int = KNOWN) -> None:
        """songs: (title without version words, singers, number of the language)"""
        self.songs: dict[tuple[str, str], int] = {}
        for title, names, language in songs:
            for name in names:
                self.songs.setdefault((title, name), language)
        count = Counter(name for _, name in self.songs)
        self.singers = {name for name, n in count.items() if n >= known}

    def ask(self, title: str, names: Iterable[str]) -> tuple[int, int]:
        """(what it is, number of the language or -1)"""
        some = [n for n in names if n in self.singers]
        language = next((self.songs[title, n] for n in some if (title, n) in self.songs), None)
        if language is not None:
            return LISTED, language
        return (UNKNOWN if some else OTHER), -1


def per_listener(listener: np.ndarray, what: np.ndarray, language: np.ndarray, languages: int, least: int = LEAST) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """For each listener with enough counted plays: (who, share of unknown songs, their languages as shares)."""
    counted = what != OTHER
    who, back = np.unique(listener[counted], return_inverse=True)
    plays = np.bincount(back, minlength=len(who))
    unknown = np.bincount(back, weights=what[counted] == UNKNOWN, minlength=len(who)) / np.maximum(plays, 1)
    talk = np.zeros((len(who), languages))
    here = what[counted] == LISTED
    np.add.at(talk, (back[here], language[counted][here]), 1.0)
    talk /= np.maximum(talk.sum(axis=1, keepdims=True), 1)
    enough = plays >= least
    return who[enough], unknown[enough], talk[enough]


def mix(talk: np.ndarray) -> np.ndarray:
    """The average listener's languages, adding up to 1."""
    total = talk.sum(axis=0)
    return total / max(float(total.sum()), 1e-12)


def distance(a: np.ndarray, b: np.ndarray) -> float:
    """The share of plays that would have to change their language to turn one mix into the other."""
    return float(np.abs(a - b).sum() / 2)
