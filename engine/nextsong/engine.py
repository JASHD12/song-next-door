"""The song engine: what people really played next, filled up with clues from the songs themselves.

For a song a, the chance that b comes next is

    chance(b | a) = (w(a, b) + clues * guess(b | a)) / (W(a) + clues)

w(a, b) counts what listeners did (see score.py) and W(a) is its sum over b. guess(b | a) knows nothing about a's plays:
it shares its weight between the same film, the same singers and the language, and inside each group by popularity. A
song that many people played is ruled by its plays, a thin song by its clues. learned.py can put a better guess in its place.

score(b | a) = chance(b | a) / (n_b + damp) ^ calm        n_b = different listeners of b

The songs of a visit are added up, newest first, with weights 1, 0.7, 0.49, ...
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from scipy import sparse

from .films import film_groups
from .rivals import cut
from .score import Plays, Settings, visit_weights


@dataclass(frozen=True)
class Clues:
    """Chosen on strangers in May to July 2026, see docs/RESULTS.md. Anything from 20 to 160 clues does about as well."""

    clues: float = 40.0  # how many units of play evidence the clues are worth
    film: float = 0.3  # share of the same film
    singer: float = 0.5  # share of the same singers
    talk: float = 0.2  # share of the language
    calm: float = 0.1  # how strongly popular songs are held back at the end
    damp: float = 5.0


BOTH = 5  # "fans of X also play Y" needs this many different listeners who play both


def _with_shared_listeners(far: sparse.csr_array, plays: Plays, singers: sparse.csr_array) -> sparse.csr_array:
    """Keeps the pairs of singers that at least BOTH listeners play."""
    heard = sparse.csr_array((np.ones(len(plays.song), np.float32), (plays.listener, plays.song)), shape=(int(plays.listener.max(initial=0)) + 1, plays.songs))
    who = sparse.csr_array((heard @ singers).T)
    who.data[:] = 1
    pairs = sparse.coo_array(far)
    a, b = pairs.coords
    keep = np.zeros(len(a), bool)
    for i in range(0, len(a), 100_000):
        part = slice(i, i + 100_000)
        keep[part] = np.asarray(who[a[part]].multiply(who[b[part]]).sum(axis=1)).ravel() >= BOTH
    return sparse.csr_array((pairs.data[keep], (a[keep], b[keep])), shape=far.shape)


def _rows(matrix: sparse.csr_array) -> sparse.csr_array:
    """Each row divided by its sum."""
    total = np.asarray(matrix.sum(axis=1)).ravel()
    return sparse.csr_array(sparse.diags_array(np.divide(1.0, total, out=np.zeros_like(total), where=total > 0)) @ matrix)


class Engine:
    def __init__(self, plays: Plays, facts: list[dict], weight: sparse.csr_array, reach: np.ndarray, recent: np.ndarray, language: np.ndarray, codes: int):
        n = plays.songs
        self.songs, self.weight, self.reach = n, sparse.csr_array(weight).astype(np.float32), reach
        self.guess: sparse.csr_array | None = None
        self.second: sparse.csr_array | None = None
        self.mass = np.asarray(self.weight.sum(axis=1)).ravel()
        # Popularity inside a group: listeners of the last year, with a little weight for older ones.
        self.pop = (recent + 0.2 * reach).astype(np.float32)
        names: dict[str, int] = {}
        at, who = [], []
        for i, f in enumerate(facts):
            for s in f["singers"]:
                at.append(i)
                who.append(names.setdefault(s, len(names)))
        self.singers = sparse.csr_array((np.ones(len(at), np.float32), (at, who)), shape=(n, len(names)))
        self.names = names
        self.film = film_groups(facts)
        at = np.flatnonzero(self.film >= 0)
        self.films = sparse.csr_array((np.ones(len(at), np.float32), (at, self.film[at])), shape=(n, int(self.film.max(initial=0)) + 1))
        self.talk = sparse.csr_array((np.ones(n, np.float32), (np.arange(n), language)), shape=(n, codes))

        # Singer to singer: whose songs follow whose. The diagonal says how often people stay with a singer.
        share = _rows(self.singers)
        step = sparse.csr_array(share.T @ (self.weight @ share))
        go = _rows(step)
        self.stay = go.diagonal()
        far = go - sparse.diags_array(self.stay)
        heard = np.asarray(step.sum(axis=0)).ravel()
        far = far @ sparse.diags_array((heard + 20.0) ** -0.5)  # famous singers follow everybody: hold them back
        # Not used for scores, only for the reason "fans of X also play Y".
        self.far = _with_shared_listeners(cut(sparse.csr_array(far), 25), plays, self.singers)

        def shelf(member: sparse.csr_array, k: int) -> sparse.csr_array:
            """group -> its songs, by popularity, adding up to 1."""
            return _rows(cut(sparse.csr_array(member.T @ sparse.diags_array(self.pop)), k))

        self.film_shelf, self.singer_shelf, self.talk_shelf = shelf(self.films, 60), shelf(self.singers, 120), shelf(self.talk, 200)
        # Which of a song's singers people follow: those they stay with.
        self.follow = _rows(sparse.csr_array(self.singers @ sparse.diags_array(self.stay + 0.02)))

    def learn(self, guess: sparse.csr_array) -> Engine:
        """Uses this guess(b | a) for all songs a that have one. Its rows add up to 1, or are empty."""
        self.guess = sparse.csr_array(guess).astype(np.float32)
        self.plain = (np.asarray(self.guess.sum(axis=1)).ravel() == 0).astype(np.float32)
        return self

    def ask_second(self, chance: sparse.csr_array, share: float) -> Engine:
        """A second model's chance(b | a) counts for this share, the engine's own for the rest."""
        self.second, self.share = sparse.csr_array(chance).astype(np.float32), share
        return self

    def score(self, visits: sparse.csr_array, c: Clues) -> sparse.csr_array:
        """visits: one row per visit with the fading weights of its songs."""
        v = sparse.csr_array(visits @ sparse.diags_array((1.0 / (self.mass + c.clues)).astype(np.float32)))
        out = v @ self.weight
        if self.guess is not None:  # songs with a learned guess do not use the shelves
            out = out + c.clues * (v @ self.guess)
            v = sparse.csr_array(v @ sparse.diags_array(self.plain))
        if c.film:
            out = out + c.clues * c.film * ((v @ self.films) @ self.film_shelf)
        if c.singer:
            out = out + c.clues * c.singer * ((v @ self.follow) @ self.singer_shelf)
        if c.talk:
            out = out + c.clues * c.talk * ((v @ self.talk) @ self.talk_shelf)
        if self.second is not None:
            out = (1 - self.share) * out + self.share * (visits @ self.second)
        return sparse.csr_array(out @ sparse.diags_array(((self.reach + c.damp) ** -c.calm).astype(np.float32)))

    def visit(self, visits: list[list[int]], s: Settings, c: Clues) -> sparse.csr_array:
        return self.score(visit_weights(visits, self.songs, s), c)
