"""Today's engine, simple rivals, the sequence model (seq_model.py) and mixtures of both in the same test: five picks, one
song really played next, strangers.

Every way only gives points to songs. rank.picks makes five cards of them for all: no song or other version of the visit, at
most two of one singer or film, no international song after an Indian one, popular songs where there are too few.

    engine        today's lists of 100 next songs, added up over the visit as on the page
    model         reads the whole visit. The page could not do that without the model in the browser or on our server
    model lists   the model is asked about each song alone and gives a list of 100, which is then used like today's.
                  Only this form can go to the site without anything new there: other files next/<n>.json
    item-kNN lists  the control: is it the Transformer that helps the engine, or would any second method do?
    ... and engine both, brought to a sum of 1 and added with a share. The share for one turn of the test is the best one on
                  the strangers of the other four turns, so nobody helps to choose the share that they are tested with
"""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass

import numpy as np
from scipy import sparse

from nextsong.rank import KEEP, PLAYED, UNIT, Shop, may_follow, picks, scores
from nextsong.rivals import cut, nearest_visits
from nextsong.score import Plays, Settings
from nextsong.trial import per_listener, spread

from .seq_data import Made, unpacked

FIVE = 5
SHARES = tuple(round(x / 10, 1) for x in range(11))
ENGINE, KNN, VISITS, ARTIST = "engine", "item-kNN", "nearest visits", "same artist"
MODEL, LISTS = "model", "model lists"
CONTROL = "item-kNN lists"
Lists = dict[int, list[tuple[int, int, int]]]


class Page:
    """rank.picks with points of any origin."""

    def __init__(self, made: Made) -> None:
        self.made, self.visits = made, unpacked(made.moments.visits)
        self.shop = Shop(made.shop.songs, {})

    def five(self, points: dict[int, float], visit: list[int]) -> list[int]:
        """points: song -> points, for the whole visit."""
        self.shop.next = {visit[-1]: [(r, p, PLAYED) for r, p in points.items()]}
        return [p.row for p in picks(self.shop, visit)]

    def with_lists(self, lists: Lists) -> np.ndarray:
        shop = Shop(self.made.shop.songs, lists, bases=self.shop.bases)
        return self.hits([[p.row for p in picks(shop, v)] for v in self.visits])

    def hits(self, found: list[list[int]]) -> np.ndarray:
        return np.array([t in f for t, f in zip(self.made.moments.target.tolist(), found, strict=True)], bool)


def shares_of(points: dict[int, float], most: int | None = None) -> dict[int, float]:
    if most and len(points) > most:
        points = dict(sorted(points.items(), key=lambda x: (-x[1], x[0]))[:most])
    total = sum(points.values())
    return {k: v / total for k, v in points.items()} if total else {}


def mixed(a: dict[int, float], b: dict[int, float], share: float) -> dict[int, float]:
    """share: how much b counts."""
    out = {k: (1 - share) * v for k, v in a.items()} if share < 1 else {}
    for k, v in b.items() if share > 0 else ():
        out[k] = out.get(k, 0.0) + share * v
    return out


def lists_of(songs: np.ndarray, chances: np.ndarray) -> list[dict[int, float]]:
    return [shares_of(dict(zip(s.tolist(), c.tolist(), strict=True))) for s, c in zip(songs, chances, strict=True)]


def mixed_lists(made: Made, model: list[dict[int, float]], share: float) -> Lists:
    """Lists as the site ships them: 100 songs with whole points."""
    out = {}
    for r in range(len(made.shop.songs)):
        found = mixed(shares_of({b: p for b, p, _ in made.shop.next.get(r, ())}), model[r], share)
        order = sorted(found, key=lambda b: (-found[b], b))[:KEEP]
        out[r] = [(b, points, PLAYED) for b in order if (points := int(found[b] * UNIT + 0.5)) > 0]
    return out


def item_knn(made: Made, damp: float = 20.0, keep: int = KEEP) -> Lists:
    """Songs that share visits: visits with both / (root of visits with a * visits with b), with some doubt for rare songs."""
    s, n = made.train, len(made.shop.songs)
    visit = np.repeat(np.arange(len(s.start) - 1), np.diff(s.start))
    table = sparse.csr_array((np.ones(len(s.song), np.float32), (visit, s.song)), shape=(len(s.start) - 1, n))
    table.data[:] = 1
    size = np.asarray(table.sum(axis=0)).ravel()
    both = sparse.csr_array(table.T @ table)
    scale = sparse.diags_array((size + damp) ** -0.5)
    near = sparse.coo_array(scale @ both @ scale)
    a, b = near.coords
    ok = (a != b) & ((a >= made.indian) | (b < made.indian))
    near = cut(sparse.csr_array((near.data[ok], (a[ok], b[ok])), shape=(n, n)), keep)
    out = {}
    for r in range(n):
        at = slice(near.indptr[r], near.indptr[r + 1])
        found = shares_of(dict(zip(near.indices[at].tolist(), near.data[at].tolist(), strict=True)))
        out[r] = [(k, int(v * UNIT + 0.5), PLAYED) for k, v in found.items()]
    return out


