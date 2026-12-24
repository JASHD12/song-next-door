"""Learned clues: which songs follow a song that has few plays of its own, or none.

engine.py fills up thin songs with a guess that shares its weight between the same film, the same singers and the
language, in fixed parts. Here the parts are learned, and there is one clue more: a few similar songs that do have plays
lend their lists.

For a song a and each candidate b we know some facts x(a, b), such as "same main singer" or "years apart". Then

    guess(b | a) = exp(weights . x(a, b)) / (the same, added up over all candidates of a)

so the guesses of one song add up to 1, as engine.py needs it. The weights make the songs that people really played next as
likely as possible (a logistic regression with many choices). Newton steps find them without any random numbers.

No song may help to guess itself: the facts and lent lists come from one half of the listeners, the right answers from the
other half, and then the halves swap.

What the weights are learned from is open data only: plays from ListenBrainz, names from listeners' files, years from Wikidata
and MusicBrainz, and our hand-made lists. See section 3 of docs/ML-PLAN.md. open_facts() throws if they are missing.
"""

from __future__ import annotations

from collections.abc import Iterator
from dataclasses import dataclass
from itertools import pairwise

import numpy as np
from scipy import sparse

from . import language as lang
from .films import film_groups
from .match import sure_languages
from .rivals import cut
from .score import Plays, Settings, listeners_per_song, pairs
from .titles import roles

FACTS = (
    *("how well known", "place in the list", "same film", "same main singer", "shared singers", "shared composers"),
    *("same language", "language goes with it", "singer goes with it", "years apart (3)", "years apart (10)", "year not known"),
    *("played more lately", "lately, after a new song", "new after new", "lent", "lent at all", "lists that have it"),
)
AT = {name: k for k, name in enumerate(FACTS)}
PIECE = 200_000  # pairs handled at a time while learning
LENT = ("lent", "lent at all", "lists that have it")
SITE_ONLY = ("how well known", "language goes with it", "singer goes with it", "played more lately", "lately, after a new song", *LENT)
ENGINE = tuple(n for n in FACTS if n != "place in the list")  # what the engine can know about a song on the site
PAGE = tuple(n for n in FACTS if n not in SITE_ONLY)  # what the page can know about a song that has just come from the chart


@dataclass(frozen=True)
class Learn:
    """Chosen on strangers in May to July 2026, see docs/RESULTS.md."""

    helpers: int = 5  # similar songs that lend their lists
    trust: float = 40.0  # so much play evidence a helper needs before its list counts half
    songs: int = 4000  # songs to learn from, spread evenly from the best to the least known
    enough: float = 20.0  # more play evidence than this does not make a song count more
    ridge: float = 1.0  # pulls all weights a little towards 0
    keep: int = 300  # candidates kept per song


def open_facts(facts: list[dict], rows: list[dict]) -> list[dict]:
    """The facts without anything from Apple. rows: one per song with film, film_sure and year, all from open data."""
    if len(rows) != len(facts):
        raise ValueError(f"{len(rows)} open facts for {len(facts)} songs")
    own = ("title", "version", "singers", "listeners")
    return [{k: f[k] for k in own if k in f} | {k: r[k] for k in ("film", "film_sure", "year")} for f, r in zip(facts, rows, strict=True)]


def open_language(facts: list[dict], near: sparse.csr_array, singer_language: dict[str, str]) -> np.ndarray:
    """Languages from the hand-made lists, singers, films and plays. facts must come from open_facts()."""
    if any("sure_language" in f or "apple" in f for f in facts):
        raise ValueError("these facts hold something from Apple")
    return lang.guess(facts, near, singer_language, sure_languages(facts))


def _shares(matrix: sparse.csr_array, add: float = 0.0) -> sparse.csr_array:
    """Each row divided by (its sum + add)."""
    total = np.asarray(matrix.sum(axis=1)).ravel() + add
    return sparse.csr_array(sparse.diags_array(np.divide(1.0, total, out=np.zeros_like(total), where=total > 0)) @ matrix).astype(np.float32)


