"""The sequence model and the vectors for new songs, on made-up data. What needs PyTorch is left out where it is not installed."""

from __future__ import annotations

from dataclasses import replace

import numpy as np
import pytest

from lab import data, experiments, new_songs, runner, seq_data, seq_exam
from lab.seq_data import Sequences, sequences, unpacked
from nextsong import evaluate
from nextsong.score import Plays

PAGE = {"songs": 300, "foreign": 40, "least": 10}
SHAPE = {"size": 16, "blocks": 1, "heads": 2, "dropout": 0.0, "wide": 2.0, "longest": 8}
TRAINING = {"epochs": 3, "rate": 0.01, "batch": 256, "wrong": 30, "even": 0.5, "each": 500, "warm": 1.0}


def few(visits: list[list[int]]) -> Sequences:
    return Sequences(np.array([s for v in visits for s in v]), np.r_[0, np.cumsum([len(v) for v in visits])], np.arange(len(visits)), np.zeros(len(visits), int))


def test_visits_keep_only_the_songs_of_the_page():
    song = np.array([0, 1, 0, 2, 3, 4, 1])
    plays = Plays(np.array([0, 0, 0, 0, 0, 1, 1]), np.array([0, 0, 0, 0, 1, 2, 2]), song, np.full(7, 5), np.full(7, -1), 5)
    s = sequences(plays, np.array([10, -1, 12, 13, 14]))
    assert unpacked(s) == [[10, 12]] and s.listener.tolist() == [0]  # 0 1 0 without song 1 is one play


def test_the_practice_never_touches_strangers_or_the_tuning_months():
    turn = evaluate.tuning_splits(500)[0]
    p, part = seq_data.practice_split(turn), seq_data.practice_split(turn, 0.3)
    assert not (p.strangers & turn.strangers).any() and not (p.learners & (turn.strangers | p.strangers)).any()
    assert p.end == evaluate.TUNE and p.until < p.end
    assert (part.learners <= p.learners).all() and 0 < part.learners.sum() < 0.5 * p.learners.sum() and (part.strangers == p.strangers).all()


def test_mixing():
    a, b = {1: 0.5, 2: 0.5}, {2: 1.0}
    assert seq_exam.mixed(a, b, 0) == a and seq_exam.mixed(a, b, 1) == b
    assert seq_exam.mixed(a, b, 0.5) == {1: 0.25, 2: 0.75}
    assert seq_exam.shares_of({1: 3, 2: 1, 3: 1}, 2) == {1: 0.75, 2: 0.25}


def test_the_share_for_a_turn_comes_from_the_other_turns():
    """In turn 0 a share of 1 is always right, in the others a share of 0. Turn 0 must not profit from its own answers."""

    def turn(who: int, best: int) -> seq_exam.Turn:
        hit = np.zeros((len(seq_exam.SHARES), 12), bool)
        hit[best] = True
        people = np.repeat(np.arange(4), 3) + who
        return seq_exam.Turn(people, np.zeros(12, bool), np.zeros(12, bool), {seq_exam.ENGINE: np.zeros(12, bool), "model": hit})

    all_, chosen = seq_exam.together([turn(0, -1), turn(10, 0), turn(20, 0)], ["model"])
    assert chosen["model"][0] == 0.0 and not all_.hits["model and engine"][:12].any()


@pytest.fixture
def made(lab, monkeypatch):
    monkeypatch.setenv("LAB_SEQ", str(lab / "seq"))
    return seq_data.make("world", "1", str(lab / "site/public/data/small/songs.json"), PAGE, log=lambda _: None)


def test_a_turn_holds_nothing_of_its_strangers(made):
    heard = data.load("world")
    split = heard.splits()[0]
    assert split.learners[made.train.listener].all() and (made.train.month < split.until).all()
    assert split.strangers[made.moments.listener].all() and 0 < made.indian < len(made.shop.songs)
    turn = seq_exam.exam(made, {})
    assert set(turn.hits) == {seq_exam.ENGINE, seq_exam.KNN, seq_exam.VISITS, seq_exam.ARTIST, seq_exam.CONTROL}
    assert turn.hits[seq_exam.ENGINE].mean() > 0.05


