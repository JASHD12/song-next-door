"""Do real listeners go on to a song of a similar tempo, or of a key that fits? If not, sound has no place in order.py.

A part of experiments/sound.py. It uses the choices of order_learn.py from before May
2026, and of them only those where the sound of the playing song, of the song that came next and of another one that was
left is known. Years, language, film and singer are learned at the same time, so that they do not hide behind the tempo.
A price above 0 means that listeners go there less often. The ranges come from drawing listeners again and again. The same
is done with tempos and keys that were dealt out anew.
"""

from __future__ import annotations

import numpy as np

from nextsong import language as lang
from nextsong.evaluate import TUNE
from nextsong.films import film_groups
from nextsong.lines import json_lines
from nextsong.score import Plays

from .order import TABLES
from .order_exam import LEAST, MOST, PLAIN, facts_of
from .order_learn import choices, fit, visits
from .sound import VALUES, by_recording, for_songs
from .sound_fetch import SOUND, recordings

MONTHS = 36
AGAIN = 2000
ANSWERS = {"tempo": ("up to 4 percent apart", "4 to 10 percent", "10 to 20 percent", "more"), "key": ("same or near", "another")}


def known_choices(found: list[tuple[int, list[int]]], known: set[int]) -> tuple[np.ndarray, ...]:
    """The choices whose playing song, answer and at least one other song are known. Songs that are not known are taken out."""
    turn, a, b, yes = choices(found)
    ok = np.isin(a, list(known)) & np.isin(b, list(known))
    count = np.bincount(turn[ok], minlength=turn.max() + 1)
    right = np.bincount(turn[ok & yes], minlength=turn.max() + 1)
    ok &= (count >= 2)[turn] & (right == 1)[turn]
    who = np.repeat([w for w, v in found], [max(len(v) - 2, 0) for _, v in found])
    _, new = np.unique(turn[ok], return_inverse=True)
    return new, a[ok], b[ok], yes[ok], who[turn[ok]]


def prices(x: np.ndarray, turn: np.ndarray, yes: np.ndarray, who: np.ndarray, again: int) -> np.ndarray:
    """[value, low, high] for each column. For each draw of listeners one Newton step from the first answer is enough: near
    it the sum that is maximized is almost a parabola. So the slope and the bend of each listener are counted only once."""
    w = fit(x, turn, yes)
    first = np.flatnonzero(np.r_[True, turn[1:] != turn[:-1]])
    s = x @ w
    chance = np.exp(s - np.maximum.reduceat(s, first)[turn])
    chance /= np.add.reduceat(chance, first)[turn]
    mean = np.add.reduceat(x * chance[:, None], first)
    people, at = np.unique(who[first], return_inverse=True)
    slope, bend = np.zeros((len(people), len(w))), np.zeros((len(people), len(w), len(w)))
    np.add.at(slope, at, np.add.reduceat(x * yes[:, None], first) - mean)
    for i in range(len(people)):
        rows, mine = at[turn] == i, mean[at == i]
        bend[i] = (x[rows] * chance[rows, None]).T @ x[rows] - mine.T @ mine
    rng, drawn = np.random.default_rng(1), []
    for _ in range(again):
        n = np.bincount(rng.integers(0, len(people), len(people)), minlength=len(people))
        drawn.append(w + np.linalg.solve(np.tensordot(n, bend, 1) + np.eye(len(w)), n @ slope - w))
    low, high = np.quantile(drawn, (0.025, 0.975), axis=0)
    return -np.stack([w, high, low], axis=1)


def study(plays: Plays, facts: list[dict], log=print) -> dict:
    """plays: without the listeners of the final test, as data.load gives them."""
    rows = recordings()
    low = by_recording(json_lines(SOUND / "low.jsonl"), VALUES)
    tempo, key = for_songs(rows, low, "tempo"), for_songs(rows, low, "key")
    sound = {r: (tempo[r], int(key[r])) for r in tempo if r in key}
    talk = np.array([lang.CODES.index(f.get("sure_language", "")) for f in facts])
    film = film_groups(facts)
    found = visits(plays, TUNE - MONTHS, TUNE, LEAST, MOST, 200)
    turn, a, b, yes, who = known_choices(found, set(sound))
    log(f"{turn.max() + 1:,} choices of {len(np.unique(who)):,} listeners")
    out: dict = {"choices": int(turn.max()) + 1, "listeners": len(np.unique(who))}
    at = sorted(sound)
    mixed = dict(zip(at, [sound[at[i]] for i in np.random.default_rng(6).permutation(len(at))], strict=True))
    names = [(q, k) for q in (*PLAIN, "tempo", "key") for k in range(1, TABLES[q])]
    for title, some in (("real", sound), ("dealt out anew", mixed)):
        asked = facts_of(facts, talk, film, some).questions(a, b, (*PLAIN, "tempo", "key"))
        columns = np.stack([asked[q] == k for q, k in names], axis=1).astype(np.float64)
        found_ = prices(columns, turn, yes, who, AGAIN)
        out[title] = {
            f"{q}: {ANSWERS[q][k]}": dict(zip(("price", "low", "high"), (round(float(x), 3) + 0.0 for x in p), strict=True))
            for (q, k), p in zip(names, found_, strict=True)
            if q in ANSWERS and k < len(ANSWERS[q])
        }
        for name, p in out[title].items():
            log(f"  {title:16s} {name:24s} price {p['price']:+.3f} ({p['low']:+.3f} to {p['high']:+.3f})")
    return out
