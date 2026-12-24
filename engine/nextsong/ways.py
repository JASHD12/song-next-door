"""The ways that ruler.py compares: the website as it is, and the same website with learned clues.

Everything is learned inside a turn, only from that turn's learners and only from their plays before the test months.
"""

from __future__ import annotations

import copy
from dataclasses import dataclass, field

import numpy as np

from . import choose
from .engine import Clues
from .learned import ENGINE, FACTS, Learn, Weights, World, guesses, in_place, learn, lessons, open_facts, open_language
from .rank import FILM, GUESS, KEEP, SINGER, UNIT, Shop, Song
from .ruler import Next, Room, Way


@dataclass
class School:
    """What one turn learns once and several ways use."""

    room: Room
    rows: list[dict]  # open facts, one per song
    how: Learn
    some: dict[bool, tuple] = field(default_factory=dict)
    worlds: dict[bool, World] = field(default_factory=dict)
    models: dict[tuple, Weights] = field(default_factory=dict)

    def model(self, names: tuple[str, ...], strict: bool = False) -> Weights:
        """strict: helpers that were played together with a song do not lend to it, as if it were really new."""
        lesson, at = self.room.lesson, self.room.site.at
        if (names, strict) not in self.models:
            if strict not in self.some:
                facts = open_facts(self.room.facts, self.rows)
                talk = open_language(facts, lesson.near, choose.known())
                self.some[strict] = lessons(facts, lesson.plays, at, talk, self.room.split.until, self.how, strict)
            self.models[names, strict] = learn(self.some[strict], names, self.how.ridge)
        return self.models[names, strict]

    def world(self) -> World:
        """All plays of the learners, and the facts that the page shows. The weights are used here, not learned."""
        if True not in self.worlds:
            lesson = self.room.lesson
            self.worlds[True] = World(self.room.facts, lesson.plays, self.room.site.at, lesson.language, self.room.split.until, self.how)
        return self.worlds[True]


def school(room: Room, rows: list[dict], how: Learn) -> School:
    kept = room.__dict__.setdefault("schools", {})
    return kept.setdefault(how, School(room, rows, how))


def engine_way(name: str, rows: list[dict], how: Learn | None = None, clues: Clues | None = None, names: tuple[str, ...] = ENGINE) -> Way:
    """The learned guess fills up thin songs inside the engine."""

    def shop(room: Room) -> Shop:
        s = school(room, rows, how or Learn())
        site = copy.copy(room.site)
        site.engine = copy.copy(room.site.engine).learn(in_place(guesses(s.world(), s.model(names), room.site.at), room.site.at))
        return site.shop(clues or Clues())

    return Way(name, shop=shop, new=lent_list(rows, how or Learn(), names))


def lent_list(rows: list[dict], how: Learn, names: tuple[str, ...]):
    """The lists of songs without plays: their facts, and the lists of similar songs that were never played with them."""

    def new(room: Room, shop: Shop, songs: list[Song]) -> list[Next]:
        s = school(room, rows, how)
        ask = np.array([-1 - x.id if x.id < 0 else int(room.site.at[shop.row_of[x.id]]) for x in songs])
        guess = guesses(s.world(), s.model(names, True), ask, strict=True)
        out = []
        for k, song in enumerate(songs):
            a, b = guess.indptr[k], guess.indptr[k + 1]
            to = room.row[guess.indices[a:b]]
            points = np.floor(guess.data[a:b].astype(np.float64) * UNIT + 0.5).astype(np.int64)
            best = np.lexsort((to, -points))[:KEEP]
            out.append([(int(r), int(p), reason(shop, song, int(r))) for r, p in zip(to[best], points[best], strict=True) if p > 0])
        return out

    return new


def reason(shop: Shop, a: Song, row: int) -> int:
    b = shop.songs[row]
    return FILM if a.film >= 0 and a.film == b.film else SINGER if set(a.singers) & set(b.singers) else GUESS


def only(*left_out: str) -> tuple[str, ...]:
    """The engine's facts without some of them."""
    if wrong := set(left_out) - set(FACTS):
        raise ValueError(f"no such facts: {wrong}")
    return tuple(n for n in ENGINE if n not in left_out)
