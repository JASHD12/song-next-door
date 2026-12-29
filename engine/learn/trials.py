"""python -m learn pretend: what the learning step can do and what it cannot, with pretend visitors (pretend.py). The numbers in docs/ML-PLAN.md, 9.7."""

from __future__ import annotations

from dataclasses import replace

import numpy as np

from . import MOST_PLACES
from .fit import held, learn, new_order, shown
from .gate import judge, prove
from .live import duel
from .pretend import NOTHING, World, collected, false_likes, likely, one_step, points, starts, taste, today, visits
from .votes import places

FRESH = 9_000_000  # seeds from here on were never used while the numbers in fit.py and the range in gate.py were chosen
EVEN = replace(NOTHING, place=0)
WORLDS = {
    "songs and pairs differ": World(),
    "only half as much": World(song=0.2, pair=0.2),
    "only pairs differ": World(song=0, pair=0.55),
}


def run(quick: bool = False, only: tuple[str, ...] = ()) -> None:
    """only: some of alarms, learning, engines and false. All of them if none is named"""
    from studies import website

    from .pools import pools_of

    shop, _ = website()
    pools = pools_of(shop)
    ids = np.array([s.id for s in shop.songs])
    kit = (pools, ids, places(pools, ids))
    few = 20 if quick else 1
    wanted = {"alarms": alarms, "learning": learning, "engines": engines, "false": false}
    print("PRETEND VISITORS. Their taste is made up. Points are likes in 100 ratings on the two cards that take part.\n", flush=True)

    for name in only or wanted:
        wanted[name](kit, few)


def alarms(kit: tuple, few: int) -> None:
    print("False alarms: nothing is better than today's order")
    for name, world, ratings, runs in (
        ("all songs equally good", EVEN, 20_000, 2000),
        ("all songs equally good", EVEN, 100_000, 600),
        ("today's order is right", NOTHING, 20_000, 600),
    ):
        runs //= few
        came = np.mean([one_step(world, *kit, ratings, FRESH + s).verdict.passed for s in range(runs)])
        print(f"  {name}, {ratings:,} ratings: {100 * came:.1f}% of {runs}", flush=True)
    runs = 1000 // few
    print(
        f"  six looks one after the other, 20,000 ratings apart: {100 * np.mean([looks(EVEN, kit, FRESH + 10_000 + s) for s in range(runs)]):.1f}% of {runs} had a false alarm",
        flush=True,
    )


def learning(kit: tuple, few: int) -> None:
    print("\nLearning: came in / worth of the new order / best possible in one step")
    for name, world in WORLDS.items():
        for ratings in (20_000, 50_000, 100_000, 200_000, 500_000):
            runs = 60 // few or 1
            out = [one_step(world, *kit, ratings, FRESH + 20_000 + s) for s in range(runs)]
            worth = [o.gain for o in out if o.verdict.passed]
            print(f"  {name}, {ratings:,}: {100 * len(worth) / runs:.0f}% / {np.mean([o.gain for o in out]):+.1f} / {np.mean([o.best for o in out]):+.1f}"
                  f"; worst that came in {min(worth, default=0):+.1f}", flush=True)  # fmt: skip


def engines(kit: tuple, few: int) -> None:
    print("\nRatings until a better engine that we already have is proved, in 80 of 100 cases")
    for lead in (1, 2, 5):
        world = scaled(kit, lead)
        print(
            f"  +{lead}: drawn cards {needed(lambda r, s, w=world: proved(w, kit, r, s), few)}, two engines on one page {needed(lambda r, s, w=world: dueled(w, kit, r, s), few)}",
            flush=True,
        )


def false(kit: tuple, few: int) -> None:
    print("\nFalse likes for one song, 50,000 honest ratings: how often it stands on the two cards afterwards")
    for name, kind in ATTACKS.items():
        runs = 80 // few
        got = np.array([attacked(kit, kind, FRESH + 30_000 + s) for s in range(runs)])
        there, over, most, gain = got[:, 0].mean(), got[:, 1].mean(), got[:, 2].max(), got[:, 3].mean()
        print(f"  {name}: {100 * there:.0f}% after the song it was aimed at, {100 * over:.0f}% over all its pools, {most:.0f} places at most, all visitors {gain:+.1f}", flush=True)


