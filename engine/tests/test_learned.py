import numpy as np
import pytest
from scipy import sparse
from test_site import FACTS, history

from nextsong import learned
from nextsong.engine import Clues, Engine
from nextsong.language import CODES
from nextsong.learned import AT, ENGINE, PAGE, Learn, World, fit, guesses, in_place, learn, lessons, open_facts, open_language
from nextsong.score import Plays, Settings, listeners_per_song, pairs

MONTH = 2026 * 12


def song(n, singers, film="", year=0):
    return {"title": f"s{n}", "version": "", "singers": singers, "film": film, "film_sure": bool(film), "year": year, "listeners": 50}


def world(facts, plays, how=None):
    language = np.array([CODES.index(f.get("talk", "hi")) for f in facts])
    return World(facts, plays, np.arange(len(facts)), language, MONTH + 1, how or Learn(trust=1.0))


def test_the_fit_finds_the_weights_that_made_the_answers():
    rng = np.random.default_rng(0)
    song_, x = np.repeat(np.arange(400), 12), rng.normal(size=(4800, 3))
    truth = np.array([1.5, -0.7, 0.0])
    up = np.exp(x @ truth)
    right = up / np.bincount(song_, weights=up)[song_]
    assert np.allclose(fit(x, right, song_, np.ones(4800), 1e-6), truth, atol=1e-3)
    # A strong ridge pulls everything towards 0, and a song that counts nothing changes nothing.
    assert np.abs(fit(x, right, song_, np.ones(4800), 1e6)).max() < 0.01
    worth = np.where(song_ < 200, 1.0, 0.0)
    wrong = np.where(song_ < 200, right, 1 / 12)
    assert np.allclose(fit(x, wrong, song_, worth, 1e-6), truth, atol=1e-3)


def test_a_fact_that_hardly_ever_differs_gets_no_weight():
    song_, x = np.repeat(np.arange(3000), 2), np.zeros((6000, 2))
    x[::2, 0], x[:, 1] = 1, 5.0
    x[0, 1] = 5.05  # one pair of 6,000
    right = np.where(x[:, 0] > 0, 0.75, 0.25)
    assert np.allclose(fit(x, right, song_, np.ones(6000), 1e-6), [np.log(3), 0], atol=1e-3)


def test_facts_of_a_pair_by_hand():
    facts = [song(0, ["x", "pritam"], "f", 2020), song(1, ["x"], "f", 2023), song(2, ["y", "pritam"]), song(3, ["z"], year=2020) | {"talk": "ta"}]
    rows = [(p, p, s) for p in range(4) for s in (0, 2, 3)]
    who, visit, played = (np.array(v) for v in zip(*rows, strict=True))
    w = world(facts, Plays(who, visit, played, np.full(12, MONTH), np.full(12, -1), 4))
    [(k, b, x)] = list(w.ask(np.array([0])))
    line = {int(j): x[n] for n, j in enumerate(b)}
    assert set(k.tolist()) == {0} and sorted(line) == [1, 2, 3]  # never the song itself

    def of(j, name):
        return float(line[j][AT[name]])

    assert of(1, "same film") == of(1, "same main singer") == of(1, "shared singers") == 1 and of(1, "shared composers") == 0
    assert of(2, "same film") == of(2, "same main singer") == of(2, "shared singers") == 0 and of(2, "shared composers") == 1
    assert np.isclose(of(1, "years apart (3)"), np.exp(-1)) and of(2, "year not known") == 1 and of(2, "years apart (3)") == 0
    assert of(1, "same language") == 1 and of(3, "same language") == 0 and of(1, "language goes with it") == 0
    assert np.isclose(of(3, "place in the list"), -np.log(23))
    # Song 1 has no plays, so song 2 is the only helper of the same language that can lend. People play song 3 after it.
    assert of(3, "lent at all") == 1 and of(1, "lent at all") == 0


