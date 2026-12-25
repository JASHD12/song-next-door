"""Taste on the device and learning together, on made-up data."""

from concurrent.futures.process import BrokenProcessPool
from dataclasses import replace

import numpy as np
import pytest
from small import made_up

from lab import device_data, device_model
from lab.device_data import Moments, Page, Traits
from lab.device_model import Together
from nextsong import evaluate, songs
from nextsong.rank import Shop, Song, picks, scores


def lists(people=6, each=30, seed=1):
    """Songs 0 to 39. Everybody likes the songs of the first column more than the engine thinks."""
    rng = np.random.default_rng(seed)
    n = people * each
    found = np.stack([rng.permutation(40)[:20] for _ in range(n)]).astype(np.int16)
    points = np.sort(rng.random((n, 20)).astype(np.float32), axis=1)[:, ::-1] + 0.01
    chance = points * np.where(found < 10, 4.0, 1.0)
    target = np.array([rng.choice(f, p=c / c.sum()) for f, c in zip(found, chance, strict=True)], np.int16)
    no = np.zeros(n, bool)
    m = Moments(np.repeat(np.arange(people), each), no, no, no, no, target, found, points, no)
    yes = np.stack([np.where(np.arange(40) < 10, 0, 1), 2 + np.arange(40) % 3], axis=1)
    return m, Traits(yes, ["a", "b", "c", "d", "e"], np.zeros(5, int))


def packed(m, t):
    return [device_model.pack(m.where(m.listener == who), t) for who in np.unique(m.listener)]


def test_epsilon_is_the_one_of_googles_library():
    """dp-accounting 0.7.0, PLDAccountant, NeighboringRelation.REPLACE_ONE, asked by hand on 25 December 2026."""
    for clip, noise, rounds, epsilon in ((1, 5, 10, 5.75948), (1, 20, 10, 1.19937), (0.5, 0.4, 5, 38.72551), (1, 1.5, 1, 6.12924), (2, 1, 20, 235.39638)):
        assert device_model.epsilon_of(2 * clip * rounds**0.5 / noise) == pytest.approx(epsilon, abs=1e-4)
        assert device_model.noise_of(epsilon, clip, rounds) == pytest.approx(noise, rel=1e-4)


def test_slope_and_bend_are_the_derivatives():
    m, t = lists(1)
    m.songs[3, 15:], m.points[3, 15:] = -1, 0  # a shorter list
    m.target[3] = m.songs[3, 2]
    x = packed(m, t)[0]
    w = np.random.default_rng(2).normal(0, 0.3, 6) + device_model.start_of(t)
    loss = lambda v: x.chances(v)[1]  # noqa: E731
    steps = np.eye(6) * 1e-5
    p = x.chances(w)[0]
    assert x.slope(w) == pytest.approx(np.array([(loss(w + s) - loss(w - s)) / 2e-5 for s in steps]), abs=1e-4)
    assert x.bend(p) == pytest.approx(np.array([(x.slope(w + s) - x.slope(w - s)) / 2e-5 for s in steps]), abs=1e-3)
    assert p.sum(axis=1) == pytest.approx(1)


def test_what_people_like_is_learned():
    m, t = lists()
    people, start = packed(m, t), device_model.start_of(t)
    w = device_model.learn(people, start, 1.0)
    assert w[0] - w[1] == pytest.approx(np.log(4), abs=0.5)
    assert np.abs(device_model.learn(people, start, 1e6) - start).max() < 0.01  # a strong pull keeps today's engine
    # Together without noise comes near to the same numbers as learning in one place.
    whole = device_model.learn(people, start, 1e-3, mean=True)
    apart = device_model.federated(people, start, Together(rounds=60, steps=1))
    assert (apart[0] - apart[1]) == pytest.approx(whole[0] - whole[1], abs=0.1)


def test_nobody_sends_more_than_the_limit_and_noise_gets_smaller_with_more_people():
    m, t = lists()
    people, start = packed(m, t), device_model.start_of(t)
    how = Together(rounds=1, clip=0.05)
    assert all(np.linalg.norm(device_model.change(x, start, how)) <= 0.05 + 1e-12 for x in people)
    plain = device_model.federated(people, start, how)
    off = [np.linalg.norm(device_model.federated(people, start, how, 1.0, seed=s, as_many=n) - plain) for n in (6, 600) for s in range(30)]
    assert np.mean(off[:30]) / np.mean(off[30:]) == pytest.approx(10, rel=1e-6)
    assert np.mean(off[:30]) == pytest.approx(1, rel=0.15)  # six numbers, six people: sqrt(6 / 6)


def test_surprise_is_the_loss_and_the_best_a_changes_no_pick():
    m, t = lists()
    people, start = packed(m, t), device_model.start_of(t)
    w = np.random.default_rng(5).normal(1, 0.2, 6)
    assert device_model.surprise(m, t, w).sum() == pytest.approx(sum(x.chances(w)[1] for x in people))
    m.target[0] = 99
    assert np.isnan(device_model.surprise(m, t, w)).tolist() == [True] + [False] * (len(m.target) - 1)
    same, page = device_model.only_a(people, start), Page(*(np.full(100, -1),) * 2, np.arange(100))
    assert (device_model.right(m, page, t, same) == device_model.right(m, page, t, start)).all()