def rivals(made: Made, page: Page, slow: bool = True) -> dict[str, np.ndarray]:
    songs, m = made.shop.songs, made.moments
    by_artist: dict[int, list[int]] = defaultdict(list)
    popular = np.argsort(-made.recent, kind="stable").tolist()
    talk: dict[str, list[int]] = defaultdict(list)
    for r in popular:
        talk[songs[r].language].append(r)
        for k in songs[r].singers[:1]:
            by_artist[k].append(r)

    def same_artist(v: list[int]) -> list[int]:
        now, gone, out = songs[v[-1]], set(v), []
        for r in [*by_artist[(*now.singers, -1)[0]][:60], *talk[now.language][:200]]:
            if len(out) == FIVE:
                break
            if r not in gone and may_follow(now, songs[r]):
                out.append(r)
                gone.add(r)
        return out

    out = {ENGINE: page.with_lists(made.shop.next), KNN: page.with_lists(item_knn(made)), ARTIST: page.hits([same_artist(v) for v in page.visits])}
    if slow:
        s = made.train
        visit = np.repeat(np.arange(len(s.start) - 1), np.diff(s.start))
        plays = Plays(s.listener[visit], visit, s.song, s.month[visit], visit, len(songs))
        found = []
        for i in range(0, len(page.visits), 2000):
            some = page.visits[i : i + 2000]
            near = nearest_visits(plays, some, Settings(), len(songs))
            for k, v in enumerate(some):
                at = slice(near.indptr[k], near.indptr[k + 1])
                points = {b: p for b, p in zip(near.indices[at].tolist(), near.data[at].tolist(), strict=True) if may_follow(songs[v[-1]], songs[b])}
                found.append(page.five(points, v))
        out[VISITS] = page.hits(found)
    del m
    return out


@dataclass
class Turn:
    """What came out of one turn: hits of each way, one entry per moment. The mixtures have one row for each of SHARES."""

    listener: np.ndarray
    foreign: np.ndarray
    same_film: np.ndarray
    hits: dict[str, np.ndarray]


def exam(made: Made, answers: dict[str, dict], slow: bool = True, page: Page | None = None) -> Turn:
    """answers: name of a model -> what best_next said: {"visits": (songs, chances), "songs": (songs, chances)}."""
    page = page or Page(made)
    m = made.moments
    out = Turn(m.listener, m.foreign, m.same_film, rivals(made, page, slow))
    today = [shares_of({r: x[0] for r, x in scores(made.shop, v, []).items()}) for v in page.visits]
    near = item_knn(made)
    plain = [shares_of({b: p for b, p, _ in near[r]}) for r in range(len(near))]
    out.hits[CONTROL] = np.stack([page.with_lists(mixed_lists(made, plain, share)) for share in SHARES])
    for name, a in answers.items():
        whole, alone = lists_of(*a["visits"]), lists_of(*a["songs"])
        rows = [page.hits([page.five(mixed(t, w, share), v) for t, w, v in zip(today, whole, page.visits, strict=True)]) for share in SHARES]
        out.hits[name] = np.stack(rows)
        out.hits[f"{name} lists"] = np.stack([page.with_lists(mixed_lists(made, alone, share)) for share in SHARES])
    return out


@dataclass
class Who:
    listener: np.ndarray


def mean(hit: np.ndarray, t: Turn, keep: np.ndarray | None = None) -> np.ndarray:
    """One value for each listener."""
    return per_listener(hit.astype(float), Who(t.listener), keep)[1]


def together(turns: list[Turn], names: list[str], other: str = "engine") -> tuple[Turn, dict[str, list[float]]]:
    """Joins the turns. Each model gets two ways: alone, and "name and engine" with the share that the other turns chose."""

    def join(some: list[np.ndarray]) -> np.ndarray:
        return np.concatenate(some)

    out = Turn(*(join([getattr(t, f) for t in turns]) for f in ("listener", "foreign", "same_film")), {})
    chosen: dict[str, list[float]] = {}
    for name, first in turns[0].hits.items():
        if first.ndim == 1:
            out.hits[name] = join([t.hits[name] for t in turns])
    for name in names:
        out.hits[name] = join([t.hits[name][-1] for t in turns])
        rows, chosen[name] = [], []
        for k, t in enumerate(turns):
            others = [x for j, x in enumerate(turns) if j != k] or [t]
            right = [sum(mean(x.hits[name][i], x).sum() for x in others) for i in range(len(SHARES))]  # every listener counts the same
            best = int(np.argmax(right))
            chosen[name].append(SHARES[best])
            rows.append(t.hits[name][best])
        out.hits[f"{name} and {other}"] = join(rows)
    return out, chosen


def points(values: np.ndarray) -> list[float]:
    return [round(100 * x, 2) + 0.0 for x in spread(values)]


def table(t: Turn) -> dict[str, dict]:
    """Percent right with its range, and the lead over the engine, for all moments and their parts."""
    out: dict[str, dict] = {}
    parts = {"all": None, "after an Indian song": ~t.foreign, "after an international song": t.foreign, "album changes": ~t.same_film}
    for name, hit in t.hits.items():
        one = {}
        for part, keep in parts.items():
            right, low, high = points(mean(hit, t, keep))
            lead, a, b = points(mean(hit, t, keep) - mean(t.hits[ENGINE], t, keep))
            one[part] = {"right": right, "low": low, "high": high} | ({} if name == ENGINE else {"lead": lead, "lead low": a, "lead high": b})
        out[name] = one
    return out


def line(name: str, parts: dict[str, dict]) -> str:
    """One row of a table for the screen."""

    def one(part: str, v: dict) -> str:
        return f"{part} {v['right']:.2f}" + (f" ({v['lead']:+.2f}, {v['lead low']:+.2f} to {v['lead high']:+.2f})" if "lead" in v else "")

    return f"  {name:28s}" + "  ".join(one(k, v) for k, v in parts.items())
