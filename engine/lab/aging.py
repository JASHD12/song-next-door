"""Engines made in different months take the same moments: how much worse does an old one get?

Every engine learns from the learners' plays before its month and chooses its own songs from them. The strangers' moments of a
month are the same for all engines. A moment counts as wrong when the start song or the next song is not on the engine's list:
that is a part of getting old.
"""

from __future__ import annotations

import pickle
from collections.abc import Callable
from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context
from pathlib import Path

import numpy as np

from nextsong import choose, evaluate
from nextsong.engine import Clues
from nextsong.language import CODES
from nextsong.rank import Shop, base_title, picks
from nextsong.score import Plays, Settings
from nextsong.site import Site
from nextsong.trial import Guesses, make_guesses

from . import data, limits, listed, world_pages
from .moments import any_number, at_the_time

MOST = 10  # moments of one listener in one month


def moments_of(plays: Plays, month: int, start: np.ndarray | None = None) -> Guesses:
    """start: only moments after such a song."""
    fits = None if start is None else np.r_[False, start[plays.song[:-1]]]
    return make_guesses(plays, month, month + 1, MOST, least=1, fits=fits)


def answers(shop: Shop, row: np.ndarray, g: Guesses) -> tuple[np.ndarray, np.ndarray]:
    """For each moment: (is the next song among the five, are both songs on the list)."""
    hit, both = np.zeros(len(g.answer), bool), np.zeros(len(g.answer), bool)
    target = row[g.answer]
    for i, visit in enumerate(g.visits):
        if target[i] >= 0 and row[visit[-1]] >= 0:
            both[i] = True
            hit[i] = any(p.row == target[i] for p in picks(shop, [int(row[x]) for x in visit if row[x] >= 0]))
    return hit, both


def table(where: tuple[int, int, int], listener: np.ndarray, **columns: np.ndarray) -> np.ndarray:
    """One row for each listener: turn, month of the engine, month of the moments, listener, moments, and the sum of each column."""
    who, back = np.unique(listener, return_inverse=True)
    sums = [np.bincount(back, weights=x, minlength=len(who)) for x in columns.values()]
    return np.column_stack([np.tile(where, (len(who), 1)), who, np.bincount(back, minlength=len(who)), *sums])


class Made:
    """The page as it would have been made before a month."""

    def __init__(self, plays: Plays, facts: list[dict], split: evaluate.Split, songs: int, names: list[tuple[str, list[str]]]) -> None:
        now = at_the_time(facts, plays, split)
        lesson = evaluate.Lesson(plays, now, choose.known(), split, Settings())
        site = Site(lesson.engine(), now, lesson.language, lesson.count, songs)
        self.shop, self.row = site.shop(Clues()), np.full(len(facts), -1)
        self.row[site.at] = np.arange(len(site.at))
        some = listed.List((*names[i], int(lesson.language[i])) for i in site.at.tolist())
        found = [some.ask(*n) for n in names]
        self.what, self.language = (np.array(x) for x in zip(*found, strict=True))
        self.plays = len(lesson.plays.song)

    def drift(self, plays: Plays, month: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        now = plays.month == month
        return listed.per_listener(plays.listener[now], self.what[plays.song[now]], self.language[plays.song[now]], len(CODES))


def fewer(plays: Plays, split: evaluate.Split, wanted: int, seed: int) -> evaluate.Split:
    """The same months, but only as many of the learners, by lot, as bring this number of plays."""
    count = np.bincount(plays.listener[split.learners[plays.listener] & (plays.month < split.until)], minlength=len(split.learners))
    order = np.random.default_rng(seed).permutation(np.flatnonzero(split.learners))
    some = order[: int(np.searchsorted(np.cumsum(count[order]), wanted)) + 1]
    return evaluate.Split(np.isin(np.arange(len(split.learners)), some), split.strangers, split.until, split.end)


def _indian(name: str, first: int, end: int, oldest: int, songs: int, small: tuple[int, ...], keep: tuple[int, ...], folder: Path) -> tuple:
    """(rows, rows of the small engines, drift). Engines from the newest month to the oldest one. The pages of the months `keep` go into the folder."""
    limits.guard()
    heard = data.load(name)
    any_number(heard.facts)
    ours, facts = world_pages.indian(heard.plays, heard.facts)
    listeners = heard.listeners
    del heard
    names = [(base_title(f["title"]), f["singers"]) for f in facts]
    rows, little, drift = [], [], []
    for k in range(5):
        someone = ours.where(evaluate.tuning_splits(listeners)[k].strangers[ours.listener])
        asked = {m: moments_of(someone, m) for m in range(first, end)}
        fresh: dict[int, np.ndarray] = {}
        size: dict[int, int] = {}
        for made in range(end - 1, first - 1, -1):
            limits.free()
            split = evaluate.tuning_splits(listeners, start=made, end=end)[k]
            page = Made(ours, facts, split, songs, names)
            size[made] = page.plays
            if made in keep:
                (folder / f"{k}-{made}").write_bytes(pickle.dumps(page.shop, protocol=5))
            for month in range(made, min(made + oldest + 1, end)):
                hit, both = answers(page.shop, page.row, asked[month])
                fresh.setdefault(month, hit)
                rows.append(table((k, made, month), asked[month].listener, hit=hit, both=both, fresh=fresh[month], fresh_there=fresh[month] & both))
            for month in range(made, min(made + oldest + 1, end)):
                drift.append((k, made, month, *page.drift(someone, month)))
        for month in range(end - 3, end):
            split = evaluate.tuning_splits(listeners, start=month, end=end)[k]
            for age in small:
                page = Made(ours, facts, fewer(ours, split, size[month - age], 5), songs, names)
                hit, both = answers(page.shop, page.row, asked[month])
                little.append(table((k, month - age, month), asked[month].listener, hit=hit, both=both, fresh=fresh[month], fresh_there=fresh[month] & both))
    return np.concatenate(rows), np.concatenate(little), drift


def _foreign(name: str, month: int, made_in: tuple[int, ...], songs: int, foreign: int, folder: Path) -> np.ndarray:
    """Moments of one month after a foreign song. Engines that learned later than April 2026 need more than 3 GB."""
    limits.guard()
    heard = data.load(name)
    any_number(heard.facts)
    side = np.array([bool(f.get("foreign")) for f in heard.facts])
    rows = []
    for k in range(5):
        someone = heard.plays.where(evaluate.tuning_splits(heard.listeners)[k].strangers[heard.plays.listener])
        g, fresh = moments_of(someone, month, side), None
        for made in sorted(made_in, reverse=True):
            limits.free()
            split = evaluate.tuning_splits(heard.listeners, start=made, end=month + 1)[k]
            page = world_pages.Turn(heard.plays, at_the_time(heard.facts, heard.plays, split), split, pickle.loads((folder / f"{k}-{made}").read_bytes()), songs, foreign)
            hit, both = answers(page.now, page.row, g)
            fresh = hit if fresh is None else fresh  # the newest engine comes first
            rows.append(table((k, made, month), g.listener, hit=hit, both=both, fresh=fresh, fresh_there=fresh & both))
            del page
    return np.concatenate(rows)


def alone(work: Callable, *what):
    """In a process of its own, which gives all its memory back. If limits.guard stops it, this fails too (a Pool would wait for ever)."""
    with ProcessPoolExecutor(1, mp_context=get_context("spawn")) as team:
        return team.submit(work, *what).result()
