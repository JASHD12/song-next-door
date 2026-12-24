"""The gate for foreign songs (world.py): strangers, five picks, as in docs/RESULTS.md.

a) After an Indian song the picks must not get worse. Before, the page knew only the Indian songs of a visit. Now it knows
   the foreign ones too, and their lists bring Indian songs as well. No foreign song may be among the picks.
b) After a foreign song the picks must beat the most played foreign songs and songs by the same artist.

The Indian songs learn from the plays of Indian songs alone, exactly as before, so their lists do not change at all. The
foreign songs learn from both together.
"""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Callable
from dataclasses import dataclass, field

import numpy as np

from . import choose, evaluate
from . import language as lang
from .engine import Clues
from .rank import WORLD, Shop, Song, base_title, picks
from .score import Plays, Settings
from .site import Site
from .titles import singers
from .trial import Guesses, make_guesses, per_listener, spread
from .world import rows as world_rows

FIVE = 5
BEFORE, NOW, POPULAR, ARTIST = "before", "with foreign songs", "most played foreign songs", "same artist"


@dataclass
class Data:
    """ours: the Indian plays alone. both: with the foreign ones, so songs and visits have other numbers there."""

    ours: Plays
    our_facts: list[dict]
    both: Plays
    facts: list[dict]


def number(facts: list[dict], body: dict) -> int:
    """Writes the site's Apple number into the facts of the songs that are on the site already, found by title and singer."""
    titled: dict[str, list[tuple[int, set[str]]]] = defaultdict(list)
    for r in body["songs"]:
        titled[base_title(r[1])].append((r[0], {n for k in r[3] for n in singers(body["singers"][k])}))
    names = {}
    given: set[int] = set()
    for f in facts:  # best known first
        if f.get("foreign") or f["listeners"] < 5:
            continue
        for id_, sing in titled.get(names.setdefault(f["title"], base_title(f["title"])), ()):
            if id_ not in given and sing & set(f["singers"]):
                f["apple"] = id_
                given.add(id_)
                break
    return len(given)


def any_number(facts: list[dict]) -> None:
    """For the test any number will do: Apple is not asked."""
    for i, f in enumerate(facts):
        if f.get("foreign"):
            f["apple"] = 10**12 + i


@dataclass
class Exam:
    """The moments of one question. Hits per way, one entry per moment."""

    listener: np.ndarray
    same_film: np.ndarray
    known: np.ndarray  # listeners of the newest song, among those who taught the engine
    to_foreign: np.ndarray  # was the song really played next a foreign one
    hits: dict[str, np.ndarray] = field(default_factory=dict)
    foreign_picks: dict[str, float] = field(default_factory=dict)
    rows: dict[str, list[list[int]]] = field(default_factory=dict)


def _join(shop: Shop, both: Site, lists: dict[int, list], known: Shop) -> Shop:
    """The Indian songs of `known` with their lists, and behind them the foreign songs of `both` with theirs."""
    n = len(known.songs)
    place = {}
    songs = list(known.songs)
    for r, s in enumerate(both.rows):
        if s.language == WORLD:
            place[r] = len(songs)
            songs.append(Song(s.id, s.title, s.film + 1_000_000 if s.film >= 0 else -1, tuple(x + 1_000_000 for x in s.singers), s.year, s.language))
        elif s.id in known.row_of:
            place[r] = known.row_of[s.id]
    new = {place[r]: [(place[b], p, why) for b, p, why in found if b in place] for r, found in lists.items() if place.get(r, 0) >= n}
    return Shop(songs, dict(known.next) | new)


