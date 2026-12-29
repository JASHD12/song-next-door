"""From sums of votes to a new order of each pool. Plain sums, no random numbers."""

from __future__ import annotations

from dataclasses import dataclass, replace

import numpy as np

from . import CARDS, MOST_PLACES, POOL

SONG = 100  # made-up average votes for each song. Tried with pretend visitors: 50 to 200 make little difference
PAIR = 100  # and for each pair of songs
SHARE = 0.01  # of all votes, so many at most count for one song on screen. Nobody carries a step with one song
BESIDE = 25  # neighbours on each side
MORE = 3  # a song on screen counts for as many votes as is usual among its neighbours and so many more. 4 times as many helped a careful forger
SLOPE = 0.005  # so much better, in likes for each rating, is each place of today's engine at least. It keeps the order when votes say nothing


@dataclass(frozen=True)
class Votes:
    """Sums of votes, one place in each array for a group of page loads, a pair of songs, a card and an arm."""

    part: np.ndarray
    start: np.ndarray  # place of the song on screen in Pools.starts
    rank: np.ndarray  # place of the song on the card in its pool today, 0 to 5
    card: np.ndarray
    draw: np.ndarray  # was it drawn from the whole pool, each song with the same chance?
    likes: np.ndarray
    votes: np.ndarray

    def only(self, which: np.ndarray) -> Votes:
        return Votes(*(getattr(self, name)[which] for name in self.__dataclass_fields__))


@dataclass(frozen=True)
class Pools:
    """The six songs behind the best one, for each song on screen, in the order of today's engine."""

    starts: np.ndarray  # rows of songs.json
    songs: np.ndarray  # (starts, 6) rows of songs.json
    size: int  # songs in songs.json


def usual(v: Votes) -> np.ndarray:
    """Likes for each rating at cards 0 to 5, whatever the song. Cards 2 to 5 are used."""
    likes, votes = np.bincount(v.card, v.likes, 6), np.bincount(v.card, v.votes, 6)
    middle = v.likes.sum() / max(1, v.votes.sum())
    return (likes + 50 * middle) / (votes + 50)


def slope(v: Votes, extra: np.ndarray) -> float:
    """How much better each place of today's engine is, from the drawn cards. Never less than SLOPE."""
    x, n, y = v.rank[v.draw], v.votes[v.draw], extra[v.draw]
    if not n.sum():
        return SLOPE
    apart = x - (x * n).sum() / n.sum()
    return max(SLOPE, -float((apart * y).sum() / max(1e-9, (apart**2 * n).sum())))


def worth(v: Votes, pools: Pools) -> np.ndarray:
    """How good each song of each pool is, in likes for each rating."""
    extra = v.likes - v.votes * usual(v)[v.card]
    steep = slope(v, extra)
    extra = extra + v.votes * steep * (v.rank - (POOL - 1) / 2)
    pair = v.start * POOL + v.rank
    song = pools.songs.ravel()[pair]
    credit = np.bincount(song, extra, pools.size) / (np.bincount(song, v.votes, pools.size) + SONG)
    of_pair = pools.songs.size
    left = np.bincount(pair, extra - v.votes * credit[song], of_pair) / (np.bincount(pair, v.votes, of_pair) + PAIR)
    return credit[pools.songs] + left.reshape(pools.songs.shape) - steep * np.arange(POOL)


def new_order(value: np.ndarray, now: np.ndarray, most: int = MOST_PLACES) -> np.ndarray:
    """Each pool from its best song to its last, as places in the pool of today's engine. now: the order in use. No song moves by more than `most` places."""
    lines, size = now.shape
    at = np.argsort(now, axis=1)  # song -> its place now
    out = np.empty_like(now)
    free = np.ones(now.shape, bool)
    every = np.arange(lines)
    for place in range(size):
        due = free & (at + most == place)  # may not wait any longer
        may = free & (at - most <= place)
        score = np.where(may, value, -np.inf)
        choice = np.where(due.any(1), due.argmax(1), score.argmax(1))
        out[every, place] = choice
        free[every, choice] = False
    return out


def shown(order: np.ndarray) -> np.ndarray:
    """(starts, 6): 1 for the songs that stand on the two cards with this order, by today's place."""
    out = np.zeros(order.shape)
    np.put_along_axis(out, order[:, :CARDS], 1.0, axis=1)
    return out


def held(v: Votes, pools: Pools) -> np.ndarray:
    """The songs on screen whose pool stays as it is, because a pair or a song in it has far more drawn votes than its neighbours.

    Each song of a pool is drawn equally often, so honest votes are spread evenly, and false ones for one song stand out."""
    count = np.zeros(pools.songs.shape)
    np.add.at(count, (v.start[v.draw], v.rank[v.draw]), v.votes[v.draw])
    others = (count.sum(1, keepdims=True) - count) / (POOL - 1)  # without itself, or a flood would hide itself

    def far(n: np.ndarray, usual: np.ndarray) -> np.ndarray:
        return n > 1.5 * usual + 4 * np.sqrt(usual) + 3

    songs = pools.songs.ravel()
    odd = far(np.bincount(songs, count.ravel(), pools.size), np.bincount(songs, others.ravel(), pools.size))
    return (far(count, others) | odd[pools.songs]).any(1)


def even(v: Votes, pools: Pools) -> Votes:
    """No song on screen counts with more than SHARE of all votes, or with more than songs that are about as well known (they are its neighbours in
    songs.json). It looks only at how many votes there are, so it favours no song."""
    of = np.bincount(v.start, v.votes, len(pools.starts))
    beside = np.pad(of, BESIDE, mode="reflect")
    usual = np.median(np.lib.stride_tricks.sliding_window_view(beside, 2 * BESIDE + 1), axis=1)
    most = np.minimum(SHARE * of.sum(), usual + MORE)
    less = np.minimum(1, most / np.maximum(1, of))[v.start]
    return replace(v, likes=v.likes * less, votes=v.votes * less)


def learn(v: Votes, pools: Pools, now: np.ndarray, still: np.ndarray) -> np.ndarray:
    """The next order of every pool. still: pools that stay as they are, from held(). Their votes teach nothing."""
    order = new_order(worth(even(v.only(~still[v.start]), pools), pools), now)
    return np.where(still[:, None], now, order)
