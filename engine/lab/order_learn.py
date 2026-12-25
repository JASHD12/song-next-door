"""Learns the prices of order.py from real listeners: which of the songs that are left in a visit do they play next?

A choice is one step of a visit: the song that plays, the song that came next, and the songs of the same visit that came
later. The chance of a song is exp(-price) shared out over all that were left (a conditional logit, McFadden 1974). Newton
steps find the prices, no random numbers.
"""

from __future__ import annotations

import numpy as np

from nextsong.score import Plays

from .order import TABLES, Facts, Prices


def visits(plays: Plays, start: int, end: int, least: int, most: int, each: int, seed: int = 7) -> list[tuple[int, list[int]]]:
    """(listener, the different songs of one visit in the order in which they came), at most `each` visits of one listener."""
    p = plays.where((plays.month >= start) & (plays.month < end))
    cut = np.flatnonzero(np.r_[True, p.visit[1:] != p.visit[:-1], True])
    by: dict[int, list[list[int]]] = {}
    for a, b in zip(cut[:-1].tolist(), cut[1:].tolist(), strict=True):
        if b - a >= least:
            songs = list(dict.fromkeys(p.song[a:b].tolist()))[:most]
            if len(songs) >= least:
                by.setdefault(int(p.listener[a]), []).append(songs)
    rng = np.random.default_rng(seed)
    out = []
    for who, some in by.items():
        chosen = some if len(some) <= each else [some[i] for i in sorted(rng.choice(len(some), each, replace=False))]
        out += [(who, v) for v in chosen]
    return out


def choices(found: list[tuple[int, list[int]]]) -> tuple[np.ndarray, ...]:
    """One line for each song that was left: (number of the choice, the song that plays, the song, was it the one)."""
    turn, a, b, yes, n = [], [], [], [], 0
    for _, songs in found:
        for i in range(len(songs) - 2):  # with one song left there is no choice
            rest = songs[i + 1 :]
            turn += [n] * len(rest)
            a += [songs[i]] * len(rest)
            b += rest
            yes += [True] + [False] * (len(rest) - 1)
            n += 1
    return np.array(turn), np.array(a), np.array(b), np.array(yes)


def fit(x: np.ndarray, turn: np.ndarray, yes: np.ndarray, ridge: float = 1.0, rounds: int = 12) -> np.ndarray:
    """The weights of the columns of x. turn: sorted from 0, without gaps."""
    first = np.flatnonzero(np.r_[True, turn[1:] != turn[:-1]])
    w = np.zeros(x.shape[1])
    for _ in range(rounds):
        s = x @ w
        s -= np.maximum.reduceat(s, first)[turn]
        chance = np.exp(s)
        chance /= np.add.reduceat(chance, first)[turn]
        mean = np.add.reduceat(x * chance[:, None], first)
        slope = x[yes].sum(axis=0) - mean.sum(axis=0) - ridge * w
        bend = (x * chance[:, None]).T @ x - mean.T @ mean + ridge * np.eye(len(w))
        move = np.linalg.solve(bend, slope)
        w += move
        if np.abs(move).max() < 1e-6:
            break
    return w


def learn(facts: Facts, found: list[tuple[int, list[int]]], use: tuple[str, ...]) -> Prices:
    """use: the questions to learn. The first answer of each costs 0."""
    turn, a, b, yes = choices(found)
    asked = facts.questions(a, b, use)
    names = [(name, k) for name in use for k in range(1, TABLES[name])]
    w = fit(np.stack([asked[name] == k for name, k in names], axis=1).astype(np.float32), turn, yes)
    out = {name: [0.0] * TABLES[name] for name in use}
    for (name, k), value in zip(names, w, strict=True):
        out[name][k] = round(-float(value), 3) + 0.0
    return {name: tuple(v) for name, v in out.items()}