class Turn:
    """One turn of the test: the page before and now, both made without the strangers."""

    def __init__(self, data: Data, split: evaluate.Split, songs: int, foreign: int, clues: Clues | None = None) -> None:
        self.split, clues = split, clues or Clues()
        any_number(data.facts)
        lesson = evaluate.Lesson(data.ours, data.our_facts, choose.known(), split, Settings())
        site = Site(lesson.engine(), data.our_facts, lesson.language, lesson.count, songs)
        self.before = site.shop(Clues())
        talk = {self.before.songs[r].id: lang.CODES.index(self.before.songs[r].language) for r in range(len(self.before.songs))}
        del lesson, site
        sure = {i: WORLD if f.get("foreign") else lang.CODES[talk.get(f.get("apple", 0), lang.CODES.index(""))] for i, f in enumerate(data.facts)}
        both = evaluate.Lesson(data.both, data.facts, {}, split, Settings(), sure, of=np.array([bool(f.get("foreign")) for f in data.facts]))
        engine = both.engine()
        # The best known ones among the learners: whom the strangers like is not known.
        chosen = sorted(world_rows(data.facts, 5), key=lambda i: (-engine.reach[i], i))[:foreign]
        chosen.sort(key=lambda i: (-engine.pop[i], i))
        made = Site(engine, data.facts, both.language, both.count, songs, world=chosen)
        self.now = _join(self.before, made, made.next_lists(clues), self.before)
        self.row = np.full(len(data.facts), -1)
        ids = {i: made.rows[k].id for k, i in enumerate(made.at.tolist())}
        for i, id_ in ids.items():
            self.row[i] = self.now.row_of.get(id_, -1)
        self.n, self.data, self.reach = len(self.before.songs), data, both.reach
        recent = {int(self.row[i]): float(both.recent[i]) for i in chosen}
        self.popular = sorted(recent, key=lambda r: (-recent[r], r))
        self.by_artist: dict[int, list[int]] = defaultdict(list)
        for r in self.popular:
            for k in self.now.songs[r].singers[:1]:
                self.by_artist[k].append(r)

    def moments(self, foreign: bool, most: int = 60) -> tuple[Guesses, np.ndarray, np.ndarray, list[list[int]]]:
        """Moments after a foreign (or an Indian) song of the site, where the song played next is on the site too."""
        plays = self.data.both.where(self.split.strangers[self.data.both.listener])
        row = self.row[plays.song]
        before = np.r_[-1, row[:-1]]
        side = (row >= 0) & (before >= self.n) if foreign else (row >= 0) & (row < self.n) & (before >= 0) & (before < self.n)
        g = make_guesses(plays, self.split.until, self.split.end, most, fits=side)
        visits = [[int(self.row[x]) for x in v if self.row[x] >= 0] for v in g.visits]
        return g, self.row[g.answer], np.array([self.reach[v[-1]] for v in g.visits]), visits

    def _plain(self, some: list[int], visit: list[int]) -> list[int]:
        gone, out = set(visit), []
        for r in [*some[:60], *self.popular[:200]]:
            if r not in gone and len(out) < FIVE:
                out.append(r)
                gone.add(r)
        return out

    def exam(self, foreign: bool) -> Exam:
        g, target, known, visits = self.moments(foreign)
        out = Exam(g.listener, g.same_film, known, target >= self.n)
        ways: dict[str, Callable[[list[int]], list[int]]] = {NOW: lambda v: [p.row for p in picks(self.now, v)]}
        if foreign:
            ways |= {POPULAR: lambda v: self._plain([], v), ARTIST: lambda v: self._plain(self.by_artist[(*self.now.songs[v[-1]].singers, -1)[0]], v)}
        else:
            ways[BEFORE] = lambda v: [p.row for p in picks(self.before, [r for r in v if r < self.n])]
        for name, way in ways.items():
            found = [way(v) for v in visits]
            out.rows[name] = found
            out.hits[name] = np.array([t in f for t, f in zip(target.tolist(), found, strict=True)], bool)
            out.foreign_picks[name] = float(np.mean([r >= self.n for f in found for r in f])) if found else 0.0
        return out


def together(turns: list[Exam]) -> Exam:
    out = Exam(*(np.concatenate([getattr(t, f) for t in turns]) for f in ("listener", "same_film", "known", "to_foreign")))
    for name in turns[0].hits:
        out.hits[name] = np.concatenate([t.hits[name] for t in turns])
        out.foreign_picks[name] = sum(t.foreign_picks[name] * len(t.listener) for t in turns) / max(1, len(out.listener))
    return out


def show(exam: Exam, against: list[str], log=print) -> dict[str, dict]:
    """All numbers in percent, the average of all listeners, with the 95% range of the lead."""
    parts = {"all": np.ones(len(exam.listener), bool), "album changes": ~exam.same_film}
    if exam.to_foreign.any():
        parts |= {"foreign song next": exam.to_foreign, "Indian song next": ~exam.to_foreign}
        for a, b in ((0, 10), (10, 20), (20, 30), (30, 50), (50, 100), (100, 10_000)):
            parts[f"newest has {a} to {b - 1}"] = (exam.known >= a) & (exam.known < b)
    out = {}
    for part, keep in parts.items():
        who, mine = per_listener(exam.hits[NOW].astype(float), exam, keep)
        if len(who) < 20:
            continue
        _, low, high = spread(mine)
        text = f"{part:24s} {keep.sum():7,} moments {len(who):4} listeners | {100 * mine.mean():6.2f}% ({100 * low:.2f} to {100 * high:.2f})"
        numbers = {"listeners": len(who), "right": round(100 * mine.mean(), 2)}
        for name in against:
            other = per_listener(exam.hits[name].astype(float), exam, keep)[1]
            lead = [round(100 * x, 2) for x in spread(mine - other)]
            numbers[name] = [round(100 * other.mean(), 2), *lead]
            text += f" | {name} {100 * other.mean():5.2f}%, lead {lead[0]:+.2f} ({lead[1]:+.2f} to {lead[2]:+.2f})"
        out[part] = numbers
        log(text)
    log("share of foreign songs among the picks: " + ", ".join(f"{k} {100 * v:.1f}%" for k, v in exam.foreign_picks.items()))
    return out