class World:
    """The songs as the model sees them: their facts, and what some listeners did with the songs of the site (`at`)."""

    def __init__(self, facts: list[dict], plays: Plays, at: np.ndarray, language: np.ndarray, until: int, how: Learn, s: Settings | None = None) -> None:
        self.at, self.n, self.how, self.language = at, len(at), how, language
        self.year = np.array([f.get("year", 0) for f in facts])
        self.film = film_groups(facts)
        reach, recent = listeners_per_song(plays), listeners_per_song(plays, since=until - 12)
        self.pop = (recent + 0.2 * reach)[at] + 0.1
        self.lately = np.log((recent[at] + 1) / (reach[at] + 2))
        self.new = until // 12 - 1  # songs from this year on are new
        self.follows = sparse.csr_array(pairs(plays, s or Settings())[0])[at][:, at].tocsr().astype(np.float32)
        self.evidence = np.asarray(self.follows.sum(axis=1)).ravel()

        crew, names = roles(), {}
        rows, cols = [], []
        self.main = np.full(len(facts), -1)
        for i, f in enumerate(facts):
            some = [n for n in f["singers"] if crew.get(n) != "words"] or f["singers"][:1]
            for n in some:
                rows.append(i)
                cols.append(names.setdefault(n, len(names)))
            if some:
                self.main[i] = names[some[0]]
        self.credits = sparse.csr_array((np.ones(len(rows), np.float32), (rows, cols)), shape=(len(facts), len(names)))
        self.credits.data[:] = 1
        music = np.zeros(len(names), np.float32)
        music[[k for n, k in names.items() if crew.get(n) == "music"]] = 1
        self.mine = self.credits[at].tocsr()
        songs = np.asarray(self.mine.sum(axis=0)).ravel()
        # Two songs are similar if they share people. A singer says more than a composer, a rare name more than a common one.
        self.say = np.where(music > 0, 1.0, 1.6) / np.sqrt(np.log(3 + songs))
        self.singers, self.music = (sparse.csr_array(self.mine @ sparse.diags_array(x)).T.tocsr() for x in (1 - music, music))
        self.people = sparse.csr_array(self.mine @ sparse.diags_array(self.say)).T.tocsr()
        self.singer_shelf = cut(sparse.csr_array(self.mine.T @ sparse.diags_array(self.pop)), 120)

        # Whose songs follow whose, against what chance alone would give.
        share = _shares(self.mine)
        go = sparse.csr_array(share.T @ (self.follows @ share))
        heard = np.asarray(go.sum(axis=0)).ravel()
        lift = _shares(go, 5.0) @ sparse.diags_array(heard.sum() / (heard + 5.0))
        self.goes = sparse.csr_array(lift @ share.T).astype(np.float32)
        talk = sparse.csr_array((np.ones(self.n, np.float32), (np.arange(self.n), language[at])), shape=(self.n, len(lang.CODES)))
        step = (talk.T @ (self.follows @ talk)).toarray() + 1.0
        both = step.sum(axis=0) / step.sum()
        self.talk = np.log(step / step.sum(axis=1, keepdims=True) / both)
        order = np.argsort(-self.pop, kind="stable")
        self.shelf = {int(c): order[language[at][order] == c][:200] for c in np.unique(language[at])}
        self.chance = _shares(self.follows, how.trust)

    def similar(self, ask: np.ndarray, own: np.ndarray, shared: np.ndarray, strict: bool) -> sparse.csr_array:
        """One row per asked song: its helpers, with weights that add up to 1. strict: a helper that was ever played
        together with the song may not lend. A song that is really new has no such helpers."""
        alike = shared.copy()
        for k, i in enumerate(ask):
            alike[k, self.shelf.get(int(self.language[i]), [])] += 0.1
        alike += 1.5 * ((self.film[ask][:, None] == self.film[self.at][None, :]) & (self.film[ask] >= 0)[:, None])
        alike *= np.where(self.language[ask][:, None] == self.language[self.at][None, :], 1.0, 0.4)
        a, b = self.year[ask][:, None], self.year[self.at][None, :]
        alike *= np.where((a > 0) & (b > 0), np.exp(-np.abs(a - b) / 6.0), 0.5)
        alike *= self.evidence / (self.evidence + self.how.trust)  # a song without plays has nothing to lend
        at = np.flatnonzero(own >= 0)
        alike[at, own[at]] = 0
        if strict:
            alike[at] *= self.follows[own[at]].toarray() == 0
        alike -= np.where(alike > 0, 1e-9 * np.arange(self.n), 0)  # equal ones by place in the list
        k = min(self.how.helpers, self.n - 1)
        best = np.argpartition(-alike, k - 1, axis=1)[:, :k]
        worth = np.maximum(np.take_along_axis(alike, best, axis=1), 0)
        worth /= np.maximum(worth.sum(axis=1, keepdims=True), 1e-9)
        out = sparse.csr_array((worth.ravel().astype(np.float32), best.ravel(), np.arange(0, best.size + 1, k)), shape=alike.shape)
        out.eliminate_zeros()
        return out

    def ask(self, songs: np.ndarray, strict: bool = False, step: int = 200) -> Iterator[tuple[np.ndarray, np.ndarray, np.ndarray]]:
        """For some songs at a time: (which of them, candidate, facts), one line per pair, the pairs of one song together."""
        place = np.full(len(self.film), -1)
        place[self.at] = np.arange(self.n)
        for start in range(0, len(songs), step):
            ask = songs[start : start + step]
            own = place[ask]
            who = self.credits[ask]
            shared = np.asarray((who @ self.people).toarray(), np.float32)
            helpers = self.similar(ask, own, shared, strict)
            lent, lists = (helpers @ self.chance).toarray(), (sparse.csr_array(helpers > 0).astype(np.float32) @ sparse.csr_array(self.chance > 0)).toarray()
            film = (self.film[ask][:, None] == self.film[self.at][None, :]) & (self.film[ask] >= 0)[:, None]
            may = film | ((who @ self.singer_shelf).toarray() > 0)
            for k, i in enumerate(ask):
                may[k, self.shelf.get(int(self.language[i]), [])] = True
            few = min(200, self.n - 1)
            best = np.argpartition(-lent, few, axis=1)[:, :few].ravel()
            rows = np.repeat(np.arange(len(ask)), few)
            good = lent[rows, best] > 0
            may[rows[good], best[good]] = True
            may[own >= 0, own[own >= 0]] = False
            r, b = np.nonzero(may)
            x = np.empty((len(r), len(FACTS)), np.float32)
            songs_a, songs_b = ask[r], self.at[b]
            ya, yb = self.year[songs_a], self.year[songs_b]
            known, apart = (ya > 0) & (yb > 0), np.abs(ya - yb)
            singers, music = ((who @ m).toarray()[r, b] for m in (self.singers, self.music))
            la, lb = self.language[songs_a], self.language[songs_b]
            to = _shares(who) @ self.goes
            columns = {
                "how well known": np.log(self.pop[b]),
                "place in the list": -np.log(b + 20.0),
                "same film": film[r, b],
                "same main singer": (self.main[songs_a] == self.main[songs_b]) & (self.main[songs_a] >= 0),
                "shared singers": np.minimum(singers, 3),
                "shared composers": np.minimum(music, 1),
                "same language": la == lb,
                "language goes with it": np.where(la == lb, 0, self.talk[la, lb]),
                "singer goes with it": np.log(0.1 + to.toarray()[r, b]),
                "years apart (3)": np.where(known, np.exp(-apart / 3.0), 0),
                "years apart (10)": np.where(known, np.exp(-apart / 10.0), 0),
                "year not known": (ya > 0) & (yb == 0),
                "played more lately": self.lately[b],
                "lately, after a new song": np.where(ya >= self.new, self.lately[b], 0),
                "new after new": (ya >= self.new) & (yb >= self.new),
                "lent": np.log(1e-4 + lent[r, b]),
                "lent at all": lent[r, b] > 0,
                "lists that have it": lists[r, b] / self.how.helpers,
            }
            for name, values in columns.items():
                x[:, AT[name]] = values
            yield start + r, b, x


