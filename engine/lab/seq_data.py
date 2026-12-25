"""Data for the sequence model (seq_model.py) and its test (seq_exam.py): one folder for each turn of the test.

A turn holds what the learners played before the months of the test, only with the songs of the page, and the moments of
the strangers. The page is today's: 12,000 Indian and 2,000 international songs, chosen from the learners alone
(world_pages.Turn). So the model, the engine and the simple rivals learn from the same people and choose from the same songs.

    tune     the five turns of the lab, May to July 2026
    check    the same people, August to December. Only with a permit
    practice settings are chosen here, and nowhere else: a fifth of the learners of turn 1 play the strangers, from
             February to April. Neither the strangers of turn 1 nor the tuning months are looked at for that

Training may take hours, so everything is kept in LAB_SEQ (default: seq/ beside the runs), under a name made from the data
and all settings. A run that was stopped goes on from there. The folder can be deleted: everything in it can be made again.
"""

from __future__ import annotations

import json
import os
import pickle
from collections.abc import Callable
from dataclasses import dataclass
from itertools import pairwise
from multiprocessing import get_context
from pathlib import Path

import numpy as np

from nextsong import choose, evaluate
from nextsong.engine import Clues
from nextsong.films import film_groups
from nextsong.rank import WORLD, Shop
from nextsong.score import Plays, Settings
from nextsong.site import Site

from . import data, limits, track, world_pages
from .looks import settings_name

HELD = 5  # one learner in so many plays a stranger in the practice
PRACTICE = 3  # months before May for it


@dataclass(frozen=True)
class Sequences:
    """Visits one after the other, as rows of the page. Visit i holds song[start[i]:start[i + 1]]."""

    song: np.ndarray
    start: np.ndarray
    listener: np.ndarray  # one per visit
    month: np.ndarray


@dataclass(frozen=True)
class Moments:
    visits: Sequences
    target: np.ndarray  # the song that was really played next
    listener: np.ndarray
    same_film: np.ndarray
    foreign: np.ndarray  # is the newest song of the visit an international one


@dataclass(frozen=True)
class Made:
    """One turn, as it lies on the disk."""

    shop: Shop  # today's page with its lists
    train: Sequences
    moments: Moments
    at: np.ndarray  # row of the page -> song of the listening data
    singers: list[tuple[int, ...]]  # by row
    film: np.ndarray  # by row, -1 = none
    recent: np.ndarray  # by row, learners of the last twelve months
    folder: Path

    @property
    def indian(self) -> int:
        """Rows from here on are international songs."""
        return next((r for r, s in enumerate(self.shop.songs) if s.language == WORLD), len(self.shop.songs))


def home() -> Path:
    return Path(os.environ.get("LAB_SEQ") or track.folder() / "seq")


def once(name: str, work: Callable[[], object]) -> object:
    """The result of a long piece of work, kept in LAB_SEQ. name: made from everything that decides the result."""
    file = home() / f"{name}.pkl"
    if not file.exists():
        found = pickle.dumps(work(), protocol=5)
        file.parent.mkdir(parents=True, exist_ok=True)
        file.with_suffix(".tmp").write_bytes(found)
        file.with_suffix(".tmp").rename(file)
    return pickle.loads(file.read_bytes())  # made by our own process


def practice_split(split: evaluate.Split, share: float = 1.0) -> evaluate.Split:
    held = split.learners & (np.random.default_rng(23).integers(0, HELD, len(split.learners)) == 0)
    taught = split.learners & ~held
    if share < 1:  # smaller parts lie inside larger ones
        taught &= np.random.default_rng(5).random(len(taught)) < share
    return evaluate.Split(taught, held, evaluate.TUNE - PRACTICE, evaluate.TUNE)


def split_of(heard: data.Listening, turn: str) -> evaluate.Split:
    """turn: "1" to "5", or "practice", or "practice-30" with 30 percent of its learners."""
    if turn.startswith("practice"):
        share = turn.partition("-")[2]
        return practice_split(evaluate.tuning_splits(heard.listeners)[0], int(share or 100) / 100)
    return heard.splits()[int(turn) - 1]


