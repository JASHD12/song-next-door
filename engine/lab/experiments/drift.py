"""How fast does the engine get old, and what tells it? (Plan C, step C4.)

What is tried
    1. Aging. For every month since August 2024 an engine is made from the plays before it, with its own choice of songs. Old and
       new engines guess the same moments of strangers. Lost: the new engine's share of right guesses minus the old one's.
    2. Why. A new engine also had more plays to learn from, because the data grows. So the old engine is compared once more with
       a new one that got only as many plays as the old one had.
    3. Alarms. Three signs that need no strangers and no picks: the age of the lists, the rise of plays that the list does not
       know, the change of the languages (listed.py). When does each say "make the lists again", and is it right?

An old engine is one that lost at least half a point, whole range above 0. Half a point is what docs/ML-PLAN.md asked of an
improvement before it may ship. The limits are chosen on the months of 2025 and before: the lowest one that calls at most 1 of
10 good engines old. They are tested on January to July 2026. Luck is counted apart: two halves of the same month's listeners cannot
have drifted apart. A limit that 1 of 20 such pairs of halves reaches is raised until they do not.

No idea is judged here, so there is no gate, and the check months stay closed.
"""

from __future__ import annotations

import tempfile
from pathlib import Path

import numpy as np

from nextsong import evaluate
from nextsong.trial import spread

from .. import aging, listed
from . import Experiment, Outcome, Room

TURN, MADE, MONTH, WHO, MOMENTS, HIT, BOTH, FRESH, FRESH_THERE = range(9)
OLD = 0.005
FALSE = 0.1  # the most false alarms on the months where the limits are chosen
FEW = 20
SIGNS = ("months", "unknown", "languages")
NEWEST = tuple(range(evaluate.TEST - 3, evaluate.TEST))  # May to July 2026


def name(month: int) -> str:
    return f"{month // 12}-{month % 12 + 1:02d}"


def each(rows: np.ndarray, top: np.ndarray, below: np.ndarray, least: int = 3) -> np.ndarray:
    """For each listener the sum of `top` divided by the sum of `below`."""
    _, back = np.unique(rows[:, WHO], return_inverse=True)
    n = np.bincount(back, weights=below)
    return np.bincount(back, weights=top)[n >= least] / n[n >= least]


def points(values: np.ndarray) -> dict:
    if len(values) < FEW:
        return {"listeners": len(values)}
    mean, low, high = (round(100 * x, 2) + 0.0 for x in spread(values))
    return {"points": mean, "low": low, "high": high, "listeners": len(values)}


def lost(rows: np.ndarray, both: bool = False) -> np.ndarray:
    """New minus old. both: only moments whose two songs are on the old list, so new songs play no part."""
    if both:
        return each(rows, rows[:, FRESH_THERE] - rows[:, HIT], rows[:, BOTH])
    return each(rows, rows[:, FRESH] - rows[:, HIT], rows[:, MOMENTS])


def ages(rows: np.ndarray, months: tuple[int, ...]) -> dict:
    out = {}
    age = rows[:, MONTH] - rows[:, MADE]
    here = np.isin(rows[:, MONTH], months)
    for a in np.unique(age[here]).astype(int):
        some = rows[here & (age == a)]
        out[f"{a} months old"] = {
            "right": points(each(some, some[:, HIT], some[:, MOMENTS]))["points"],
            **{"lost " + k if k == "points" else k: v for k, v in points(lost(some)).items()},
            "lost because a song is missing": points(each(some, some[:, FRESH] - some[:, FRESH_THERE], some[:, MOMENTS])).get("points"),
            "lost on its own songs": points(lost(some, True)).get("points"),
            "both songs on the list": points(each(some, some[:, BOTH], some[:, MOMENTS]))["points"],
        }
    return out


class Signs:
    """The three signs for every engine and month."""

    def __init__(self, drift: list[tuple]) -> None:
        self.by: dict[tuple[int, int], list] = {}
        for _, made, month, *found in drift:
            self.by.setdefault((made, month), []).append(found)
        self.by = {k: [np.concatenate(x) for x in zip(*v, strict=True)] for k, v in self.by.items()}

    def differ(self, a: list[np.ndarray], b: list[np.ndarray]) -> tuple[float, float]:
        """(points of unknown songs, share of plays that changed the language), from b to a"""
        return 100 * float(a[1].mean() - b[1].mean()), 100 * listed.distance(listed.mix(a[2]), listed.mix(b[2]))

    def of(self, made: int, month: int) -> dict[str, float]:
        """The base is the first month after the engine was made, because the report on GitHub can only look at new lists, too."""
        unknown, languages = self.differ(self.by[made, month], self.by[made, made])
        return {"months": month - made, "unknown": unknown, "languages": languages}

    def luck(self, months: list[int], rounds: int = 200) -> dict[str, np.ndarray]:
        """What differs between two halves of one month's listeners, again and again."""
        rng, found = np.random.default_rng(4), []
        for month in months:
            here = self.by[month, month]
            for _ in range(rounds):
                half = rng.random(len(here[0])) < 0.5
                found.append(self.differ([x[half] for x in here], [x[~half] for x in here]))
        unknown, languages = np.array(found).T
        return {"unknown": unknown, "languages": languages}


def limit(sign: np.ndarray, old: np.ndarray) -> float:
    """The lowest limit that calls at most FALSE of the good engines old."""
    for x in np.unique(sign):
        if (sign[~old] >= x).mean() <= FALSE:
            return float(x)
    return float(np.nextafter(sign.max(), np.inf))


