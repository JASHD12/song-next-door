"""A small logistic model that puts the engine's list of next songs in another order, and how many people can teach it together.

The points of a song become  points ^ a * exp(sum of w over the traits of the song). So a device needs one factor for each
song and nothing else of the ranking changes. The chance that a song of the list is the one played next is its share of all
points (a conditional logit, McFadden 1974). `a` starts at 1 and w at 0: that is today's engine. A pull of the size `ridge`
holds the numbers near their start, so that few plays change little.

Learning together, after McMahan and others, https://arxiv.org/abs/1602.05629: in each round every device takes some steps on its
own plays from the shared numbers and sends only the change. The server adds the average. With privacy each device first cuts its
change to the length `clip` and adds normal noise itself, so nobody ever gets the true change (local differential privacy).

What the noise is worth:
    Two people can have sent any two changes of at most `clip`, which are 2 * clip apart. (With "the person is there or not"
    it would be 1 * clip and epsilon would look half as large. On a device there is always a person, so that would be wrong.)
    Noise with the deviation s makes one round (2 * clip / s)-GDP, and T rounds sqrt(T) times that: Dong, Roth and Su, theorem 2.7
    and corollary 3.3, https://arxiv.org/abs/1905.02383. Corollary 2.13 there gives epsilon and delta, the same exact formula as
    theorem 8 of Balle and Wang, https://arxiv.org/abs/1805.06530. The rounds may depend on each other.
    It holds for all plays of a person together, for normal noise with real numbers; a computer's rounding is not looked at.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from scipy.optimize import brentq
from scipy.special import log_ndtr, ndtr

from .device_data import Moments, Page, Traits

FIVE, MOST_FILM = 5, 2
DELTA = 1e-5


# --- privacy ---------------------------------------------------------------------------------


def delta_of(epsilon: float, mu: float) -> float:
    return float(ndtr(-epsilon / mu + mu / 2) - np.exp(epsilon + log_ndtr(-epsilon / mu - mu / 2)))


def epsilon_of(mu: float, delta: float = DELTA) -> float:
    if delta_of(0.0, mu) <= delta:
        return 0.0
    high = 1.0
    while delta_of(high, mu) > delta:
        high *= 2
    return float(brentq(lambda e: delta_of(e, mu) - delta, 0.0, high, xtol=1e-10))


def mu_of(epsilon: float, delta: float = DELTA) -> float:
    return float(brentq(lambda m: epsilon_of(m, delta) - epsilon, 1e-4, 100.0, xtol=1e-10))


def noise_of(epsilon: float, clip: float, rounds: int, delta: float = DELTA) -> float:
    """The deviation of the noise that each device adds to each number in each round."""
    return 2 * clip * rounds**0.5 / mu_of(epsilon, delta)


# --- one person ------------------------------------------------------------------------------


@dataclass
class Plays:
    """The learning moments of one person, packed: each song of all lists once."""

    at: np.ndarray  # moment, place in the list -> place in `yes`
    points: np.ndarray  # logarithm, the best of a list has 0. -1000 where the list is shorter
    yes: np.ndarray  # the columns of each song
    count: np.ndarray  # how often each song was the one
    liked: float  # sum of the points of the ones that were played
    columns: int

    @property
    def moments(self) -> int:
        return len(self.at)

    def chances(self, w: np.ndarray) -> tuple[np.ndarray, float]:
        """The share of each song in each list, and the loss. w: one number for each column, and `a` at the end."""
        factor = np.r_[w[:-1], 0.0][self.yes].sum(axis=1)
        s = w[-1] * self.points + factor[self.at]
        s -= s.max(axis=1, keepdims=True)
        p = np.exp(s)
        total = p.sum(axis=1, keepdims=True)
        # The loss needs the unshifted sum; it is only used to compare, so the shift is put back.
        shift = (w[-1] * self.points + factor[self.at]).max(axis=1)
        return p / total, float((np.log(total[:, 0]) + shift).sum() - self.count @ factor - w[-1] * self.liked)

    def slope(self, w: np.ndarray, p: np.ndarray | None = None) -> np.ndarray:
        p = self.chances(w)[0] if p is None else p
        over = np.bincount(self.at.ravel(), p.ravel(), len(self.yes)) - self.count
        out = np.bincount(self.yes.ravel(), np.repeat(over, self.yes.shape[1]), self.columns + 1)
        out[-1] = (p * np.maximum(self.points, -999)).sum() - self.liked
        return out

    def bend(self, p: np.ndarray) -> np.ndarray:
        """The second derivative, for Newton's steps."""
        n, k = self.columns + 1, self.yes.shape[1]
        share = np.bincount(self.at.ravel(), p.ravel(), len(self.yes))
        pair = (self.yes[:, :, None] * n + self.yes[:, None, :]).ravel()
        out = np.bincount(pair, np.repeat(share, k * k), n * n).reshape(n, n)
        logs = np.maximum(self.points, -999)
        cross = np.bincount(self.at.ravel(), (p * logs).ravel(), len(self.yes))
        with_a = np.bincount(self.yes.ravel(), np.repeat(cross, k), n)
        with_a[-1] = (p * logs * logs).sum()
        out[-1], out[:, -1] = with_a, with_a
        line = (np.arange(self.moments)[:, None, None] * n + self.yes[self.at]).ravel()
        mean = np.bincount(line, np.repeat(p.ravel(), k), self.moments * n).reshape(self.moments, n)
        mean[:, -1] = (p * logs).sum(axis=1)
        return out - mean.T @ mean