def sequences(plays: Plays, row: np.ndarray, least: int = 2) -> Sequences:
    """The visits with only the songs that have a row. The same song twice in a row is one play."""
    to = row[plays.song]
    keep = to >= 0
    song, visit, listener, month = to[keep].astype(np.int32), plays.visit[keep], plays.listener[keep], plays.month[keep]
    once = ~np.r_[False, (song[1:] == song[:-1]) & (visit[1:] == visit[:-1])]
    song, visit, listener, month = song[once], visit[once], listener[once], month[once]
    first = np.flatnonzero(np.r_[True, visit[1:] != visit[:-1]])
    size = np.diff(np.r_[first, len(song)])
    long = size >= least
    keep = np.repeat(long, size)
    return Sequences(song[keep], np.r_[0, np.cumsum(size[long])], listener[first][long].astype(np.int32), month[first][long].astype(np.int32))


def packed(visits: list[list[int]], listener: np.ndarray) -> Sequences:
    size = np.array([len(v) for v in visits], int)
    return Sequences(np.array([s for v in visits for s in v], np.int32), np.r_[0, np.cumsum(size)], listener.astype(np.int32), np.zeros(len(size), np.int32))


def unpacked(s: Sequences) -> list[list[int]]:
    song = s.song.tolist()
    return [song[a:b] for a, b in pairwise(s.start.tolist())]


def _page(ours: Plays, facts: list[dict], split: evaluate.Split, songs: int, least: int) -> Shop:
    if least == 10:
        return world_pages.page_before(ours, facts, split, songs)
    lesson = evaluate.Lesson(ours, facts, choose.known(), split, Settings())
    return Site(lesson.engine(), facts, lesson.language, lesson.count, songs, least=least).shop(Clues())


def _step(what: str, name: str, turn: str, body: str, settings: dict, permit, folder: str) -> None:
    """Two processes, one after the other, because each needs up to 3 GB."""
    limits.guard()
    heard = data.load(name, permit)
    world_pages.number(heard.facts, body)
    split = split_of(heard, turn)
    songs, foreign, least = settings["songs"], settings["foreign"], settings.get("least", 10)
    where = Path(folder)
    if what == "page":
        ours, facts = world_pages.indian(heard.plays, heard.facts)
        del heard
        (where / "page.pkl").write_bytes(pickle.dumps(_page(ours, facts, split, songs, least), protocol=5))
        return
    before = pickle.loads((where / "page.pkl").read_bytes())  # made by our own process a minute ago
    t = world_pages.Turn(heard.plays, heard.facts, split, before, songs, foreign)
    shop = t.now
    at = np.full(len(shop.songs), -1)
    at[t.row[t.row >= 0]] = np.flatnonzero(t.row >= 0)
    learned = heard.plays.where(split.learners[heard.plays.listener] & (heard.plays.month < split.until))
    train = sequences(learned, t.row)
    who = np.unique(learned.listener[learned.month >= split.until - 12] * len(heard.facts) + learned.song[learned.month >= split.until - 12])
    recent = np.bincount(who % len(heard.facts), minlength=len(heard.facts))[at]
    film = film_groups(heard.facts)[at]
    parts = [t.moments(side) for side in (False, True)]
    visits = [v for p in parts for v in p[3]]
    listener = np.concatenate([p[0].listener for p in parts])
    m = Moments(
        packed(visits, listener),
        np.concatenate([p[1] for p in parts]).astype(np.int32),
        listener,
        np.concatenate([p[0].same_film for p in parts]),
        np.repeat([False, True], [len(p[1]) for p in parts]),
    )
    singers = [s.singers for s in shop.songs]
    small = Shop(shop.songs, shop.next)
    (where / "turn.tmp").write_bytes(pickle.dumps((small, train, m, at, singers, film, recent), protocol=5))
    (where / "turn.tmp").rename(where / "turn.pkl")
    (where / "page.pkl").unlink()


def make(name: str, turn: str, body: str, settings: dict, permit=None, log=print) -> Made:
    """settings: songs, foreign, least. body: the song list of the site, for the numbers (experiments/world.py)."""
    months = "practice" if turn.startswith("practice") else "check" if permit else "tune"
    version = data.check(name)
    key = settings_name({"data": version, "site": data.checksum(Path(body)), **settings})
    where = home() / f"{months}-{turn}-{key}"
    if not (where / "turn.pkl").exists():
        where.mkdir(parents=True, exist_ok=True)
        (where / "about.json").write_text(json.dumps({"data": version, **settings}))
        for what in ("page", "turn"):
            with get_context("spawn").Pool(1) as team:
                team.apply(_step, (what, name, turn, body, settings, permit, str(where)))
        log(f"{months} {turn}: made")
    return Made(*pickle.loads((where / "turn.pkl").read_bytes()), where)