def alarms(rows: np.ndarray, signs: Signs) -> dict:
    pairs = []
    for made, month in sorted(signs.by):
        if month > made and (some := rows[(rows[:, MADE] == made) & (rows[:, MONTH] == month)]).size:
            mean, low, _ = spread(lost(some))
            pairs.append((month, mean >= OLD and low > 0, *(signs.of(made, month)[s] for s in SIGNS)))
    table = np.array(pairs, float)
    late, old = table[:, 0] >= 2026 * 12, table[:, 1] > 0
    limits = {s: limit(table[~late, 2 + i], old[~late]) for i, s in enumerate(SIGNS)}
    halves = {k: signs.luck(sorted(set(table[here, 0].astype(int)))) for k, here in (("before", ~late), ("2026", late))}
    for s, x in halves["before"].items():  # a limit that luck alone reaches more often than 1 time in 20 is none
        limits[s] = max(limits[s], float(np.quantile(x, 0.95)))
    limits = {s: int(v) if s == "months" else float(np.ceil(10 * v) / 10) for s, v in limits.items()}  # never below what was chosen
    out: dict = {"limits": limits}
    loud = {s: table[:, 2 + i] >= limits[s] for i, s in enumerate(SIGNS)}
    loud["any of the three"] = np.any(list(loud.values()), axis=0)
    loud["unknown or languages"] = loud["unknown"] | loud["languages"]
    for period, here in (("2025 and before", ~late), ("2026", late)):
        out[f"engines and months {period}"] = {"old": int((here & old).sum()), "still good": int((here & ~old).sum())}
        for s, call in loud.items():
            out[f"alarm {s} {period}"] = {
                "old found": int((here & old & call).sum()),
                "old missed": int((here & old & ~call).sum()),
                "false alarms": int((here & ~old & call).sum()),
            }
    out["percent set off by luck in 2026"] = {s: round(100 * float((x >= limits[s]).mean()), 1) for s, x in halves["2026"].items()}
    return out


def answer(rows: np.ndarray, little: np.ndarray, drift: list[tuple], foreign: np.ndarray) -> Outcome:
    signs, months = Signs(drift), sorted(set(rows[:, MONTH].astype(int)))
    before = tuple(m for m in months if m not in NEWEST)
    out: dict = {}
    for m in months:
        some = rows[(rows[:, MADE] == m) & (rows[:, MONTH] == m)]
        base = signs.by[m, m]
        out[f"new engine in {name(m)}"] = {
            "right": points(each(some, some[:, HIT], some[:, MOMENTS]))["points"],
            "both songs on the list": points(each(some, some[:, BOTH], some[:, MOMENTS]))["points"],
            "plays of unknown songs": round(100 * float(base[1].mean()), 2),
            "listeners": len(np.unique(some[:, WHO])),
        }
    for period, some in (("May to July 2026", NEWEST), ("before May 2026", before)):
        out |= {f"{period}: {k}": v for k, v in ages(rows, some).items()}
    out |= {f"International May 2026: {k}": v for k, v in ages(foreign, NEWEST[:1]).items()}
    for a in sorted(set((little[:, MONTH] - little[:, MADE]).astype(int))):
        some = little[little[:, MONTH] - little[:, MADE] == a]
        old = rows[(rows[:, MONTH] - rows[:, MADE] == a) & np.isin(rows[:, MONTH], NEWEST)]
        out[f"Lost through age alone: {a} months"] = by_age_alone(some, old)
    for made in (evaluate.TEST - 12, evaluate.TEST - 6):
        for month in range(made + 1, evaluate.TEST):
            found = signs.of(made, month)
            out[f"signs for lists of {name(made)} in {name(month)}"] = {k: round(v, 2) for k, v in found.items()}
    return Outcome(out | alarms(rows, signs), {})


def by_age_alone(small: np.ndarray, old: np.ndarray) -> dict:
    """A new engine with as few plays as the old one had, minus the old one."""
    order = [x[np.lexsort((x[:, WHO], x[:, MONTH]))] for x in (small, old)]
    if not (order[0][:, [MONTH, WHO, MOMENTS]] == order[1][:, [MONTH, WHO, MOMENTS]]).all():
        raise ValueError("the two engines did not take the same moments")
    return points(each(order[0], order[0][:, HIT] - order[1][:, HIT], order[0][:, MOMENTS]))


def run(room: Room) -> Outcome:
    s, end = room.settings, evaluate.TEST
    may, made = NEWEST[0], tuple(NEWEST[0] - a for a in s["international ages"])
    with tempfile.TemporaryDirectory() as folder:
        rows, little, drift = aging.alone(aging._indian, "world", end - s["months"], end, s["oldest"], s["songs"], tuple(s["small"]), made, Path(folder))
        room.log("Indian songs are done")
        foreign = aging.alone(aging._foreign, "world", may, made, s["songs"], s["foreign"], Path(folder))
    room.log("international songs are done")
    return answer(rows, little, drift, foreign)


EXPERIMENT = Experiment(
    name="drift",
    family="how fast the engine gets old",
    question="How much worse is an old engine than a new one, and which sign tells it?",
    data="world",
    gate=(),
    run=run,
    settings={
        "months": 24,
        "oldest": 12,
        "songs": 12_000,
        "foreign": 2_000,
        "small": [3, 6, 12],
        "international ages": [0, 1, 3, 6, 12],
        "false alarms": "1 of 10",
        "old": "half a point",
    },
    tried=1,
)
