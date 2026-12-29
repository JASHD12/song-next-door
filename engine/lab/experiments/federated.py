"""How much does privacy cost when many devices learn the shared numbers together? A SIMULATION with public listeners.

Nothing of this runs on any device. The learners of each turn play the devices: each one computes its change on its own plays,
cuts it, adds noise and "sends" it (device_model.py, with the sources of the sums). Epsilon counts for all plays of a person and
for all rounds together, delta is 1e-5. As a rule of thumb 1 is strong and 10 is weak; from 30 on it promises next to nothing.

    shared      the shared numbers alone, for a person who has no plays yet
    then own    the device goes on from them with its own plays, which stay there

Three kinds of points:
    N people       the changes and the noise of N real listeners
    as N people    the noise as it would be with N, but the changes of the real ones: an EXTRAPOLATION. The noise is exact. That more
                   people also differ more, and teach more, is missing
    noise once     noise is added only once to the sum of all changes. That needs a protocol in which the server sees only the sum
                   (secure aggregation, https://eprint.iacr.org/2017/281). It is another promise, because one must trust it

"surprise" is a finer measure than the picks: how little chance the model gave to the song that was really played, as an average
logarithm, less is better. Today's engine never promised chances, so the fair rival there is "today with the best a".

Rounds and clip follow the strength of the noise, see `plan`. They were chosen on the months before May, like the settings of
device.py. A real site could not try them out for nothing: each trial would cost privacy too.

The gate, written before the first look: with epsilon 10 and everybody we have, the shared numbers alone are at least 0.5 points
better than today after an Indian song, whole corrected range above 0. If not, learning together privately is not worth it here.
"""

from __future__ import annotations

import numpy as np

from nextsong.trial import per_listener

from .. import device_data, device_model, device_study, limits
from ..device_model import Together
from . import Experiment, Outcome, Room

TODAY, OWN, CENTRAL = "today", "own device", "learned centrally"
MAIN, CHANGE, NEW = "Indian", "Indian: album changes", "Indian: never played before"
EPSILONS, PEOPLE = (1, 3, 10, 30, 100), (100, 200, 400)
MANY, FEW_EPSILONS = (2_382, 10_000, 100_000, 1_000_000), (1, 3, 10)
# How strong is what a round of all people says against the noise: mu * sqrt(people). The settings that were best with 560 people
# at epsilon 100, 30, 10 and 3 hold down to the middle between that strength and the next.
CHOSEN = ((100, Together(10, 5, 1.0, 0.5)), (30, Together(3, 5, 1.0, 0.5)), (10, Together(3, 5, 1.0, 0.25)), (3, Together(1, 5, 1.0, 0.25)))
TRIED_WITH = 560


def plan(epsilon: float, people: float) -> Together:
    strength = device_model.mu_of(epsilon) * people**0.5
    each = [device_model.mu_of(e) * TRIED_WITH**0.5 for e, _ in CHOSEN]
    for k in range(len(CHOSEN) - 1):
        if strength >= (each[k] * each[k + 1]) ** 0.5:
            return CHOSEN[k][1]
    return CHOSEN[-1][1]


def points(s: dict) -> dict[str, tuple[int, float, float]]:
    """name -> (people who teach, 0 = all; epsilon, 0 = no noise; people for the noise, 0 = those who teach, -1 = noise once)"""
    out = {}
    for n in (*s["people"], 0):
        who = f"{n} people" if n else "all people"
        out[f"{who} no noise"] = (n, 0, 0)
        out |= {f"{who} epsilon {e}": (n, e, 0) for e in s["epsilons"]}
    out |= {f"as {n} people epsilon {e}": (0, e, n) for n in s["many"] for e in s["few epsilons"]}
    return out | {f"noise once epsilon {e}": (0, e, -1) for e in s["few epsilons"]}


def shared(t: device_study.Turn, people: int, epsilon: float, noise_of: float, seed: int) -> np.ndarray:
    order = np.random.default_rng([seed, t.k]).permutation(len(t.learners))
    some = [t.learners[i] for i in order[: people or None]]
    count = len(some) if noise_of == 0 else len(some) ** 2 if noise_of < 0 else int(noise_of)
    if not epsilon:
        return device_model.federated(some, t.start, CHOSEN[0][1])
    how = plan(epsilon, count)
    noise = device_model.noise_of(epsilon, how.clip, how.rounds)
    return device_model.federated(some, t.start, how, noise, seed=1000 * seed + t.k, as_many=count)


