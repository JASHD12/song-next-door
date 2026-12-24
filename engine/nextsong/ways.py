"""The ways that ruler.py compares: the website as it is, and the same website with learned clues.

Everything is learned inside a turn, only from that turn's learners and only from their plays before the test months.
"""

from __future__ import annotations

import copy
from dataclasses import dataclass, field, replace

import numpy as np
from scipy import sparse

from . import choose
from . import language as lang
from .engine import Clues, Engine
from .judge import Judging, Signals, judged, world_of
from .judge import learn as judge_learn
from .judge import lessons as judge_lessons
from .learned import ENGINE, FACTS, Learn, Weights, World, guesses, in_place, learn, lessons, open_facts, open_language
from .rank import FILM, GUESS, KEEP, SINGER, UNIT, Shop, Song
from .rivals import cut
from .ruler import Next, Room, Way
from .score import Plays, listeners_per_song, pairs
from .sessions import Slist, Vstan, slist_matrix, vstan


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

    def engine(room: Room) -> Engine:
        s = school(room, rows, how or Learn())
        kept = room.__dict__.setdefault("guesses", {})
        if (how, names) not in kept:
            kept[how, names] = in_place(guesses(s.world(), s.model(names), room.site.at), room.site.at)
        return copy.copy(room.site.engine).learn(kept[how, names])

    def shop(room: Room) -> Shop:
        site = copy.copy(room.site)
        site.engine = engine(room)
        return site.shop(clues or Clues())

    return Way(name, shop=shop, new=lent_list(rows, how or Learn(), names), engine=engine)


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


def of_site(plays: Plays, at: np.ndarray) -> Plays:
    """The plays with the site's rows as song numbers. All other songs come after them."""
    new = np.full(plays.songs, -1)
    new[at] = np.arange(len(at))
    rest = np.flatnonzero(new < 0)
    new[rest] = np.arange(len(at), plays.songs)
    return replace(plays, song=new[plays.song].astype(plays.song.dtype))


def second(plays: Plays, at: np.ndarray, model: Slist | Vstan) -> sparse.csr_array:
    """What SLIST or V-STAN says after each single song of the site, row by row."""
    plays, n = of_site(plays, at), len(at)
    if isinstance(model, Slist):
        matrix = slist_matrix(plays, model, n)
        np.fill_diagonal(matrix, 0)
        return cut(matrix, 300)
    said = cut(vstan(plays, [[a] for a in range(n)], model, keep=1000)[:, :n], 300)
    top = np.asarray(said.sum(axis=1)).ravel()  # votes are no chances, so each row is made to add up to 1
    return sparse.csr_array(sparse.diags_array(np.divide(1.0, top, out=np.zeros_like(top), where=top > 0)) @ said)


def spread_out(said: sparse.csr_array, at: np.ndarray, songs: int) -> sparse.csr_array:
    """Rows of the site -> the engine's song numbers."""
    said = sparse.coo_array(said)
    return sparse.csr_array((said.data, (at[said.coords[0]], at[said.coords[1]])), shape=(songs, songs))


def judge_way(name: str, rows: list[dict], how: Judging, others: dict[str, Slist | Vstan], use: tuple[str, ...] | None = None, calm: float = 0.1, share: float = 1.0) -> Way:
    """The learned blend of all signals takes the engine's place for this share."""

    def shop(room: Room) -> Shop:
        lesson, at = room.lesson, room.site.at
        months = room.split.until

        def signals(facts: list[dict], language: np.ndarray, plays: Plays) -> Signals:
            reach, recent = listeners_per_song(plays), listeners_per_song(plays, since=months - 12)
            engine = Engine(plays, facts, pairs(plays, lesson.settings)[0], reach, recent, language, len(lang.CODES))
            ask = sparse.csr_array((np.ones(len(at), np.float32), (np.arange(len(at)), at)), shape=(len(at), plays.songs))
            chance = sparse.csr_array(sparse.vstack([cut(engine.score(ask[i : i + 1000], Clues(calm=0.0))[:, at].tocsr(), 300) for i in range(0, len(at), 1000)]))
            return Signals(world_of(facts, plays, at, language, months), plays, chance, {n: second(plays, at, m) for n, m in others.items()}, how)

        kept = room.__dict__.setdefault("judging", {})
        key = (how, tuple(others.items()))
        if key not in kept:
            facts = open_facts(room.facts, rows)
            talk = open_language(facts, lesson.near, choose.known())
            some = judge_lessons(lesson.plays, lambda p: signals(facts, talk, p), how)
            kept[key] = (some, signals(room.facts, lesson.language, lesson.plays))
        (names, some), all_ = kept[key]
        model = judge_learn(names, some, how, use)
        room.__dict__.setdefault("judges", {})[name] = model
        site = copy.copy(room.site)
        site.engine = copy.copy(room.site.engine).ask_second(spread_out(judged(all_, model), at, lesson.plays.songs), share)
        return site.shop(Clues(calm=calm))

    return Way(name, shop=shop)


def blended(name: str, model: Slist | Vstan, share: float, first: Way | None = None) -> Way:
    """The engine of the way `first` (the website's own, if there is none) with a second model beside it. share = 1: only the second."""

    def shop(room: Room) -> Shop:
        kept = room.__dict__.setdefault("seconds", {})
        if model not in kept:
            kept[model] = second(room.lesson.plays, room.site.at, model)
        site = copy.copy(room.site)
        site.engine = copy.copy(first.engine(room) if first and first.engine else room.site.engine).ask_second(
            spread_out(kept[model], room.site.at, room.lesson.plays.songs), share
        )
        return site.shop(Clues())

    return Way(name, shop=shop, new=first.new) if first else Way(name, shop=shop)


def reason(shop: Shop, a: Song, row: int) -> int:
    b = shop.songs[row]
    return FILM if a.film >= 0 and a.film == b.film else SINGER if set(a.singers) & set(b.singers) else GUESS


def only(*left_out: str) -> tuple[str, ...]:
    """The engine's facts without some of them."""
    if wrong := set(left_out) - set(FACTS):
        raise ValueError(f"no such facts: {wrong}")
    return tuple(n for n in ENGINE if n not in left_out)
