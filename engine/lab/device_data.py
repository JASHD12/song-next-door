"""The moments for the study of taste on the visitor's own device (experiments/device.py and federated.py).

A moment is a song that was played after others, as in nextsong/trial.py, with the 100 songs that today's engine would put
first. Every engine here is made without the person who is asked, as on the site.

    learning   September 2025 to April 2026, with an engine that ends in August. For each two of the five groups of
               listeners one engine learns from the other three. So the shared numbers for a turn come from learners whom the
               engine did not know, and that engine did not know the strangers of the turn either.
    test       The turns and months of evaluate.py, with today's engine.

A like is a play: the song that was really played next. The weak "no" are the other songs of the engine's list: they were
there to be played and were not. Nobody saw such a list, so most of them were never refused. That is the weakest point of
the study.

Only open facts (order_data.py). Moods and the shipped next lists are not used: both know the future.
"""

from __future__ import annotations

import hashlib
import itertools
import json
import pickle
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass, fields, replace
from multiprocessing import get_context
from pathlib import Path

import numpy as np

from nextsong import choose, evaluate
from nextsong.engine import Clues
from nextsong.lines import json_lines
from nextsong.rank import WORLD, Shop, picks, scores
from nextsong.score import Plays, Settings, listeners_per_song
from nextsong.site import Site
from nextsong.titles import roles

from . import data, limits, track, world_pages

LIST = 100  # songs of the engine that can be put in another order
BEFORE, LATE = 8, 3  # months before the test months that teach, and the last ones of them, on which the settings were chosen
SOUND = ("onset_rate", "danceability", "average_loudness")  # what passed in experiments/sound.py
SOUND_FILE = Path(__file__).resolve().parent / "device_sound.json"  # python -m lab.device_data makes it


@dataclass
class Moments:
    """One entry for each moment. Songs have the numbers of the data set; -1 fills the list."""

    listener: np.ndarray
    late: np.ndarray  # from the last months that teach
    foreign: np.ndarray  # is the start song an international one
    same_film: np.ndarray
    known: np.ndarray  # had this person played the song played next before the test months
    target: np.ndarray
    songs: np.ndarray  # the engine's list, best first
    points: np.ndarray
    today: np.ndarray  # is the song played next among today's five picks

    def where(self, keep: np.ndarray) -> Moments:
        return Moments(*(getattr(self, f.name)[keep] for f in fields(self)))


def together(parts: list[Moments]) -> Moments:
    return Moments(*(np.concatenate([getattr(p, f.name) for p in parts]) for f in fields(Moments)))


@dataclass
class Page:
    """What the rules of rank.picks need to know about each song: at most two of a film and of a main singer, no title twice."""

    film: np.ndarray
    main: np.ndarray
    base: np.ndarray


@dataclass
class Turn:
    strangers: Moments  # the test
    page: Page
    reach_before: np.ndarray  # listeners in twelve months, among the learners: up to August, for learning
    reach: np.ndarray  # and up to April, for the test


@dataclass
class Everything:
    facts: list[dict]
    fold: np.ndarray  # of each listener
    turns: list[Turn]
    pairs: dict[tuple[int, int], Moments]  # two groups -> their learning moments, by an engine that knew neither


def facts_of(name: str) -> list[dict]:
    """With years and languages, which data.load leaves out. These are open facts here."""
    facts = json_lines(data.folder(name) / "songs.jsonl")
    for i, f in enumerate(facts):
        f["foreign"], f["apple"] = f.get("sure_language") == WORLD, i  # its own number, so that a row of the page leads back to it
    return facts