def run(room: Room) -> Outcome:
    s = room.settings
    all_ = device_data.collect(EXPERIMENT.data, s["foreign"], s["most"], s["test"], room.log)
    turns = [device_study.Turn(all_, k, foreign=False) for k in range(5)]
    found: list[dict] = []
    loss: dict[str, list[np.ndarray]] = {}
    for t in turns:
        out = {TODAY: t.test.today.astype(float), OWN: t.right(t.start, s["ridge own"]).astype(float)}
        central = device_model.learn(t.learners, t.start, s["ridge central"], mean=True)
        out |= {CENTRAL: t.right(central).astype(float), f"{CENTRAL} then own": t.right(central, s["ridge after"]).astype(float)}
        plain = device_model.federated(t.learners, t.start, Together(CHOSEN[0][1].rounds, CHOSEN[0][1].steps, CHOSEN[0][1].pace))
        out |= {"all people no limit": t.right(plain).astype(float), "all people no limit then own": t.right(plain, s["ridge after"]).astype(float)}
        same = device_model.only_a(t.learners, t.start)
        for name, w in ((TODAY, t.start), (f"{TODAY} with the best a", same), (CENTRAL, central), ("all people no limit", plain)):
            loss.setdefault(name, []).append(device_model.surprise(t.test, t.test_traits, w))
        for name, (people, epsilon, noise_of) in points(s).items():
            again = range(1 if not epsilon and not people else s["times"])  # by chance: who teaches, and the noise
            ws = [shared(t, people, epsilon, noise_of, seed) for seed in again]
            loss.setdefault(name, []).append(np.mean([device_model.surprise(t.test, t.test_traits, w) for w in ws], axis=0))
            out[name] = np.mean([t.right(w) for w in ws], axis=0)
            out[f"{name} then own"] = np.mean([t.right(w, s["ridge after"]) for w in ws], axis=0)
        found.append(out)
        room.log(f"turn {t.k + 1} of 5")
        limits.free()
    sheet = device_study.sheet(turns, found)
    numbers = {"learners in a turn": {"fewest": min(len(t.learners) for t in turns), "most": max(len(t.learners) for t in turns)}}
    numbers["numbers that a device sends in a round"] = {"count": len(turns[0].start)}
    for e in s["epsilons"]:
        how = plan(e, len(turns[0].learners))
        sigma = device_model.noise_of(e, how.clip, how.rounds)
        again = device_model.epsilon_of(2 * how.clip * how.rounds**0.5 / sigma)
        numbers[f"plan for all people epsilon {e}"] = {"rounds": how.rounds, "clip": how.clip, "noise on each number": round(sigma, 4), "epsilon again": round(again, 3)}
    numbers |= sheet.numbers(TODAY, [MAIN, CHANGE, NEW])
    numbers["surprise"] = {}
    for name, some in loss.items():
        value = np.concatenate(some)
        numbers["surprise"][name] = round(float(per_listener(value, sheet.moments, ~np.isnan(value))[1].mean()), 4)
    return Outcome(numbers, sheet.leads(MAIN, TODAY) | sheet.leads(NEW, TODAY))


EXPERIMENT = Experiment(
    name="federated",
    family="privacy against quality",
    question="How much better do picks get when many devices learn together, and how much of it does privacy cost?",
    data="order",
    gate=(f"{MAIN}: all people epsilon 10 over {TODAY}",),
    least=0.5,
    run=run,
    settings={
        "foreign": 2000, "most": 50, "test": 60, "ridge own": 20, "ridge central": 10, "ridge after": 10, "times": 3,
        "epsilons": list(EPSILONS), "people": list(PEOPLE), "many": list(MANY), "few epsilons": list(FEW_EPSILONS),
        "chosen": [[e, h.rounds, h.steps, h.pace, h.clip] for e, h in CHOSEN], "delta": device_model.DELTA,
    },
    tried=43,  # 24 points with real people, 12 as with more, 3 with noise once, and the four they are compared with
)  # fmt: skip
