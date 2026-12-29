"""Does the engine know when it is right? (Plan C, step C4.)

What is tried
    1. Levels. The five picks have scores. Do higher scores mean "right more often", and can that become at most three levels
       in words? The levels are learned on May and June from one half of the listeners and tested on July with the other half,
       both ways round. Right means: the song really played next is among the five. Moments whose next song is not on the site
       count as wrong, because a visitor cannot know that either.
    2. Sets. "In 8 of 10 cases the next song is in this list": how long must the list be? Only moments whose next song is on
       the site, so the real numbers are worse. calibrate.conformal sets the length, three ways to make the list longer are compared.

The rule for "worth showing", written before the levels were tested, but after a first look at the averages of these months:
    a) the gate below passes, and
    b) the highest level beats the middle one in every group (language, fame) with at least 20 listeners, whole range above 0, and
    c) also where the album changes, because "the next song of the same album" is nothing that a visitor needs to be told.
If one of the three fails, the answer is "leave it out", and the check months stay closed.
"""

from __future__ import annotations

import itertools
import json

import numpy as np

from nextsong import extend
from nextsong.rank import UNIT, Shop, Song, picks
from nextsong.trial import per_listener, spread

from .. import calibrate, data, moments
from . import Experiment, Outcome, Room

SURE, UNSURE = 1 / 5, 1 / 12  # the levels: right in at least 1 of 5 cases, and in fewer than 1 of 12
LOW, MIDDLE, HIGH = range(3)
NAMES = ("low", "middle", "high")
FEW = 20
JUNE = 2026 * 12 + 5
PROMISES = (0.5, 0.8)
SIDES = {"Indian": False, "international": True}


def of_group(m: moments.Moments) -> dict[str, np.ndarray]:
    """The groups by language and by how well known the start song is."""
    out = {name: ~m.foreign & (m.language == code) for name, code in (("Hindi", "hi"), ("Punjabi", "pa"), ("Tamil", "ta"), ("Telugu", "te"), ("Malayalam", "ml"))}
    out |= {"International": m.foreign}
    for side, foreign in SIDES.items():
        edges = (0, 250, 1000, 10**9) if foreign else (0, 1000, 4000, 10**9)
        for a, b in itertools.pairwise(edges):
            name = f"{side} songs {a + 1} " + ("and later" if b == 10**9 else f"to {b}")
            out[name] = (m.foreign == foreign) & (m.place >= a) & (m.place < b)
    return out


def points(values: np.ndarray) -> dict:
    mean, low, high = (round(100 * x, 2) + 0.0 for x in spread(values))
    return {"share": mean, "low": low, "high": high, "listeners": len(values)}


def share(value: np.ndarray, m: moments.Moments, keep: np.ndarray) -> dict:
    """The average of all listeners in percent, with its range."""
    found = per_listener(value.astype(float), m, keep)[1]
    return points(found) if len(found) >= FEW else {"listeners": len(found)}


def lead(value: np.ndarray, m: moments.Moments, a: np.ndarray, b: np.ndarray) -> np.ndarray:
    """For each listener with moments in both: the average in a minus the average in b."""
    who_a, in_a = per_listener(value.astype(float), m, a, least=1)
    who_b, in_b = per_listener(value.astype(float), m, b, least=1)
    both = np.intersect1d(who_a, who_b)
    return in_a[np.searchsorted(who_a, both)] - in_b[np.searchsorted(who_b, both)]


class Levels:
    """What one half of the listeners teaches: signal -> share, for Indian and international start songs apart."""

    def __init__(self, m: moments.Moments) -> None:
        self.by = {f: calibrate.Rising(m.five[m.foreign == f], m.right[m.foreign == f], m.listener[m.foreign == f]) for f in (False, True)}
        # Today's page says "Often played with" at some of the five. Their number is the rival: what do the words tell already?
        self.words = {f: calibrate.Rising(m.played[m.foreign == f], m.right[m.foreign == f], m.listener[m.foreign == f]) for f in (False, True)}

    def say(self, signal: np.ndarray, foreign: np.ndarray, words: bool = False) -> np.ndarray:
        by = self.words if words else self.by
        return np.where(foreign, by[True](signal), by[False](signal))


def level(said: np.ndarray) -> np.ndarray:
    return np.where(said >= SURE, HIGH, np.where(said < UNSURE, LOW, MIDDLE))


