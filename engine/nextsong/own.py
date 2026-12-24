"""Step 4 of docs/ML-PLAN.md, the test before anything is built: do picks get better if the page knows what a listener liked
in earlier months?

A stranger's plays before the test months stand in for the likes on their phone. The next lists stay the same. Only the
points of each song are multiplied by

    (own share of its singer / share among everybody) ^ singer  *  (the same for its language) ^ talk  *  (its years) ^ years

with a little of everybody's share mixed in, so that a few likes change little. Listeners with too few earlier songs are left
out, for the page would not know them either.
"""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass

import numpy as np

from .engine import Clues
from .rank import Shop, Song, picks
from .ruler import Paper, Room, _sheet
from .score import Plays

LEAST = 10  # earlier songs on the site that a listener needs


@dataclass(frozen=True)
class Taste:
    singer: float = 0.3
    talk: float = 0.3
    years: float = 0.3
    likes: int = 60  # the phone remembers so many
    mix: float = 20.0  # likes of an average listener that are added


def era(year: int) -> int:
    """Songs come from the same time if they are from the same five years. 0 = not known."""
    return year // 5 if year else 0


def _traits(song: Song) -> tuple[int, str, int]:
    return (song.singers[0] if song.singers else -1, song.language, era(song.year))


class Everybody:
    """Shares of singers, languages and years among all plays of the learners."""

    def __init__(self, songs: list[Song], pop: np.ndarray) -> None:
        self.traits = [_traits(s) for s in songs]
        self.share: list[dict] = []
        for k in range(3):
            total: Counter = Counter()
            for t, p in zip(self.traits, pop.tolist(), strict=True):
                total[t[k]] += p
            whole = sum(total.values())
            self.share.append({key: v / whole for key, v in total.items()})

    def boost(self, liked: list[int], taste: Taste) -> np.ndarray:
        """One factor per song of the site."""
        out = np.ones(len(self.traits))
        for k, power in enumerate((taste.singer, taste.talk, taste.years)):
            mine = Counter(self.traits[r][k] for r in liked)
            all_ = self.share[k]
            lift = {key: ((mine[key] + taste.mix * p) / (len(liked) + taste.mix) / p) ** power for key, p in all_.items()}
            out *= np.array([lift[t[k]] for t in self.traits])
        return out


def earlier(room: Room, plays: Plays, likes: int) -> dict[int, list[int]]:
    """listener -> their last different songs before the test months, as rows of the site."""
    use = room.split.strangers[plays.listener] & (plays.month < room.split.until) & (room.row[plays.song] >= 0)
    out: dict[int, dict[int, None]] = {}
    for who, song in zip(plays.listener[use].tolist(), room.row[plays.song[use]].tolist(), strict=True):
        mine = out.setdefault(who, {})
        mine.pop(song, None)
        mine[song] = None  # the last play counts
    return {who: list(mine)[-likes:] for who, mine in out.items() if len(mine) >= LEAST}


def answer(room: Room, plays: Plays, tastes: dict[str, Taste], shop: Shop | None = None) -> Paper:
    """The known songs of the site, five picks: without taste ("today") and with each of the tastes."""
    shop = shop or room.site.shop(Clues())
    everybody = Everybody(shop.songs[: shop.shipped], room.site.engine.pop[room.site.at])
    g, last = room.g, np.array([v[-1] for v in room.g.visits])
    liked = {name: earlier(room, plays, t.likes) for name, t in tastes.items()}
    some = next(iter(liked.values()))
    on = np.array([i for i in range(len(last)) if room.row[g.answer[i]] >= 0 and room.row[last[i]] >= 0 and int(g.listener[i]) in some], np.int64)
    visits = [[int(room.row[x]) for x in g.visits[i] if room.row[x] >= 0] for i in on]
    talk = np.array([shop.songs[room.row[x]].language for x in last[on]])
    paper = Paper(g.listener[on], room.row[last[on]], talk, g.same_film[on])
    target = room.row[g.answer[on]]
    paper.sheets["today"] = _sheet(shop, [[p.row for p in picks(shop, v)] for v in visits], target, talk)
    for name, taste in tastes.items():
        found: list[list[int]] = [[] for _ in visits]
        for who in np.unique(paper.listener):
            boost = everybody.boost(liked[name][int(who)], taste)
            for i in np.flatnonzero(paper.listener == who):
                own = {r: [(b, points * boost[b], why) for b, points, why in shop.next.get(r, ())] for r in set(visits[i][-5:])}
                found[i] = [p.row for p in picks(Shop(shop.songs, own, bases=shop.bases), visits[i])]
        paper.sheets[name] = _sheet(shop, found, target, talk)
    return paper
