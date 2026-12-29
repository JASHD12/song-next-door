"""The two pages of world_gate.Turn, made one after the other so that a run needs less than 3 GB.

world_gate.Turn holds the Indian plays, all plays and both tables of pairs at the same time. Here the page of
the Indian songs is made in a process of its own, which gives all its memory back. The steps and their order are those of
world_gate.Turn; tests/test_world_pages.py proves that both give the same picks.
"""

from __future__ import annotations

import json
import pickle
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from dataclasses import replace
from multiprocessing import get_context
from pathlib import Path

import numpy as np

from nextsong import choose, evaluate, world_gate
from nextsong.engine import Clues
from nextsong.rank import WORLD, Shop, picks
from nextsong.score import Plays, Settings
from nextsong.site import Site
from nextsong.world import rows as world_rows

from . import data, limits

SONGS, FOREIGN = 12_000, 2_000


def indian(plays: Plays, facts: list[dict]) -> tuple[Plays, list[dict]]:
    """The plays of Indian songs alone.

    The engine's own copy of them was made from the raw files and is gone. This one comes from the joined data, with one
    difference: a visit does not end where only foreign songs were played for more than 30 minutes.
    """
    ours = [i for i, f in enumerate(facts) if not f.get("foreign")]
    at = np.full(len(facts), -1)
    at[ours] = np.arange(len(ours))
    some = plays.where(at[plays.song] >= 0)
    song = at[some.song]
    twice = np.r_[False, (song[1:] == song[:-1]) & (some.visit[1:] == some.visit[:-1])]
    return Plays(some.listener, some.visit, song, some.month, some.film, len(ours)).where(~twice), [facts[i] for i in ours]


def page_before(ours: Plays, facts: list[dict], split: evaluate.Split, songs: int) -> Shop:
    """The page without foreign songs."""
    lesson = evaluate.Lesson(ours, facts, choose.known(), split, Settings())
    return Site(lesson.engine(), facts, lesson.language, lesson.count, songs).shop(Clues())


def _all_before(name: str, body: str, songs: int) -> list[bytes]:
    limits.guard()
    heard = data.load(name)
    number(heard.facts, body)
    ours, facts = indian(heard.plays, heard.facts)
    splits = heard.splits()
    del heard
    out = []
    for split in splits:
        limits.free()
        out.append(pickle.dumps(page_before(ours, facts, split, songs), protocol=5))
    return out


def all_before(name: str, body: str, songs: int = SONGS) -> list[bytes]:
    """page_before for every turn, in a process of its own. Packed, because five pages at once take 400 MB."""
    with ProcessPoolExecutor(1, mp_context=get_context("spawn")) as team:  # a Pool would wait for ever if limits.guard stops its process
        return team.submit(_all_before, name, body, songs).result()


def number(facts: list[dict], body: str) -> int:
    """The site's song numbers, so that both pages know the same song by the same number."""
    return world_gate.number(facts, json.loads(Path(body).read_text(encoding="utf8")))


class Turn(world_gate.Turn):
    """world_gate.Turn with the first page already made."""

    def __init__(self, plays: Plays, facts: list[dict], split: evaluate.Split, before: Shop, songs: int = SONGS, foreign: int = FOREIGN) -> None:
        self.split, self.before, clues = split, before, Clues()
        world_gate.any_number(facts)
        talk = {s.id: s.language for s in before.songs}
        sure = {i: WORLD if f.get("foreign") else talk.get(f.get("apple", 0), "") for i, f in enumerate(facts)}
        both = evaluate.Lesson(plays, facts, {}, split, Settings(), sure, of=np.array([bool(f.get("foreign")) for f in facts]))
        engine = both.engine()
        both.weight = engine.weight  # the same numbers twice
        limits.free()
        chosen = sorted(world_rows(facts, 5), key=lambda i: (-engine.reach[i], i))[:foreign]
        chosen.sort(key=lambda i: (-engine.pop[i], i))
        made = Site(engine, facts, both.language, both.count, songs, world=chosen)
        self.now = world_gate._join(before, made, made.next_lists(clues), before)
        self.row = np.full(len(facts), -1)
        for k, i in enumerate(made.at.tolist()):
            self.row[i] = self.now.row_of.get(made.rows[k].id, -1)
        self.n, self.data, self.reach = len(before.songs), world_gate.Data(plays, facts, plays, facts), both.reach
        recent = {int(self.row[i]): float(both.recent[i]) for i in chosen}
        self.popular = sorted(recent, key=lambda r: (-recent[r], r))
        self.by_artist = defaultdict(list)
        for r in self.popular:
            for k in self.now.songs[r].singers[:1]:
                self.by_artist[k].append(r)
        self.also(engine, made)

    def also(self, engine, made: Site) -> None:
        """For an experiment that needs more than the shipped lists. The engine is large and gone after this."""

    def without_rule(self, visits: list[list[int]]) -> list[list[int]]:
        """The picks as they were before the rule that Indian songs of the visit do not count after a foreign one."""
        plain = Shop([replace(s, language="") for s in self.now.songs], self.now.next, bases=self.now.bases)
        return [[p.row for p in picks(plain, v)] for v in visits]