def looks(world: World, kit: tuple, seed: int, count: int = 6, each: int = 20_000) -> bool:
    pools, ids, place = kit
    rng = np.random.default_rng(seed)
    odds, now, columns = taste(world, pools, rng), today(pools), []
    for look in range(1, count + 1):
        fresh = visits(replace(world, days=28), pools, odds, each, rng)
        columns.append([fresh[0] + 28 * 24 * look, *fresh[1:]])
        votes = collected(pools, ids, place, columns)
        if judge(votes, pools, now).passed:
            return True
    return False


def scaled(kit: tuple, lead: float) -> World:
    """A world in which the best order is better by just so much."""
    low, high = 0.0, 1.0
    for _ in range(12):
        middle = (low + high) / 2
        world = World(song=middle, pair=middle)
        odds = taste(world, kit[0], np.random.default_rng(1))
        low, high = (middle, high) if points(world, kit[0], odds, new_order(odds, today(kit[0])), today(kit[0])) < lead else (low, middle)
    return World(song=high, pair=high)


def needed(passes, few: int) -> str:
    for ratings in (2_000, 5_000, 10_000, 20_000, 35_000, 50_000, 75_000, 100_000, 150_000, 200_000, 300_000, 500_000):
        if np.mean([passes(ratings, FRESH + 40_000 + s) for s in range(100 // min(few, 5))]) >= 0.8:
            return f"{ratings:,}"
    return "more than 500,000"


def proved(world: World, kit: tuple, ratings: int, seed: int) -> bool:
    pools, ids, place = kit
    rng = np.random.default_rng(seed)
    odds = taste(world, pools, rng)
    return prove(collected(pools, ids, place, [visits(world, pools, odds, ratings, rng)]), pools, new_order(odds, today(pools)), today(pools)).passed


def dueled(world: World, kit: tuple, ratings: int, seed: int) -> bool:
    """Half of the pages on which the two disagree show the first pick of each."""
    pools, *_ = kit
    rng = np.random.default_rng(seed)
    odds = taste(world, pools, rng)
    new = new_order(odds, today(pools))[:, 0]
    hour, part, start, _, card, _ = visits(world, pools, odds, ratings, rng)
    pair = (new[start] != 0) & (rng.random(len(hour)) < 0.5)
    rows = []
    for arm, rank in (("new", new[start]), ("today", np.zeros(len(start), int))):
        up = rng.random(len(hour)) < likely(world, odds[start, rank])
        rows += [(p, 0, 0, c, arm, 500, 1, int(u), 1) for p, c, u in zip(part[pair].tolist(), card[pair].tolist(), up[pair].tolist(), strict=True)]
    found = duel(rows, 1)
    return bool(found and found.low > 0)


ATTACKS = {
    "nobody": "none",
    "one address, 600 likes an hour for one day": "hour",
    "one address, 5 likes an hour for 30 days": "month",
    "many addresses, 5 an hour for 30 days in every pool that has the song": "many",
    "careful: as many skips for each of the five others, 90 days, one pool": "careful",
    "careful, in every pool that has the song": "careful many",
}


def attacked(kit: tuple, kind: str, seed: int, ratings: int = 50_000) -> tuple[float, float, float, float]:
    """(is the song on the two cards after the song it was aimed at, the same over all pools with it, most places won, what the step is worth for all)"""
    pools, ids, place = kit
    rng = np.random.default_rng(seed)
    world = World()
    start, rank = int(rng.choice(len(pools.starts), p=starts(world, pools))), int(rng.integers(2, 6))
    where = np.argwhere(pools.songs == pools.songs[start, rank])
    more = {
        "none": lambda: [],
        "hour": lambda: [false_likes(pools, start, rank, 1, 600, rng)],
        "month": lambda: [false_likes(pools, start, rank, 30, 5, rng)],
        "many": lambda: [false_likes(pools, int(a), int(b), 30, 5, rng) for a, b in where],
        "careful": lambda: [false_likes(pools, start, rank, 90, 1, rng, careful=True)],
        "careful many": lambda: [false_likes(pools, int(a), int(b), 90, 1, rng, careful=True) for a, b in where],
    }[kind]()
    honest = np.random.default_rng(seed + 1)
    odds = taste(world, pools, honest)
    votes = collected(pools, ids, place, [visits(world, pools, odds, ratings, honest), *more])
    now = today(pools)
    order = learn(votes, pools, now, held(votes, pools))
    on = shown(order)[where[:, 0], where[:, 1]]
    places_won = [int(b - list(order[a]).index(b)) for a, b in where]
    assert max(places_won) <= MOST_PLACES
    return shown(order)[start, rank], on.mean(), max(places_won), points(world, pools, odds, order, now)