def pack(m: Moments, t: Traits) -> Plays:
    there, at = np.unique(m.songs, return_inverse=True)
    at = at.reshape(m.songs.shape)
    yes = np.where(there[:, None] >= 0, t.yes[there], t.none)
    with np.errstate(divide="ignore"):
        points = np.where(m.points > 0, np.log(m.points), -np.inf)
    points = np.where(np.isfinite(points), points - points.max(axis=1, keepdims=True), -1000.0)
    chosen = m.songs == m.target[:, None]
    count = np.bincount(at[chosen], minlength=len(there)).astype(float)
    return Plays(at, points, yes, count, float(points[chosen].sum()), t.none)


def start_of(t: Traits) -> np.ndarray:
    return np.r_[np.zeros(t.none), 1.0]


def learn(people: list[Plays], start: np.ndarray, ridge: float, mean: bool = False, rounds: int = 25) -> np.ndarray:
    """Newton's steps. mean: every person counts the same, however much they play."""
    w = start.copy()

    def loss(w: np.ndarray) -> float:
        return sum(x.chances(w)[1] / (x.moments if mean else 1) for x in people) + ridge / 2 * float((w - start) @ (w - start))

    now = loss(w)
    for _ in range(rounds):
        slope, bend = ridge * (w - start), ridge * np.eye(len(w))
        for x in people:
            p, share = x.chances(w)[0], 1 / (x.moments if mean else 1)
            slope += share * x.slope(w, p)
            bend += share * x.bend(p)
        move = np.linalg.solve(bend, slope)
        size = 1.0
        while (new := loss(w - size * move)) > now + 1e-9 and size > 1e-4:
            size /= 2
        w, last, now = w - size * move, now, new
        if last - now < 1e-6 * max(1, len(people)):
            break
    return w


# --- together --------------------------------------------------------------------------------


@dataclass(frozen=True)
class Together:
    rounds: int = 10
    steps: int = 5  # of each device in a round
    pace: float = 1.0  # length of a step, on the average loss of the person's moments
    clip: float = 0.0  # 0: no limit
    server: float = 1.0  # how much of the average change is taken


def change(x: Plays, w: np.ndarray, how: Together) -> np.ndarray:
    """What one device sends, before the noise."""
    mine = w.copy()
    for _ in range(how.steps):
        mine -= how.pace * x.slope(mine) / x.moments
    out = mine - w
    length = float(np.linalg.norm(out))
    return out if not how.clip or length <= how.clip else out * (how.clip / length)


