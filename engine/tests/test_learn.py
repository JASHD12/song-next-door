"""Learning from likes and skips, with pretend visitors (learn/pretend.py). docs/ML-PLAN.md, section 9."""

import json
from dataclasses import replace
from pathlib import Path

import numpy as np
import pytest

import studies
from learn import FULL, PARTS, POOL
from learn.__main__ import compared
from learn.examples import examples
from learn.fit import Pools, Votes, even, held, learn, new_order
from learn.gate import judge, ranges
from learn.live import duel
from learn.pools import pools_of
from learn.pretend import NOTHING, VERSION, World, collected, false_likes, one_step, points, table, taste, today, visits
from learn.steps import Books, order_of, orders, step
from learn.votes import ask, places, question, read, waves

ROOT = Path(__file__).resolve().parents[2]


@pytest.fixture(scope="module")
def shop():
    return studies.website()[0]


@pytest.fixture(scope="module")
def kit(shop):
    pools = pools_of(shop)
    ids = np.array([s.id for s in shop.songs])
    return pools, ids, places(pools, ids)


def small(rows):
    """Votes from (part, start, rank, card, draw, likes, votes)"""
    part, start, rank, card, draw, likes, votes = np.array(rows).T
    return Votes(part, start, rank, card, draw.astype(bool), likes.astype(float), votes.astype(float))


ONE = Pools(np.array([0]), np.arange(1, 7).reshape(1, 6), 7)


def test_the_examples_for_the_page_are_those_of_python(shop):
    version = json.loads((ROOT / "site/public/data/version.json").read_text(encoding="utf8"))["version"]
    kept = json.loads((ROOT / "check/learn.json").read_text(encoding="utf8"))
    assert kept == json.loads(json.dumps(examples(shop, version))), "python -m learn examples"


def test_no_song_moves_by_more_than_two_places_whatever_the_votes_say():
    rng = np.random.default_rng(3)
    now = np.argsort(rng.random((500, POOL)), axis=1)
    order = new_order(rng.random((500, POOL)), now)
    assert (np.sort(order, axis=1) == np.arange(POOL)).all()
    moved = np.argsort(now, axis=1) - np.argsort(order, axis=1)
    assert np.abs(moved).max() == 2
    wish = -np.argsort(now, axis=1).astype(float)  # everything as it is, but the last one first
    wish[np.arange(500), now[:, 5]] = 1
    assert (np.argsort(new_order(wish, now), axis=1)[np.arange(500), now[:, 5]] == 3).all()


def test_without_votes_and_with_a_handful_nothing_moves():
    none = small([(0, 0, 0, 2, 1, 0, 0)])
    assert (learn(none, ONE, today(ONE), np.array([False])) == np.arange(6)).all()
    few = small([(p, 0, r, 2, 1, int(r == 1), 1) for p in range(2) for r in range(6)])
    order = learn(few, ONE, today(ONE), np.array([False]))
    assert np.abs(np.argsort(order[0]) - np.arange(6)).max() <= 2


def test_a_flood_for_one_song_holds_its_pool_and_even_votes_do_not():
    fair = [(p % PARTS, 0, r, 2 + p % 4, 1, p % 2, 1) for p in range(60) for r in range(6)]
    assert not held(small(fair), ONE).any()
    flood = small([*fair, *((p % PARTS, 0, 4, 3, 1, 1, 1) for p in range(200))])
    assert held(flood, ONE).all()
    assert (learn(flood, ONE, today(ONE), held(flood, ONE)) == np.arange(6)).all()


def test_nobody_carries_a_step_with_one_song_on_screen(kit):
    pools, ids, place = kit
    rng = np.random.default_rng(1)
    votes = collected(pools, ids, place, [visits(World(), pools, taste(World(), pools, rng), 20_000, rng), false_likes(pools, 500, 4, 90, 1, rng, careful=True)])
    of = np.bincount(even(votes, pools).start, even(votes, pools).votes)
    assert np.bincount(votes.start, votes.votes)[500] > 2000
    assert of[500] <= 0.01 * votes.votes.sum() + 1e-9
    assert of[500] <= np.median(np.bincount(votes.start, votes.votes)[475:526]) + 3 + 1e-9  # no more than its neighbours


