"""The website itself takes the test: its own songs, whole-number scores, 100 next songs per song, limits, five picks."""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Callable

import numpy as np

from .engine import Clues
from .evaluate import Lesson
from .rank import Shop, from_clues, picks
from .score import Plays
from .site import Site
from .trial import Guesses, Result, judge

FIVE = 5


class Shipped:
    """Counted are the moments where the newest song and the song really played next are both on the site.

    The rivals choose from the same songs. "Same singer" is not held to two songs per singer: that would tie its hands.
    """

    def __init__(self, lesson: Lesson, plays: Plays, songs: int, c: Clues | None = None, keep: int = 100) -> None:
        site = Site(lesson.engine(), lesson.facts, lesson.language, lesson.count, songs)
        self.shop = site.shop(c or Clues(), keep)
        row = np.full(plays.songs, -1)
        row[site.at] = np.arange(len(site.at))
        g = lesson.exam(plays)
        use = [i for i, v in enumerate(g.visits) if row[g.answer[i]] >= 0 and row[v[-1]] >= 0]
        visits = [[int(row[x]) for x in g.visits[i] if row[x] >= 0] for i in use]
        self.share = len(use) / len(g.visits)
        self.g = Guesses(visits, row[g.answer[use]], g.listener[use], g.same_film[use])
        self.newest = np.array([v[-1] for v in visits])
        by_language, by_singer = defaultdict(list), defaultdict(list)
        for r in np.argsort(-lesson.recent[site.at], kind="stable").tolist():
            by_language[self.shop.songs[r].language].append(r)
            for s in self.shop.songs[r].singers[:1]:
                by_singer[s].append(r)
        self.by_language, self.by_singer = by_language, by_singer

    def _judge(self, name: str, choose: Callable[[list[int]], list[int]]) -> Result:
        out = np.full((len(self.g.visits), FIVE), -1)
        for i, v in enumerate(self.g.visits):
            chosen = choose(v)[:FIVE]
            out[i, : len(chosen)] = chosen
        return judge(name, out, self.g)

    def _plain(self, rows: list[int], v: list[int], spare: list[int]) -> list[int]:
        gone, out = set(v), []
        for r in rows[:60] + spare[:60]:
            if r not in gone:
                out.append(r)
                gone.add(r)
        return out

    def rivals(self) -> list[Result]:
        songs, talk = self.shop.songs, self.by_language
        return [
            self._judge("popular in the same language", lambda v: self._plain(talk[songs[v[-1]].language], v, [])),
            self._judge("same singer", lambda v: self._plain(self.by_singer.get((*songs[v[-1]].singers, -1)[0], []), v, talk[songs[v[-1]].language])),
        ]

    def engine(self) -> Result:
        return self._judge("Song Next Door", lambda v: [p.row for p in picks(self.shop, v)])

    def as_new(self) -> Result:
        """Pretends that the newest song came from the chart today: nobody has played it, only its clues are known."""
        clues: dict[int, list] = {}

        def choose(v: list[int]) -> list[int]:
            r = v[-1]
            if r not in clues:
                clues[r] = from_clues(self.shop, self.shop.songs[r])
            return [p.row for p in picks(Shop(self.shop.songs, {r: clues[r]}, bases=self.shop.bases), [r])]

        return self._judge("new song, clues only", choose)