def federated(people: list[Plays], start: np.ndarray, how: Together, noise: float = 0.0, seed: int = 0, as_many: int = 0) -> np.ndarray:
    """The shared numbers after all rounds, everybody in each round. noise: of each device, see noise_of.
    as_many: the noise as it would be with so many people, but the changes of those who are here."""
    rng, w = np.random.default_rng(seed), start.copy()
    for _ in range(how.rounds):
        total = np.zeros(len(w))
        for x in people:
            total += change(x, w, how)
        # The sum of n independent noises is one noise that is sqrt(n) times as large, so it is drawn once.
        w += how.server * (total / len(people) + rng.normal(0, 1, len(w)) * noise / (as_many or len(people)) ** 0.5)
    return w


def only_a(people: list[Plays], start: np.ndarray) -> np.ndarray:
    """Today's order with the best `a`: no pick changes, but the chances get better. What learning must beat in `surprise`."""
    found = [(sum(x.chances(np.r_[start[:-1], a])[1] / x.moments for x in people), a) for a in np.arange(0.5, 3.01, 0.05)]
    return np.r_[start[:-1], min(found)[1]]


def surprise(m: Moments, t: Traits, w: np.ndarray) -> np.ndarray:
    """-log of the chance that was given to the song played next, for each moment whose song is in the list; NaN for the
    others. It sees smaller changes than "is it among the five"."""
    out = np.full(len(m.songs), np.nan)
    at = np.flatnonzero((m.songs == m.target[:, None]).any(axis=1))
    some = m.where(at)
    factor = np.r_[w[:-1], 0.0][np.where(some.songs[:, :, None] >= 0, t.yes[some.songs], t.none)].sum(axis=2)
    with np.errstate(divide="ignore"):
        value = np.where(some.points > 0, w[-1] * np.log(some.points) + factor, -np.inf)
    best = value.max(axis=1)
    out[at] = best + np.log(np.exp(value - best[:, None]).sum(axis=1)) - value[some.songs == some.target[:, None]]
    return out


# --- the test --------------------------------------------------------------------------------


def right(m: Moments, page: Page, t: Traits, w: np.ndarray) -> np.ndarray:
    """Is the song played next among the five, with the rules of rank.picks? w: one row for all, or one for each moment."""
    each = w.ndim == 2
    yes = np.where(m.songs[:, :, None] >= 0, t.yes[m.songs], t.none)
    if each:
        table = np.c_[w[:, :-1], np.zeros(len(w))]
        factor = table[np.arange(len(m.songs))[:, None, None], yes].sum(axis=2)
        a = w[:, -1:]
    else:
        factor, a = np.r_[w[:-1], 0.0][yes].sum(axis=2), w[-1]
    with np.errstate(divide="ignore"):
        value = np.where(m.points > 0, a * np.log(m.points) + factor, -np.inf)
    order = np.argsort(-value, axis=1, kind="stable")
    out = np.zeros(len(m.songs), bool)
    inside = (m.songs == m.target[:, None]).any(axis=1)
    film, main, base = page.film.tolist(), page.main.tolist(), page.base.tolist()
    for i in np.flatnonzero(inside).tolist():
        songs, target = m.songs[i][order[i]].tolist(), int(m.target[i])
        films: dict[int, int] = {}
        voices: dict[int, int] = {}
        titles, taken = set(), 0
        for s in songs:
            if s < 0:
                break
            f, v = film[s], main[s]
            if base[s] in titles or (f >= 0 and films.get(f, 0) >= MOST_FILM) or (v >= 0 and voices.get(v, 0) >= MOST_FILM):
                if s == target:
                    break
                continue
            if s == target:
                out[i] = True
                break
            taken += 1
            if taken == FIVE:
                break
            films[f], voices[v] = films.get(f, 0) + 1, voices.get(v, 0) + 1
            titles.add(base[s])
    return out