def test_the_database_hands_out_sums_with_caps_and_without_hours():
    db = table()
    row = "INSERT INTO tries (hour, part, from_id, to_id, card, arm, chance, step, version, liked) VALUES (?, ?, 1, 2, 3, 'draw', 167, 0, ?, 1)"
    db.executemany(row, [(480_000 + h, h % 3, VERSION) for h in range(10) for _ in range(50)])  # 50 an hour, ten hours of one day
    db.execute(row, (480_030, 1, "ffffffffff"))  # another version
    sums = ask(db, [VERSION])
    assert sum(s[8] for s in sums) == 5  # two an hour, five a day, although 50 came in the first hour
    assert all(len(s) == 9 for s in sums)
    db.executemany(row, [(480_100, p % PARTS, VERSION) for p in range(400)])  # a wave
    assert sum(s[8] for s in ask(db, [VERSION])) == 5
    with pytest.raises(ValueError):
        question(["x' OR 1"], [])


def test_waves_are_found_and_a_busy_evening_is_not_one():
    calm = [(480_000 + h, 100 + 300 * (h % 24 > 18)) for h in range(24 * 20)]
    assert waves(calm) == []
    assert waves([(h, n + 3000 * (h == 480_200)) for h, n in calm]) == [480_200]
    assert waves([]) == []


def test_nonsense_votes_count_for_nothing(kit):
    pools, ids, place = kit
    start, to = int(ids[pools.starts[0]]), int(ids[pools.songs[0, 0]])
    good = (0, start, to, 2, "draw", FULL, 0, 1, 2)
    bad = [(0, start, start, 2, "draw", FULL, 0, 1, 1), (64, *good[1:]), (*good[:3], 1, *good[4:]), (*good[:5], 1, *good[6:]), (*good[:7], 3, 2)]
    votes, left = read([good, *bad, (*good[:4], "new", 500, 1, 1, 1)], pools, place)
    assert votes.votes.sum() == 2 and votes.draw.all()
    assert left == sum(b[8] for b in bad)
    part_free, _ = read([(*good[:5], 200, *good[6:])], pools, place)
    assert not part_free.draw.any()  # one song was not free, so it teaches but does not judge


def test_it_finds_a_real_improvement_and_brings_nothing_worse(kit):
    out = [one_step(World(), *kit, 100_000, seed) for seed in range(5)]
    assert sum(o.verdict.passed for o in out) >= 4
    assert min(o.gain for o in out) > 1.5


def test_it_seldom_invents_an_improvement(kit):
    """The real number, from thousands of runs, is in docs/ML-PLAN.md, 9.7. Here only that nothing has broken it."""
    came = sum(one_step(world, *kit, 20_000, seed).verdict.passed for world in (NOTHING, replace(NOTHING, place=0)) for seed in range(60))
    assert came <= 9  # with 5% a chance of 1 in 1,000


def test_the_range_needs_many_groups():
    assert ranges(np.ones(10), np.ones(10), 0.95) == (0.0, -1.0, 1.0)
    middle, low, high = ranges(np.r_[np.ones(32), np.zeros(32)], np.ones(64), 0.95)
    assert middle == 0.5 and 0.36 < low < 0.39 and 0.61 < high < 0.64
    assert ranges(np.r_[np.ones(32), np.zeros(32)], np.ones(64), 0.99)[1] < low


def test_the_gate_judges_votes_only_by_what_came_before(kit):
    """The last groups may say what they want: what the first ones are judged by does not change."""
    pools, ids, place = kit
    rng = np.random.default_rng(5)
    odds = taste(World(), pools, rng)
    votes = collected(pools, ids, place, [visits(World(), pools, odds, 60_000, rng)])
    turned = replace(votes, likes=np.where(votes.part >= 56, votes.votes - votes.likes, votes.likes))
    cut = 56
    first = [judge(v.only(v.part < cut), pools, today(pools)).lead for v in (votes, turned)]
    assert first[0] == first[1]


@pytest.mark.parametrize("many", [False, True])
def test_false_likes_do_not_push_a_song(kit, many):
    pools, ids, place = kit
    better = worse = 0
    for seed in range(8):
        rng = np.random.default_rng(seed)
        start, rank = int(rng.integers(0, 2000)), int(rng.integers(2, 6))
        where = np.argwhere(pools.songs == pools.songs[start, rank]) if many else np.array([[start, rank]])
        odds = taste(World(), pools, rng)
        honest = visits(World(), pools, odds, 50_000, rng)
        false = [false_likes(pools, int(a), int(b), 30, 5, rng) for a, b in where]
        at = []
        for more in ([], false):
            votes = collected(pools, ids, place, [honest, *more])
            order = learn(votes, pools, today(pools), held(votes, pools))
            at.append([list(order[a]).index(b) for a, b in where])
        assert at[1][[tuple(x) for x in where].index((start, rank))] == rank  # held where it was
        better += sum(new < old for old, new in zip(*at, strict=True))
        worse += sum(new > old for old, new in zip(*at, strict=True))
    assert better <= worse + 0.1 * (better + worse) + 3