def halves(learn: moments.Moments, test: moments.Moments, seed: int):
    """(teachers, tested) twice: nobody is tested with what they taught."""
    half = np.random.default_rng(seed).integers(0, 2, int(max(learn.listener.max(), test.listener.max())) + 1)
    for h in (0, 1):
        yield learn.where(half[learn.listener] == h), half[test.listener] != h


def levels(learn: moments.Moments, test: moments.Moments, seed: int) -> tuple[dict, dict[str, np.ndarray]]:
    said, words, opened = (np.zeros(len(test.listener)) for _ in range(3))
    first = {name: {} for name in SIDES}
    for turn, (teachers, mine) in enumerate(halves(learn, test, seed)):
        model = Levels(teachers)
        said[mine] = model.say(test.five, test.foreign)[mine]
        words[mine] = model.say(test.played, test.foreign, words=True)[mine]
        opened[mine] = model.say(test.first_said.sum(axis=1), test.foreign)[mine]
        for name, f in SIDES.items():
            first[name] |= {f"half {turn + 1} high from": round(100 * model.by[f].first(SURE), 2), f"half {turn + 1} low below": round(100 * model.by[f].first(UNSURE), 2)}
    right, at, change = test.right, level(said), ~test.same_film
    everything = np.ones(len(right), bool)
    out: dict = {"score from which a level begins": first}
    curve = calibrate.reliability(said, right, test.listener)
    out["reliability"] = {f"part {k + 1}": {"said": round(100 * c["said"], 2), "right": round(100 * c["right"], 2)} for k, c in enumerate(curve)}
    raw = calibrate.reliability(test.five, right, test.listener)
    out["distance between said and right"] = {"learned share": round(100 * calibrate.error(curve), 2), "plain score": round(100 * calibrate.error(raw), 2)}
    signals = {"score of the five": test.five, "their part of all points": test.five / np.maximum(test.whole, 1e-12), "often played with": test.played}
    out["a right guess has the higher signal"] = {
        f"{name} {side}{part}": round(100 * calibrate.ranks_right(x[keep], right[keep]), 1)
        for name, x in signals.items()
        for side, f in SIDES.items()
        for part, also in (("", everything), (" album changes", change))
        for keep in [(test.foreign == f) & also]
    }
    groups = {"all": everything, "album changes": change, "next song on the site": test.there} | of_group(test)
    for name, group in groups.items():
        out[f"right {name}"] = {NAMES[k]: share(right, test, group & (at == k)) | {"moments": round(100 * float((at[group] == k).mean()), 1)} for k in (LOW, MIDDLE, HIGH)}
        some = lead(right, test, group & (at == HIGH), group & (at == MIDDLE))
        out[f"high over middle {name}"] = points(some) if len(some) >= FEW else {"listeners": len(some)}
    now = level(opened)
    out["right on a page just opened"] = {NAMES[k]: share(test.first_hit >= 0, test, now == k) | {"moments": round(100 * float((now == k).mean()), 1)} for k in (LOW, MIDDLE, HIGH)}
    top = at == HIGH
    out["next song from the same album"] = {NAMES[k]: round(100 * float(test.same_film[at == k].mean()), 1) for k in (LOW, MIDDLE, HIGH) if (at == k).any()}
    wrong = {n: (p - right) ** 2 for n, p in (("score", said), ("words", words))}
    leads = {
        "score over todays words": per_listener(wrong["words"] - wrong["score"], test)[1],
        "high over middle": lead(right, test, top, at == MIDDLE),
        "middle over low": lead(right, test, at == MIDDLE, at == LOW),
        "high over middle when the album changes": lead(right, test, top & change, (at == MIDDLE) & change),
    }
    return out, leads