def test_five_are_chosen_as_on_the_site():
    rng = np.random.default_rng(3)
    some = [Song(i, f"song {i % 45}", int(rng.integers(-1, 8)), (int(rng.integers(0, 9)),), 0, "hi") for i in range(60)]
    shop = Shop(some, {r: [(int(b), int(p), 0) for b, p in zip(rng.permutation(60)[:30], np.sort(rng.integers(1, 10**6, 30))[::-1], strict=True) if b != r] for r in range(60)})
    m, _ = lists(1, 300)
    m.songs, m.points = np.full((300, 100), -1, np.int16), np.zeros((300, 100), np.float32)
    want = []
    for i in range(300):
        visit = rng.permutation(60)[:3].tolist()
        found, gone = scores(shop, visit, []), {shop.base(r) for r in visit}
        best = [r for r in sorted(found, key=lambda r: (-found[r][0], r)) if shop.base(r) not in gone]
        m.songs[i, : len(best)], m.points[i, : len(best)] = best, [found[r][0] for r in best]
        m.target[i] = best[int(rng.integers(0, 12))]
        want.append(int(m.target[i]) in [p.row for p in picks(shop, visit)])
    page = Page(np.array([s.film for s in some]), np.array([s.singers[0] for s in some]), np.arange(60) % 45)
    t = Traits(np.zeros((60, 1), int), ["one"], np.zeros(1, int))
    assert any(want) and not all(want)
    assert device_model.right(m, page, t, device_model.start_of(t)).tolist() == want
    assert device_model.right(m, page, t, np.tile(device_model.start_of(t), (300, 1))).tolist() == want


@pytest.fixture
def small_order(lab):
    plays, facts = made_up()
    for i, f in enumerate(facts):
        f["sure_language"] = "wo" if f.pop("foreign") else "hi"
        f["year"] = 1995 + i % 30
    old = [np.full(len(plays.song), evaluate.TUNE - m) for m in (12, 7, 2)]
    plays = replace(plays, month=np.choose(plays.visit % 4, [*old, plays.month]))
    songs.save(plays, facts, lab / "data/order")
    from lab import data

    (lab / "data.json").write_text(data.json.dumps({"order": data.describe(lab / "data/order", {})}))
    return plays, facts


def test_nobody_is_known_to_the_engine_that_asks_them(small_order, monkeypatch):
    seen = []
    real = device_data.make_page

    def watch(plays, facts, split, foreign):
        seen.append(split)
        return real(plays, facts, split, foreign)

    monkeypatch.setattr(device_data, "make_page", watch)
    monkeypatch.setattr(device_data.limits, "guard", lambda: None)
    turns = [device_data.pickle.loads(b) for b in device_data._some("order", 40, 15, 60, [0, (1, 2)])]
    test, learning = turns[0].strangers, turns[1]
    assert not (seen[0].learners & seen[0].strangers).any() and not (seen[1].learners & seen[1].strangers).any()
    assert set(np.unique(test.listener)) <= set(np.flatnonzero(seen[0].strangers)) and len(test.listener) > 50
    assert set(np.unique(learning.listener)) <= set(np.flatnonzero(seen[1].strangers))
    assert seen[1].until == evaluate.TUNE - device_data.BEFORE and learning.late.any() and not learning.late.all()
    assert (learning.songs == learning.target[:, None]).any(axis=1).all()
    # Without taste the lists give today's picks.
    t = device_data.traits(device_data.facts_of("order"), turns[0].reach, turns[0].reach_before, {})
    assert (device_model.right(test, turns[0].page, t, device_model.start_of(t)) == test.today).mean() > 0.99


def test_columns_mean_the_same_in_learning_and_test():
    facts = [{"singers": [f"singer {i % 200}"], "year": 1960 + i % 60, "foreign": i % 3 == 0, "sure_language": "wo" if i % 3 == 0 else "hi"} for i in range(400)]
    old, new = np.arange(400.0), np.arange(400.0)[::-1]
    sound = {i: dict.fromkeys(device_data.SOUND, float(i)) for i in range(50)}
    a, b = (device_data.traits(facts, now, old, sound) for now in (old, new))
    assert a.names == b.names and len(a.names) == len(a.group) < 300
    known = [n.startswith("known") for n in a.names] + [False]
    same = [[x for x in row if not known[x]] for row in a.yes.tolist()], [[x for x in row if not known[x]] for row in b.yes.tolist()]
    assert same[0] == same[1] and a.yes.tolist() != b.yes.tolist()
    assert not any("danceability" in a.names[x] for x in a.yes[60] if x < a.none)  # no sound facts: no guess
    less = device_data.traits(facts, old, old, sound, ("sound",))
    assert len(a.names) - len(less.names) == 9


def test_a_stopped_worker_ends_the_run(small_order, monkeypatch):
    monkeypatch.setenv("LAB_MOST_GB", "0.001")
    with pytest.raises(BrokenProcessPool):
        device_data.collect("order", 40, 15, 60, log=lambda _: None)


@pytest.mark.parametrize("name", ["device", "federated"])
def test_the_experiments_run_from_start_to_end(small_order, name):
    from lab import experiments, runner

    e = experiments.every()[name]
    small = {"foreign": 40} | ({"people": [20], "epsilons": [10], "few epsilons": [10], "many": [1000], "times": 1} if name == "federated" else {})
    found = runner.run(replace(e, settings=e.settings | small), log=lambda _: None)
    assert found["least"] == 0.5 and found["numbers"]["Indian"]["listeners"] >= 20
    if name == "device":
        assert found["numbers"]["Indian: learning"]["same as today before learning"] > 99


def test_less_noise_means_more_rounds():
    from lab.experiments import federated

    assert [federated.plan(e, 560).rounds for e in (1, 3, 10, 30, 100)] == [1, 1, 3, 3, 10]
    assert federated.plan(10, 560).clip < federated.plan(30, 560).clip
    assert federated.plan(1, 1_000_000).rounds == 10