@dataclass(frozen=True)
class Weights:
    names: tuple[str, ...]
    value: np.ndarray

    def chances(self, song: np.ndarray, x: np.ndarray) -> np.ndarray:
        """The guess for each pair. The pairs of one song must stand together."""
        return self.soft(song, x[:, [AT[n] for n in self.names]])

    def soft(self, song: np.ndarray, x: np.ndarray) -> np.ndarray:
        return _soft(x.astype(np.float64) @ self.value, np.flatnonzero(np.r_[True, song[1:] != song[:-1]]))

    def text(self) -> str:
        return ", ".join(f"{self.names[k]} {self.value[k]:+.2f}" for k in np.argsort(-np.abs(self.value), kind="stable"))


def _soft(score: np.ndarray, first: np.ndarray) -> np.ndarray:
    """exp(score) divided by its sum, for each song. first = where each song begins."""
    size = np.diff(np.r_[first, len(score)])
    up = np.exp(score - np.repeat(np.maximum.reduceat(score, first), size))
    return up / np.repeat(np.add.reduceat(up, first), size)


def fit(x: np.ndarray, right: np.ndarray, song: np.ndarray, worth: np.ndarray, ridge: float, steps: int = 30, base: np.ndarray | None = None) -> np.ndarray:
    """The weights. right: the share of each candidate in what people played next, adding up to 1 for each song.
    worth: how much each song counts, one number per pair. base: a score each pair has already; the weights add to it."""
    first = np.flatnonzero(np.r_[True, song[1:] != song[:-1]])
    # A fact that is the same for all candidates of a song cannot tell them apart. If that is so for nearly all songs, it
    # would get a huge weight from the few others.
    size = np.diff(np.r_[first, len(song)])
    # There are millions of pairs, so they are handled in pieces, each with whole songs.
    cut_at = np.unique(np.r_[first[np.unique(np.searchsorted(first, np.arange(0, len(song), PIECE)).clip(0, len(first) - 1))], 0, len(song)])
    pieces = [(slice(i, j), slice(*np.searchsorted(first, (i, j)))) for i, j in pairwise(cut_at.tolist())]

    def inside(at: slice, songs: slice) -> np.ndarray:
        some = x[at].astype(np.float64)
        return some - np.repeat(np.add.reduceat(some, first[songs] - at.start, axis=0) / size[songs][:, None], size[songs], axis=0)

    width = np.sqrt(sum((inside(*piece) ** 2).sum(axis=0) for piece in pieces) / len(song))
    use = width > 1e-3
    width = np.where(use, width, 1.0)

    def look(w: np.ndarray, full: bool) -> tuple[float, np.ndarray, np.ndarray]:
        """How badly the weights w do, and if full the slope and the bend of that number."""
        lost, slope, bend = ridge / 2 * float(w @ w), ridge * w, ridge * np.eye(len(w))
        for at, songs in pieces:
            z = np.where(use, x[at] / width, 0.0)
            start, much = first[songs] - at.start, worth[at]
            p = _soft(z @ w if base is None else z @ w + base[at], start)
            lost -= float((much * right[at] * np.log(np.maximum(p, 1e-300))).sum())
            if full:
                middle = np.add.reduceat(z * p[:, None], start, axis=0)
                slope = slope + z.T @ (much * (p - right[at]))
                bend = bend + (z * (much * p)[:, None]).T @ z - (middle * much[start][:, None]).T @ middle
        return lost, slope, bend

    w = np.zeros(x.shape[1])
    for _ in range(steps):
        now, slope, bend = look(w, True)
        move, part = np.linalg.solve(bend, slope), 1.0
        while (new := look(w - part * move, False)[0]) > now and part > 1e-6:
            part /= 2
        w = w - part * move
        if now - new < 1e-7 * abs(now):
            break
    return w / width