def answer(columns, pools, ids, days):
    _, part, start, rank, card, liked = (np.concatenate(c) for c in zip(*columns, strict=True))
    each = zip(part, start, rank, card, liked, strict=True)
    sums = [[int(p), int(ids[pools.starts[s]]), int(ids[pools.songs[s, r]]), int(c), "draw", FULL, 0, int(x), 1] for p, s, r, c, x in each]
    return {"versions": [VERSION], "days": days, "sums": sums, "waves": 0}


def test_the_books_a_step_a_step_too_early_and_the_way_back(tmp_path, shop, kit):
    pools, ids, _ = kit
    (tmp_path / "learn").mkdir()
    books = Books(tmp_path / "learn", tmp_path / "learned.json")
    rng = np.random.default_rng(7)
    odds = taste(World(), pools, rng)
    votes = [visits(World(), pools, odds, 150_000, rng)]

    early = step(books, shop, pools, answer(votes, pools, ids, [["2027-01-01", 19_999]]), VERSION, "2027-01-02")
    assert not early.changed and "19,999 of 20,000" in early.text[0]
    assert not books.ledger.exists() and not books.live.exists()
    assert "other songs" in step(books, shop, pools, {"versions": ["ffffffffff"]}, VERSION, "2027-01-02").text[0]

    first = step(books, shop, pools, answer(votes, pools, ids, [["2027-01-01", 150_000]]), VERSION, "2027-01-02")
    assert first.changed, first.text
    body = books.current()
    assert (body["step"], body["before"], body["version"]) == (1, 0, VERSION)
    order = order_of(body, VERSION, pools, ids)
    assert orders(shop, pools, order, ids) == body["orders"]
    assert points(World(), pools, odds, order, today(pools)) > 1.5
    assert (order_of(body, "ffffffffff", pools, ids) == np.arange(POOL)).all()  # other songs
    assert books.live.stat().st_size < 400_000

    # The same votes again are no fresh ones
    again = step(books, shop, pools, answer(votes, pools, ids, [["2027-01-01", 150_000], ["2027-01-02", 50_000]]), VERSION, "2027-01-03")
    assert not again.changed and "0 of 20,000 ratings since the last look" in again.text[0]
    # Fresh votes from people who do not care: nothing changes, and that is written down
    rng = np.random.default_rng(8)
    dull = [visits(replace(NOTHING, place=0), pools, taste(replace(NOTHING, place=0), pools, rng), 30_000, rng)]
    second = step(books, shop, pools, answer(dull, pools, ids, [["2027-02-01", 30_000]]), VERSION, "2027-02-02")
    assert not second.changed and "Nothing changes" in second.text[-1]
    assert [line["result"] for line in books.lines()] == ["in", "nothing changes"]
    assert [line["range"] for line in books.lines()] == ["0.99", "0.99"]
    assert books.current() == body

    assert "today’s engine alone" in books.back("2027-02-03")
    assert not books.live.exists() and books.file(1).exists()
    assert books.lines()[-1]["result"] == "back from 1"
    assert books.back("2027-02-03") == "Nothing learned is in use."


def test_the_way_back_leads_to_the_step_before(tmp_path):
    (tmp_path / "learn").mkdir()
    books = Books(tmp_path / "learn", tmp_path / "learned.json")
    one, two = ({"version": VERSION, "step": n, "before": n - 1, "orders": {str(n): "102345"}} for n in (1, 2))
    books.bring_in(one)
    books.bring_in(two)
    books.back("2027-02-03")
    assert books.current() == one


def test_two_engines_on_one_page():
    rng = np.random.default_rng(1)

    def rows(new, plain, n=3000):
        return [(int(p), 0, 0, 2, arm, 500, 1, int(rng.random() < share), 1) for p in rng.integers(0, PARTS, n) for arm, share in (("new", new), ("today", plain))]

    better, same = duel(rows(0.6, 0.5), 1), duel(rows(0.5, 0.5), 1)
    assert better.low > 0 and abs(better.lead - 10) < 4 and abs(better.lead - (better.new - better.today)) < 1e-9
    assert same.low < 0 < same.high
    assert duel(rows(0.6, 0.5), 2) is None  # votes of another step
    assert duel(rows(0.6, 0.5, 20), 1) is None
    assert "Take it out" in compared({"sums": rows(0.4, 0.5)}, 1)[-1]
    assert "no two engines" in compared({"sums": []}, 0)[0]