def make_page(plays: Plays, facts: list[dict], split: evaluate.Split, foreign: int) -> world_pages.Turn:
    """The site as it would be without the strangers, with the years and languages of the open facts."""
    reach = listeners_per_song(plays.where(split.learners[plays.listener] & (plays.month < split.until)))
    facts = [f | {"listeners": int(n)} for f, n in zip(facts, reach, strict=True)]
    ours, our_facts = world_pages.indian(plays, facts)
    sure = {i: f["sure_language"] for i, f in enumerate(our_facts) if "sure_language" in f}
    lesson = evaluate.Lesson(ours, our_facts, choose.known(), split, Settings(), sure)
    site = Site(lesson.engine(), our_facts, lesson.language, lesson.count, len(our_facts))
    before = site.shop(Clues())
    del lesson, site, ours
    limits.free()
    return world_pages.Turn(plays, facts, split, before, len(our_facts), foreign)


def song_of(shop: Shop) -> np.ndarray:
    """Row of the page -> number in the data set. world_gate gives international songs a number of its own."""
    return np.array([s.id - 10**12 if s.id >= 10**12 else s.id for s in shop.songs])


def page_of(shop: Shop, songs: int) -> Page:
    at, names = song_of(shop), {}
    out = Page(np.full(songs, -1), np.full(songs, -1), np.full(songs, -1))
    out.film[at] = [s.film for s in shop.songs]
    out.main[at] = [s.singers[0] if s.singers else -1 for s in shop.songs]
    out.base[at] = [names.setdefault(shop.base(r), len(names)) for r in range(len(shop.songs))]
    return out


def look(turn: world_pages.Turn, plays: Plays, most: int, learning: bool) -> Moments:
    """All moments of the strangers. learning: only those whose song is in the list, because the others teach nothing."""
    shop, at, split, parts = turn.now, song_of(turn.now), turn.split, []
    earlier = plays.where(split.strangers[plays.listener] & (plays.month < split.until))
    heard = np.unique(earlier.listener * plays.songs + earlier.song)
    for foreign in (False, True):
        g, target, _, visits = turn.moments(foreign, most)
        rows, points, today = np.full((len(visits), LIST), -1, np.int32), np.zeros((len(visits), LIST), np.float32), np.zeros(len(visits), bool)
        for i, visit in enumerate(visits):
            found = scores(shop, visit, [])
            gone = {shop.base(r) for r in visit}
            best = [r for r in sorted(found, key=lambda r: (-found[r][0], r)) if shop.base(r) not in gone][:LIST]
            rows[i, : len(best)], points[i, : len(best)] = best, [found[r][0] for r in best]
            if not learning:
                today[i] = int(target[i]) in [p.row for p in picks(shop, visit)]
        inside = (rows == target[:, None]).any(axis=1) if learning else np.ones(len(visits), bool)
        songs = np.where(rows >= 0, at[rows], -1).astype(np.int16)
        known = np.isin(g.listener * plays.songs + g.answer, heard)
        some = Moments(g.listener, np.zeros(len(visits), bool), np.full(len(visits), foreign), g.same_film, known, at[target].astype(np.int16), songs, points, today)
        parts.append(some.where(inside))
    return together(parts)


def folds_of(splits: list[evaluate.Split]) -> np.ndarray:
    """The group of each listener: the turn in which they are strangers. -1: kept for the final test."""
    fold = np.full(len(splits[0].strangers), -1)
    for k, s in enumerate(splits):
        fold[s.strangers] = k
    return fold


def _some(name: str, foreign: int, most: int, test: int, which: list) -> list[bytes]:
    """In a process of its own, which gives all its memory back."""
    limits.guard()
    heard, facts, out = data.load(name), facts_of(name), []
    splits = heard.splits()
    fold = folds_of(splits)
    for one in which:
        if isinstance(one, int):  # the test of one turn
            split = splits[one]
            turn = make_page(heard.plays, facts, split, foreign)
            learners = heard.plays.where(split.learners[heard.plays.listener])
            first = split.until - BEFORE
            reach_before = listeners_per_song(learners.where(learners.month < first), since=first - 12)
            reach = listeners_per_song(learners.where(learners.month < split.until), since=split.until - 12)
            found = Turn(look(turn, heard.plays, test, False), page_of(turn.now, len(facts)), reach_before, reach)
        else:  # the learning moments of two groups, early and late ones apart
            first, end = splits[0].until - BEFORE, splits[0].until
            split = evaluate.Split((fold >= 0) & ~np.isin(fold, one), np.isin(fold, one), first, end)
            turn, parts = make_page(heard.plays, facts, split, foreign), []
            for a, b in ((first, end - LATE), (end - LATE, end)):
                turn.split = replace(split, until=a, end=b)
                found = look(turn, heard.plays, most, True)
                found.late[:] = b == end
                parts.append(found)
            found = together(parts)
        out.append(pickle.dumps(found, protocol=5))
        del turn, found
        limits.free()
    return out