def test_pieces_cover_every_step_once():
    M = pytest.importorskip("lab.seq_model", exc_type=ImportError)
    s = few([[1, 2], list(range(9)), list(range(10))])
    first, size, who = M.pieces(s, 4)
    steps = [(a + i, a + i + 1) for a, n in zip(first.tolist(), size.tolist(), strict=True) for i in range(n - 1)]
    assert len(steps) == len(set(steps)) == 1 + 8 + 9 and size.max() == 5 and who.tolist() == [0, 1, 1, 2, 2, 2]
    assert M.fresh(few([[1, 2, 1], [1]])).tolist() == [True, True, False, True]


def test_no_place_sees_what_comes_after_it():
    M = pytest.importorskip("lab.seq_model", exc_type=ImportError)
    import torch

    model = M.Reader(M.Shape(20, **SHAPE)).eval()
    a, b = torch.tensor([[1, 2, 3, 4]]), torch.tensor([[1, 2, 9, 20]])  # 20 fills up
    with torch.no_grad():
        assert torch.allclose(model(a)[:, :2], model(b)[:, :2], atol=1e-6) and not torch.allclose(model(a)[:, 2], model(b)[:, 2])


def test_names_that_only_one_song_has_are_left_out():
    M = pytest.importorskip("lab.seq_model", exc_type=ImportError)
    of, count = M.names_of([(1_000_005, 3), (3,), (9,)], np.array([-1, 70_000, 70_000]))
    assert count == 2 and of.shape == (4, 5)  # singer 3 and the film
    assert of[0].tolist() == [1, 2, 2, 2, 2] and of[1].tolist() == [1, 0, 2, 2, 2] and of[2].tolist() == [0, 2, 2, 2, 2]


def test_a_stopped_training_ends_with_the_same_model(tmp_path):
    M = pytest.importorskip("lab.seq_model", exc_type=ImportError)
    import torch

    rng = np.random.default_rng(1)
    s = few([rng.permutation(np.arange(10) + 10 * (k % 2))[:5].tolist() for k in range(300)])
    shape, how = M.Shape(20, **SHAPE), M.Training(**TRAINING)

    class Stop(Exception):
        pass

    def stop(k: int, _):
        if k == 2:
            raise Stop

    whole = M.train(s, shape, how, tmp_path / "a", log=lambda _: None)
    with pytest.raises(Stop):
        M.train(s, shape, how, tmp_path / "b", after=stop, log=lambda _: None)
    parts = M.train(s, shape, how, tmp_path / "b", log=lambda _: None)
    assert all(torch.equal(a, b) for a, b in zip(whole.state_dict().values(), parts.state_dict().values(), strict=True))
    songs, chances = M.best_next(whole, [[0, 1, 2], [11, 12]], 10, 5)
    assert (songs[0] < 10).all() and not set(songs[0].tolist()) & {0, 1, 2}  # an Indian song: only Indian ones, none twice
    assert (songs[1] >= 10).sum() >= 4 and (np.diff(chances, axis=1) <= 0).all()  # it learned who belongs together


def test_the_experiment_sequence_from_start_to_end(lab, monkeypatch):
    pytest.importorskip("torch")
    monkeypatch.setenv("LAB_SEQ", str(lab / "seq"))
    e = experiments.every()["sequence"]
    e = replace(e, settings=e.settings | {"page": PAGE, "site": "small", "shape": SHAPE, "training": TRAINING})
    first = runner.run(e, log=lambda _: None)
    assert first["numbers"]["model"]["all"]["right"] > first["numbers"]["model"]["all"]["low"] > 0
    assert first["gate"][0] in first["leads"] and "tools" in first
    assert runner.run(e, log=lambda _: None) == first


def test_the_experiment_preference_from_start_to_end(lab, monkeypatch):
    pytest.importorskip("torch")
    monkeypatch.setenv("LAB_SEQ", str(lab / "seq"))
    e = experiments.every()["preference"]
    e = replace(e, settings=e.settings | {"page": PAGE, "site": "small", "shape": SHAPE, "training": TRAINING})
    made = runner.run(e, log=lambda _: None)
    assert set(made["gate"]) <= set(made["leads"]) and made["numbers"]["s-dpo"]["all"]["right"] > 0
    assert not any(name.startswith("normal over normal") for name in made["leads"])