def test_a_song_without_any_plays_gets_the_list_of_a_similar_song():
    # 0, 1, 2 are often played together. Song 3 is new: same singer as song 0. Songs 4 to 9 have nothing to do with it.
    facts = [song(0, ["x"], year=2020), song(1, ["y"]), song(2, ["w"]), song(3, ["x"], year=2020), *(song(n, [f"q{n}"]) for n in range(4, 10))]
    rows = [(p, 2 * p, s) for p in range(12) for s in (0, 1, 2)] + [(p, 2 * p + 1, s) for p in range(12) for s in (4 + p % 6, 4 + (p + 1) % 6)]
    who, visit, played = (np.array(v) for v in zip(*sorted(rows), strict=True))
    plays = Plays(who, visit, played, np.full(len(rows), MONTH), np.full(len(rows), -1), 10)
    how = Learn(trust=1.0, helpers=1)
    language = np.full(10, CODES.index("hi"))
    model = learn(lessons(facts, plays, np.arange(10), language, MONTH + 1, how), ENGINE, 1.0)
    ask = np.array([3])
    guess = in_place(guesses(world(facts, plays, how), model, ask), ask).toarray()
    assert np.isclose(guess[3].sum(), 1) and guess[3, 3] == 0 and guess.shape == (10, 10) and (guess[[0, 1, 2]] == 0).all()
    # Song 0 lends its list, which holds 1 and 2. That song 0 fits as well cannot be learned here: no two songs share a singer.
    assert set(np.argsort(-guess[3])[:2].tolist()) == {1, 2} and guess[3, [1, 2]].min() > 2 * guess[3, 4:].max()


def test_the_engine_with_todays_parts_as_its_guess_gives_todays_scores():
    plays, facts = history(), [dict(f) for f in FACTS]
    w, _ = pairs(plays, Settings())
    reach = listeners_per_song(plays)
    engine = Engine(plays, facts, w, reach, reach, np.full(5, CODES.index("hi")), len(CODES))
    c, ask = Clues(), sparse.csr_array(np.array([[1, 0, 0, 0, 0], [0, 0.7, 1, 0, 0], [0, 0, 0, 1, 0]], np.float32))
    today = engine.score(ask, c).toarray()
    shelves = c.film * (engine.films @ engine.film_shelf) + c.singer * (engine.follow @ engine.singer_shelf) + c.talk * (engine.talk @ engine.talk_shelf)
    assert np.allclose(engine.learn(shelves).score(ask, c).toarray(), today, rtol=1e-5)
    # Only song 0 has a learned guess now: the other rows keep the shelves.
    only = sparse.csr_array(np.eye(5, k=1)[[0, 0, 0, 0, 0]] * np.array([[1], [0], [0], [0], [0]]))
    mixed = engine.learn(only).score(ask, c).toarray()
    assert np.allclose(mixed[1:], today[1:], rtol=1e-5) and not np.allclose(mixed[0], today[0])


def test_nothing_from_apple_gets_into_the_learning():
    ours = [{"title": "a", "version": "", "singers": ["x"], "listeners": 9, "film": "Apple says so", "film_sure": True, "year": 1999, "apple": 7, "sure_language": "ta"}]
    [clean] = open_facts(ours, [{"film": "f", "film_sure": False, "year": 2001}])
    assert clean == {"title": "a", "version": "", "singers": ["x"], "listeners": 9, "film": "f", "film_sure": False, "year": 2001}
    near = sparse.csr_array((1, 1))
    assert CODES[open_language([clean], near, {"x": "pa"})[0]] == "pa"
    with pytest.raises(ValueError, match="Apple"):
        open_language(ours, near, {"x": "pa"})
    with pytest.raises(ValueError, match="2 open facts for 1 songs"):
        open_facts(ours, [clean, clean])


def test_the_page_knows_less_than_the_engine():
    assert set(PAGE) < set(learned.FACTS) and not set(PAGE) & set(learned.SITE_ONLY)
    assert "place in the list" in PAGE and "place in the list" not in ENGINE


def test_weights_only_add_what_the_base_does_not_say_yet():
    rng = np.random.default_rng(1)
    x = rng.integers(0, 2, (40_000, 2)).astype(float)
    song, worth = np.repeat(np.arange(4000), 10), np.ones(40_000)
    up = np.exp(x @ [1.0, 0.5])
    right = up / np.repeat(np.add.reduceat(up, np.arange(0, 40_000, 10)), 10)
    assert np.allclose(fit(x[:, 1:], right, song, worth, 1e-6, base=x[:, 0]), [0.5], atol=1e-3)