def sets(learn: moments.Moments, test: moments.Moments, seed: int, whole: dict[bool, int]) -> dict:
    """How long a list must be to keep a promise, and if it keeps it."""
    learn, test, out = learn.where(learn.there), test.where(test.there), {}
    for side, foreign in SIDES.items():
        some, them = learn.where(learn.foreign == foreign), test.where(test.foreign == foreign)
        all_ = np.ones(len(them.listener), bool)
        out[f"in the first songs {side}"] = {f"{n}": share((them.rank > 0) & (them.rank <= n), them, all_)["share"] for n in (5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000)}
        for promise in PROMISES:
            start = 0
            for w, (way, settings) in enumerate(moments.WAYS.items()):
                kept, long = np.zeros(len(all_), bool), np.zeros(len(all_))
                for teachers, mine in halves(some, them, seed):
                    at = calibrate.conformal(teachers.need[:, w], teachers.listener, promise)
                    if at >= settings:  # no setting keeps the promise: only the whole site would
                        kept[mine], long[mine] = True, whole[foreign]
                    else:
                        kept[mine] = them.need[mine, w] <= at
                        long[mine] = them.size[mine, start + int(at)]
                start += settings
                found = share(kept, them, all_)
                sizes = {"songs": round(float(np.average(long, weights=calibrate.shares(them.listener)))), "shortest tenth": round(float(np.quantile(long, 0.1)))}
                few = {f"moments with at most {n}": round(100 * float((long <= n).mean()), 1) for n in (20, 100)}
                out[f"{round(10 * promise)} of 10 {side} {way}"] = {"kept": found["share"], "low": found["low"], "high": found["high"]} | sizes | few
    promise, w = PROMISES[-1], 0
    of_learn, of_test = of_group(learn), of_group(test)
    for name, group in of_test.items():
        kept, long = np.zeros(len(group), bool), []
        if len(np.unique(test.listener[group])) < 2 * FEW:
            continue
        for teachers, mine in halves(learn.where(of_learn[name]), test, seed):
            at = calibrate.conformal(teachers.need[:, w], teachers.listener, promise)
            long.append(int(moments.LENGTHS[min(int(min(at, 10**6)), len(moments.LENGTHS) - 1)]))
            kept[mine] = test.need[mine, w] <= at
        found = share(kept, test, group)
        out[f"8 of 10 for {name}"] = {"kept": found.get("share"), "low": found.get("low"), "high": found.get("high"), "songs half 1": long[0], "songs half 2": long[1]}
    return out


def pages(learn: moments.Moments) -> dict:
    """How many song pages of today's site would carry which level. It reads the shipped lists, but tests nothing with them."""
    file = data.HOME / "site/public/data/version.json"
    if not file.exists():
        return {}
    body, shelves = extend.read(file.parent / json.loads(file.read_text(encoding="utf8"))["version"])
    songs = [Song(r[0], r[1], r[2], tuple(r[3]), r[4], r[5], bool(r[6])) for r in body["songs"]]
    row = {str(s.id): i for i, s in enumerate(songs)}
    shop = Shop(songs, {row[k]: [tuple(x) for x in v] for shelf in shelves.values() for k, v in shelf.items() if k in row})
    five = []
    for r in range(len(songs)):
        has = {b: p for b, p, _ in shop.next.get(r, ())}
        five.append(sum(has.get(p.row, 0) for p in picks(shop, [r])) / UNIT)
    foreign = np.array([s.language == "wo" for s in songs])
    at = level(Levels(learn).say(np.array(five), foreign))
    known = np.zeros(len(songs), bool)
    known[:1000] = True
    groups = {"Indian": ~foreign, "international": foreign, "the 1000 best known Indian": known}
    return {f"pages {name}": {NAMES[k]: int((at[g] == k).sum()) for k in (LOW, MIDDLE, HIGH)} for name, g in groups.items()}


def answer(m: moments.Moments, seed: int, songs: int, foreign: int) -> Outcome:
    learn, test = m.where(m.month <= JUNE), m.where(m.month > JUNE)
    more, leads = levels(learn, test, seed)
    groups = [k for k in of_group(test) if "share" in more[f"high over middle {k}"]]
    weak = [k for k in groups if not more[f"high over middle {k}"]["low"] > 0]
    change = more["high over middle album changes"]
    found = {"moments": len(test.listener), "listeners": len(np.unique(test.listener))} | more
    found |= sets(learn, test, seed, {False: songs, True: songs + foreign}) | pages(learn)
    found["worth showing"] = {"groups tested": len(groups), "groups without a clear lead": len(weak), "clear when the album changes": int(change.get("low", -1) > 0)}
    return Outcome(found, leads)


def run(room: Room) -> Outcome:
    s = room.settings
    return answer(moments.collect("world", s["songs"], s["foreign"], room.log), s["seed"], s["songs"], s["foreign"])


EXPERIMENT = Experiment(
    name="sure",
    family="how sure is the engine",
    question="Do the engine's scores tell when its five picks are right, clearly enough for levels in words?",
    data="world",
    gate=("score over todays words", "high over middle", "middle over low", "high over middle when the album changes"),
    run=run,
    settings={"songs": 12_000, "foreign": 2_000, "sure": "1 of 5", "unsure": "1 of 12", "seed": 3},
    tried=3,  # three signals were compared
)