def kept(name: str, settings: dict) -> Path:
    """Both experiments need the same moments, so they stay on the disk, outside git. Other code or data makes another file."""
    code = "".join(data.checksum(f) for f in (Path(__file__), Path(world_pages.__file__), *sorted(Path(evaluate.__file__).parent.glob("*.[pt][ys]*"))) if f.is_file())
    text = json.dumps([data.check(name), settings, code], sort_keys=True)
    return track.folder() / f"device-{hashlib.sha256(text.encode()).hexdigest()[:10]}.pickle"


def collect(name: str, foreign: int, most: int, test: int, log=print) -> Everything:
    """most: learning moments of one person on each side, early and late ones apart. test: test moments of one person on each side."""
    file = kept(name, {"foreign": foreign, "most": most, "test": test})
    if file.exists():
        return pickle.loads(file.read_bytes())  # written by the lines below
    two = list(itertools.combinations(range(5), 2))
    turns, pairs = [], {}
    for which in [[0, 1, 2], [3, 4], *(two[i : i + 3] for i in range(0, len(two), 3))]:
        with ProcessPoolExecutor(1, mp_context=get_context("spawn")) as team:
            found = [pickle.loads(b) for b in team.submit(_some, name, foreign, most, test, which).result()]
        for one, x in zip(which, found, strict=True):
            if isinstance(one, int):
                turns.append(x)
            else:
                pairs[one] = x
        log(f"the moments of {which} are there")
    heard = data.load(name)
    out = Everything(facts_of(name), folds_of(heard.splits()), turns, pairs)
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_bytes(pickle.dumps(out, protocol=5))
    return out


# --- the numbers of each song ----------------------------------------------------------------

EDGES = (1970, 1980, 1990, 2000, 2005, 2010, 2015, 2020, 2023)
PLACES = (100, 300, 1000, 3000, 6000, 10**9)  # how well known: place among the songs of the same side
SINGERS, MORE_SINGERS = 96, 32  # the best known ones have a number of their own, the others share one by their name
COMPOSERS, MORE_COMPOSERS = 24, 8


def _bucket(name: str, best: dict[str, int], more: int) -> int:
    return best[name] if name in best else len(best) + int.from_bytes(hashlib.sha256(name.encode()).digest()[:4]) % more


@dataclass
class Traits:
    """yes[song] holds the numbers of the columns that are 1 for the song; `none` stands for "no such column"."""

    yes: np.ndarray
    names: list[str]
    group: np.ndarray  # to which group a column belongs, a place in GROUPS

    @property
    def none(self) -> int:
        return len(self.names)


GROUPS = ("language", "years", "known", "sound", "singer", "composer")


def fixed(facts: list[dict], sound: dict[int, dict[str, float]]) -> dict[str, tuple[list[int], list[str]]]:
    """Columns that never change: language, years, sound. Sound is low, middle or high among the songs of the same side."""
    talk = sorted({f.get("sure_language", "") for f in facts})
    out = {"language": ([talk.index(f.get("sure_language", "")) for f in facts], [f"language {t or 'not known'}" for t in talk])}
    years = [0 if not f.get("year") else 1 + int(np.searchsorted(EDGES, f["year"], side="right")) for f in facts]
    out["years"] = (years, ["year not known", *(f"years {k}" for k in range(len(EDGES) + 1))])
    abroad = np.array([f["foreign"] for f in facts])
    for name in SOUND:
        value = np.array([sound.get(i, {}).get(name, np.nan) for i in range(len(facts))])
        third = np.full(len(facts), -1)
        for side in (False, True):
            here = (abroad == side) & ~np.isnan(value)
            if here.any():
                third[here] = np.searchsorted(np.quantile(value[here], (1 / 3, 2 / 3)), value[here], side="right")
        out[f"sound {name}"] = (third.tolist(), [f"{name} {w}" for w in ("low", "middle", "high")])
    return out