def lessons(facts: list[dict], plays: Plays, at: np.ndarray, language: np.ndarray, until: int, how: Learn, strict: bool = False) -> tuple[np.ndarray, ...]:
    """(facts, right answers, song, worth) for every pair to learn from. Each half of the listeners answers once."""
    half = np.random.default_rng(3).random(int(plays.listener.max()) + 1) < 0.5
    parts, songs = [], 0
    for mine in (half, ~half):
        world = World(facts, plays.where(mine[plays.listener]), at, language, until, how)
        truth = sparse.csr_array(pairs(plays.where(~mine[plays.listener]), Settings())[0])[at][:, at].tocsr()
        said = np.asarray(truth.sum(axis=1)).ravel()
        fit_for = np.flatnonzero(said >= 1)
        chosen = fit_for[np.unique(np.linspace(0, len(fit_for) - 1, min(how.songs, len(fit_for))).astype(np.int64))]
        for k, b, x in world.ask(at[chosen], strict):
            a = chosen[k]
            right = np.asarray(truth[np.unique(a)].toarray())[np.unique(a, return_inverse=True)[1], b]
            total = np.bincount(k, weights=right)[k]
            use = total > 0
            parts.append((x[use], right[use] / total[use], songs + k[use], np.minimum(total[use], how.enough) / how.enough))
        songs += len(chosen)
    return tuple(np.concatenate(p) for p in zip(*parts, strict=True))


def learn(some: tuple[np.ndarray, ...], names: tuple[str, ...], ridge: float) -> Weights:
    x, right, song, worth = some
    return Weights(names, fit(x[:, [AT[n] for n in names]], right, song, worth, ridge))


def guesses(world: World, weights: Weights, songs: np.ndarray, strict: bool = False) -> sparse.csr_array:
    """guess(b | a): one row per asked song, one column per song. Each row adds up to 1."""
    rows, cols, vals = [], [], []
    for k, b, x in world.ask(songs, strict):
        rows.append(k)
        cols.append(world.at[b])
        vals.append(weights.chances(k, x))
    full = sparse.csr_array((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), shape=(len(songs), len(world.film)))
    return _shares(cut(full, world.how.keep))


def in_place(guess: sparse.csr_array, songs: np.ndarray) -> sparse.csr_array:
    """The rows of guesses() at the numbers of their songs, as Engine.learn() wants them."""
    where = sparse.csr_array((np.ones(len(songs), np.float32), (songs, np.arange(len(songs)))), shape=(guess.shape[1], len(songs)))
    return sparse.csr_array(where @ guess)