def test_the_experiment_newborn_on_made_up_songs(lab):
    pytest.importorskip("torch")
    heard = data.load("world")
    facts = [f | {"sure_language": "wo" if f["foreign"] else "hi", "year": 2000 + i % 20} for i, f in enumerate(heard.facts)]
    names = sorted({f["singers"][0] for f in facts})
    text = np.eye(len(names), dtype=np.float32)[[names.index(f["singers"][0]) for f in facts]]
    net = new_songs.Net(size=16, inner=32, rounds=5)
    quiet = {"log": lambda _: None}
    turns = [new_songs.turn(heard.plays, facts, s, {"text": text}, {"text": ("text",), "text and facts": ("text", "facts")}, net, **quiet) for s in heard.splits()[:2]]
    from lab.experiments.newborn import outcome

    out = outcome(turns, ["text", "text and facts"])
    assert out.numbers["hidden"]["text"]["all"]["right"] > 5 and "hidden: text and rule over rule of today" in out.leads
    if out.numbers["real"]["listeners"] >= 20:
        assert "real: text and rule with the share of hidden songs over rule of today" in out.leads


def test_no_apple_in_the_inputs():
    facts = [{"singers": ["a", "b"], "year": 1999}, {"singers": ["a"]}, {"singers": ["c"]}]
    table = new_songs.facts_table(facts, np.zeros(3, int), np.array([True, True, False]))
    talk = len(evaluate.lang.CODES)
    assert table.shape[1] == 1 + talk + 17  # one singer that two songs have, languages, years
    assert table.toarray()[2, 0] == 0 and table.toarray()[0, 0] == 1


def test_worse_songs_come_from_the_engines_list_and_never_from_the_visit():
    M = pytest.importorskip("lab.seq_model", exc_type=ImportError)
    import torch

    songs, right = torch.tensor([[0, 1, 9]]), torch.tensor([[1, 2, 9]])  # the visit 0, 1, 2; 9 fills up
    lists = torch.tensor([[1, 2, 5, 9], [2, 3, 0, 4]] + [[9] * 4] * 8)
    worse = M.worse_songs(songs, right, torch.tensor([[True, True, False]]), lists, M.Liked(against=3, among=4), 9)
    assert sorted(worse[0].tolist()) == [5, 9, 9] and sorted(worse[1].tolist()) == [3, 4, 9]


def test_softmax_dpo_is_the_formula_of_the_paper():
    M = pytest.importorskip("lab.seq_model", exc_type=ImportError)
    import torch

    torch.manual_seed(2)
    new, old = (M.Reader(M.Shape(12, **SHAPE)).eval() for _ in range(2))
    songs, right, worse = torch.tensor([[1, 2]]), torch.tensor([3]), torch.tensor([[4, 5, 12]])  # 12 fills up
    with torch.no_grad():
        x, before = new(songs)[:, -1], old(songs)[:, -1]
        p, q = (torch.log_softmax(v @ m.vectors()[:12].T, 1)[0] for v, m in ((x, new), (before, old)))
        d = 2.0 * ((p - q)[[4, 5]] - (p - q)[3])
        hand = -torch.log(torch.sigmoid(-torch.logsumexp(d, 0)))
        assert M.liked_loss(x, right, worse, new, M.Liked(beta=2.0), before, old).item() == pytest.approx(hand.item(), abs=1e-5)
        pairs = -torch.log(torch.sigmoid(p[3] - p[[4, 5]])).mean()
        assert M.liked_loss(x, right, worse, new, M.Liked(loss="bpr"), None, None).item() == pytest.approx(pairs.item(), abs=1e-5)
        same = M.liked_loss(before, right, worse, old, M.Liked(), before, old).item()
        assert same == pytest.approx(np.log(3), abs=1e-5)  # nothing learned yet: right and two worse songs weigh the same


@pytest.mark.parametrize("loss", ["normal", "s-dpo", "bpr"])
def test_the_second_training_goes_on_from_the_first(made, loss):
    pytest.importorskip("torch")
    from lab.seq_run import said

    how = TRAINING | {"seed": 1}
    first = said(made, SHAPE, how, lambda _: None)
    then = {"loss": loss, "beta": 1.0, "against": 4, "among": 20, "rounds": 1, "rate": 0.003}
    second = said(made, SHAPE, how, lambda _: None, then)
    assert not np.array_equal(first["visits"][1], second["visits"][1])
    assert np.mean([len(set(a[:20]) & set(b[:20])) for a, b in zip(first["visits"][0], second["visits"][0], strict=True)]) > 5