def traits(facts: list[dict], reach: np.ndarray, teach: np.ndarray, sound: dict[int, dict[str, float]], leave: tuple[str, ...] = ()) -> Traits:
    """reach: listeners now, for "how well known". teach: listeners when learning began; they say whose names get a column of
    their own, so that a column means the same in learning and test. leave: groups that are left out."""
    crew = roles()
    voices = [next((n for n in f["singers"] if n not in crew), f["singers"][0] if f["singers"] else "") for f in facts]
    music = [next((n for n in f["singers"] if crew.get(n) == "music"), "") for f in facts]

    def best(names: list[str], count: int) -> dict[str, int]:
        total: Counter = Counter()
        for n, r in zip(names, teach.tolist(), strict=True):
            total[n] += r
        del total[""]
        return {n: k for k, (n, _) in enumerate(sorted(total.items(), key=lambda x: (-x[1], x[0]))[:count])}

    who, by = best(voices, SINGERS), best(music, COMPOSERS)
    columns = fixed(facts, sound)
    place = np.zeros(len(facts), int)
    abroad = np.array([f["foreign"] for f in facts])
    for side in (False, True):
        here = np.flatnonzero(abroad == side)
        place[here[np.argsort(-reach[here], kind="stable")]] = np.arange(len(here))
    columns["known"] = (np.searchsorted(PLACES, place, side="right").tolist(), [f"known {k}" for k in range(len(PLACES))])
    columns["singer"] = ([_bucket(n, who, MORE_SINGERS) if n else -1 for n in voices], [*who, *(f"other singers {k}" for k in range(MORE_SINGERS))])
    columns["composer"] = ([_bucket(n, by, MORE_COMPOSERS) if n else -1 for n in music], [*(f"music by {n}" for n in by), *(f"other composers {k}" for k in range(MORE_COMPOSERS))])
    names: list[str] = []
    group: list[int] = []
    yes = []
    for key, (value, titles) in columns.items():
        kind = key.split()[0]
        if kind not in leave:
            yes.append(np.where(np.array(value) >= 0, np.array(value) + len(names), -1))
            names += titles
            group += [GROUPS.index(kind)] * len(titles)
    table = np.stack(yes, axis=1)
    return Traits(np.where(table < 0, len(names), table).astype(np.int32), names, np.array(group))


def sound_values() -> dict[int, dict[str, float]]:
    return {int(k): v for k, v in json.loads(SOUND_FILE.read_text(encoding="utf8"))["songs"].items()}


def main() -> None:
    """Writes device_sound.json from the answers of AcousticBrainz (sound_fetch.py), because they lie outside the repo."""
    from .sound import VALUES, by_recording, for_songs
    from .sound_fetch import SOUND as FOLDER
    from .sound_fetch import recordings

    rows, low = recordings(), by_recording(json_lines(FOLDER / "low.jsonl"), VALUES)
    songs: dict[int, dict[str, float]] = {}
    for name in SOUND:
        for row, value in for_songs(rows, low, name).items():
            songs.setdefault(row, {})[name] = round(value, 3)
    body = {"source": "AcousticBrainz, CC0", "songs": dict(sorted(songs.items()))}
    SOUND_FILE.write_text(json.dumps(body, separators=(",", ":")) + "\n", encoding="utf8")
    print(f"{len(songs):,} songs, {SOUND_FILE.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
