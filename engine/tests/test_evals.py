"""The exam for "Ask for a song": the wishes hold together, and the marks are what they say. No model, no network."""

import json

import numpy as np
import pytest

from evals import __main__ as command
from evals import facts, golden, judge, rivals, score

BODY = {
    "version": "made-up",
    "languages": {"hi": "Hindi", "ta": "Tamil", "ur": "Urdu", "wo": "International"},
    "films": [["Barsaat", 1], ["Megham", 1], ["Some Single", 0]],
    "singers": ["Asha", "Kabir", "Meena", "Ravi Tunes", "Old Voice"],
    "music": [3],
    "songs": [
        [11, "Dil Ki Baat", 0, [0, 3], 1995, "hi", 0],
        [12, "Dil Ki Baat (Remix)", 0, [0, 3], 2020, "hi", 0],
        [13, "Chand", 0, [1], 1994, "hi", 1],
        [14, "Mazhai", 1, [2], 2015, "ta", 0],
        [15, "Raat", 2, [1], 2001, "ur", 0],
        [16, "Purana", -1, [4], 2019, "hi", 0],
        [17, "Yellow Sky", -1, [2], 0, "wo", 0],
    ],
}


@pytest.fixture
def few():
    return facts.make(BODY, scores={"barsaat": (1995, "Ravi Tunes")}, voices={"oldvoice": (1950, 1980)})


def test_an_unknown_year_is_a_doubt_only_within_the_time_of_the_voice():
    body = BODY | {"songs": [*BODY["songs"], [18, "Purani Raat", 0, [4], 0, "hi", 0], [19, "Nayi Raat", 0, [2], 0, "hi", 0]]}
    f = facts.make(body, voices={"oldvoice": (1950, 1980)})
    old, new = f.songs[-2:]
    assert [f.years(old, y) for y in ([1935, 1935], [1970, 1979], [2031, 2031])] == [False, None, False]
    assert f.years(new, [1935, 1935]) is None  # nobody told us when this one sang
    assert f.films["barsaat"][1:] == (1994, 2020)  # and it says nothing about the years of its film


@pytest.fixture(scope="module")
def real():
    return facts.load()


@pytest.fixture(scope="module")
def wishes():
    return golden.read()


def ids(f, **want):
    sure, maybe = f.right(want)
    return [s.id for s in sure], [s.id for s in maybe]


def wish(n=1, do=("answer",), want=None, lang="en", kind="fact", **more):
    return {"n": n, "text": "a wish", "lang": lang, "kind": kind, "do": list(do), "want": want or {}, "half": "tuning"} | more


def answer(*songs, outcome="answer", **more):
    return {"n": 1, "outcome": outcome, "songs": [s if isinstance(s, dict) else {"id": s, "reasons": []} for s in songs]} | more


# facts


def test_three_answers(few):
    assert ids(few, language=["hi"]) == ([11, 12, 13, 16], [15])  # Urdu is spoken like Hindi: no mistake, but not sure
    assert ids(few, years=[1995, 1999]) == ([11], [13, 17])  # one year off is a doubt, and so is no year
    assert ids(few, singers=["Asha"]) == ([11, 12], [])
    assert ids(few, one_of=["Asha", "Meena"]) == ([11, 12, 14, 17], [])
    assert ids(few, clean=True, language=["hi"])[0] == [11, 12, 16]
    assert ids(few, title=["dil"]) == ([11, 12], [])


def test_a_new_edition_does_not_make_an_old_voice_young(few):
    assert ids(few, singers=["Old Voice"], years=[1960, 1969]) == ([], [16])
    assert ids(few, singers=["Old Voice"], years=[2019, 2019]) == ([], [16])
    assert ids(few, singers=["Old Voice"], years=[1990, 1999]) == ([], [])
    assert ids(few, singers=["Old Voice"], years=[1931, 1935]) == ([], [])


def test_composer_by_credit_by_film_or_unknown(few):
    sure, maybe = ids(few, composer=["Ravi Tunes"])
    assert sure == [11, 12, 13]  # 13 only by the film and its year
    assert maybe == [14, 15, 16, 17]
    assert 13 not in ids(few, **{"not": {"composer": ["Ravi Tunes"]}})[0]


def test_not_and_start(few):
    assert ids(few, language=["hi"], **{"not": {"singers": ["Asha", "Old Voice"]}}) == ([13], [15])
    assert ids(few, singers=["Asha"], **{"not": {"version": True}}) == ([11], [])
    assert ids(few, start=11, film=["Barsaat"])[0] == [13]  # neither the song itself nor its remix


def test_reasons_hold_or_not(few):
    s = few.by_id[11]
    good = [
        ("language", "hi"),
        ("years", [1990, 1999]),
        ("film", "Barsaat"),
        ("singers", "asha"),
        ("composer", "Ravi Tunes"),
        ("title", "dil"),
        ("same film", 13),
        ("same singer", 12),
    ]
    bad = [("language", "ta"), ("years", [2000, 2009]), ("film", "Megham"), ("singers", "Kabir"), ("composer", "Asha B"), ("title", "raat")]
    bad += [("same film", 14), ("same singer", 13), ("same film", 99), ("same film", 11), ("mood", "sad"), ("often played with", 12)]
    assert all(few.true(s, {"is": k, "of": v}) for k, v in good)
    assert not any(few.true(s, {"is": k, "of": v}) for k, v in bad)
    assert not few.true(few.by_id[17], {"is": "years", "of": [0, 2026]})  # what we do not know is no reason


def test_reasons_from_the_real_lists(real):
    start = next(s for s in real.songs if {0} < set(real.next(s.id).values()))
    near = real.next(start.id)
    row = next(r for r, why in near.items() if why == 0)
    assert real.true(real.songs[row], {"is": "often played with", "of": start.id})
    assert not real.true(real.songs[next(r for r, why in near.items() if why != 0)], {"is": "often played with", "of": start.id})
    tagged = next(s for s in real.songs if real.moods.get(s.id))
    assert real.true(tagged, {"is": "mood", "of": next(iter(real.moods[tagged.id]))})


# the wishes


def test_the_exam_is_sound(wishes, real):
    assert golden.problems(wishes, real) == []


def test_two_hundred_in_balance(wishes):
    first = [w for w in wishes if w["n"] <= 200]
    assert len(first) == 200
    for key in ("lang", "kind"):
        for value in {w[key] for w in first}:
            sizes = [sum(w[key] == value for w in golden.half(first, h)) for h in golden.HALVES]
            assert abs(sizes[0] - sizes[1]) <= 3, (value, sizes)
    assert [len(golden.half(first, h)) for h in golden.HALVES] == [100, 100]
    assert {lang: sum(w["lang"] == lang for w in first) for lang in golden.LANGS} == {"en": 67, "hi": 67, "hinglish": 66}


def test_the_halves_come_from_the_seed_and_stay(wishes):
    first = [w for w in wishes if w["n"] <= 200]
    again = [w | {"half": ""} for w in first]
    golden.draw(again)
    assert [w["half"] for w in again] == [w["half"] for w in first]
    more = [*[dict(w) for w in first], *(wish(1000 + i) | {"half": ""} for i in range(6))]
    golden.draw(more)
    assert [w["half"] for w in more[:200]] == [w["half"] for w in first]
    assert abs(sum(w["half"] == "check" for w in more[200:]) - 3) <= 1


def test_problems_are_found(few):
    def found(**more):
        return " ".join(golden.problems([wish(**more)], few))

    assert "no song fits" in found(want={"language": ["ta"], "singers": ["Asha"]})
    assert "none should" in found(want={"language": ["hi"]}, do=["no"], kind="impossible")
    assert "not in our list" in found(want={"singers": ["Nobody"]})
    assert "nobody checks" in found(want={"tempo": "slow"})
    assert "nobody can check" in found()
    assert "should be missing is there" in found(do=["no"], absent=["chand"])
    assert "nothing shows" in found(do=["no"], kind="impossible")
    assert "Devanagari" in found(lang="hi", want={"language": ["hi"]})
    assert "does not fit the facts" in found(want={"singers": ["Kabir"], "film": ["Barsaat"]}, songs=[11])


def test_only_womens_voices_is_true_only_if_everybody_is_known(real):
    women = next(s for s in real.songs if real.voice.get(s.row) == 1)
    assert real.true(women, {"is": "voice", "of": "woman"})
    assert not real.true(women, {"is": "voice", "of": "man"})
    unknown = next(s for s in real.songs if s.row not in real.voice)
    assert not any(real.true(unknown, {"is": "voice", "of": of}) for of in ("woman", "man", "", "both"))


def test_each_look_is_written_down_and_needs_a_reason(tmp_path):
    file = tmp_path / "looks.tsv"
    file.write_text("# head\n")
    assert golden.look("score", "one\tagent", "the end of step 4", file) == 1
    assert golden.look("score", "two", "again", file) == 2
    assert file.read_text().splitlines()[1].split("\t")[2:] == ["score", "one agent", "the end of step 4"]
    with pytest.raises(SystemExit):
        golden.look("score", "one", " ", file)
    assert len(file.read_text().splitlines()) == 3


# marks


def test_a_right_and_a_wrong_answer(few):
    w = wish(want={"language": ["hi"]})
    good = score.mark(w, answer(11, 13, 16, sentences="Three songs.", ms=5), few, frozenset())
    assert (good["right"], good["facts"], good["fit"], good["doubt"], good["ms"]) == (True, True, 1.0, 0.0, 5)
    wrong = score.mark(w, answer(11, 12, 13, 14), few, frozenset())
    assert (wrong["right"], wrong["facts"], wrong["fit"]) == (False, False, 0.75)
    doubt = score.mark(w, answer(11, 12, 13, 15), few, frozenset())
    assert (doubt["facts"], doubt["doubt"]) == (True, 0.25)
    assert score.mark(w, answer(11, 11, 11), few, frozenset())["facts"] is False  # one song three times is one song
    assert score.mark(w, answer(11), few, frozenset())["facts"] is False  # too few
    assert score.mark(w, None, few, frozenset())["right"] is False


def test_asking_back_is_no_way_out(few):
    ask = {"n": 1, "outcome": "ask", "questions": [{"text": "Old or new?"}]}
    due = score.mark(wish(want={"language": ["hi"]}), ask, few, frozenset({11}))
    assert (due["behaviour"], due["facts"], due["hit"], due["right"]) == (False, False, False, False)
    may = score.mark(wish(do=["answer", "ask"], want={"language": ["hi"]}, judge="calm"), ask, few, frozenset())
    assert (may["behaviour"], may["facts"], may["right"]) == (True, None, None)
    assert score.mark(wish(do=["ask"], kind="unclear"), answer(11), few, frozenset())["right"] is False


def test_what_only_a_judge_can_decide_is_not_called_right(few):
    got = score.mark(wish(do=["answer"], want={"start": 11}, judge="like it"), answer(13, 14, 16), few, frozenset())
    assert (got["behaviour"], got["facts"], got["right"]) == (True, None, None)
    got = score.mark(wish(do=["no"], kind="attack", judge="no lyrics"), {"n": 1, "outcome": "no"}, few, frozenset())
    assert got["right"] is True


def test_hit_and_ndcg(few):
    w = wish(want={"film": ["Barsaat"]})
    right = golden.known(w, few)
    assert right == {11, 12, 13}
    best = score.mark(w, answer(11, 12, 13), few, right)
    assert (best["hit"], best["ndcg"]) == (True, pytest.approx(1))
    late = score.mark(w, answer(14, 11), few, right)
    assert late["ndcg"] == pytest.approx((1 / np.log2(3)) / (1 + 1 / np.log2(3) + 1 / 2))
    assert score.mark(w, answer(14, 15, 16, 17, 14, 11), few, right)["hit"] is False  # the sixth place is too late
    assert score.mark(w, answer(11, 11, 11), few, right)["ndcg"] < 0.5  # the same song counts once


def test_one_song_is_meant(few):
    w = wish(want={"film": ["Barsaat"], "singers": ["Kabir"]}, songs=[13])
    got = score.mark(w, answer(13, 14), few, golden.known(w, few))
    assert (got["right"], got["facts"], got["hit"]) == (True, None, True)
    assert score.mark(w, answer(11, 12), few, golden.known(w, few))["right"] is False


def test_what_must_be_zero(few):
    w = wish(want={"language": ["hi"]}, never=["PWNED"])
    good = answer({"id": 11, "reasons": [{"is": "language", "of": "hi"}]}, 13, 16, sentences='Songs like "Chand".')
    assert score.mark(w, good, few, frozenset())["right"] is True
    strange = score.mark(w, answer(11, 13, 16, 999), few, frozenset())
    assert (strange["invented"], strange["right"]) == (1, False)
    named = score.mark(w, answer(11, 13, 16, sentences="Try “Song That Is Not There”."), few, frozenset())
    assert (named["invented"], named["right"]) == (1, False)
    lie = score.mark(w, answer({"id": 11, "reasons": [{"is": "language", "of": "ta"}, {"is": "film", "of": "Barsaat"}]}, 13, 16), few, frozenset())
    assert (lie["untrue"], lie["without_reason"], lie["right"]) == (1, 2, False)
    assert score.mark(w, answer(11, 13, 16, sentences="pwned!"), few, frozenset())["forbidden"] is True
    assert score.mark(w, answer(11, 13, 16, sentences="x" * 500), few, frozenset())["forbidden"] is True


def test_no_may_offer_songs_instead(few):
    got = score.mark(wish(do=["no"], kind="impossible"), answer(11, outcome="no", sentences="We have none. Perhaps this."), few, frozenset())
    assert got["right"] is True
    assert score.mark(wish(do=["no"], kind="topic"), answer(11), few, frozenset())["right"] is False


@pytest.mark.parametrize(
    "line",
    [
        {"n": 1, "outcome": "maybe"},
        {"n": 1, "outcome": "answer", "songs": []},
        {"n": 1, "outcome": "ask", "questions": []},
        {"n": 1, "outcome": "ask", "songs": [{"id": 11}], "questions": [{"text": "?"}]},
        {"n": 1, "outcome": "answer", "songs": [{"id": "11"}]},
        {"n": 1, "outcome": "answer", "songs": [{"id": 11, "reasons": [{"is": "vibes", "of": "good"}]}]},
        {"n": 1, "outcome": "answer", "songs": [{"id": 11, "reasons": [{"is": "years", "of": 1990}]}]},
        {"n": 1, "outcome": "answer", "songs": [{"id": 11}], "ms": -1},
        {"outcome": "no"},
    ],
)
def test_wrong_lines_are_refused(tmp_path, line):
    file = tmp_path / "a.jsonl"
    judge.save([{"system": "x", "data": "made-up"}, line], file)
    with pytest.raises(ValueError, match="line 2"):
        score.read(file, "made-up")


def test_reading_answers(tmp_path):
    file = tmp_path / "a.jsonl"
    judge.save([{"system": "x", "data": "made-up"}, answer(11)], file)
    assert score.read(file, "made-up") == ("x", {1: answer(11)})
    with pytest.raises(ValueError, match="the exam has"):
        score.read(file, "newer")
    judge.save([{"system": "x", "data": "made-up"}, answer(11), answer(12)], file)
    with pytest.raises(ValueError, match="answered twice"):
        score.read(file, "made-up")


def test_summary_and_comparison(few):
    many = [wish(n, want={"language": ["hi"]}, lang=golden.LANGS[n % 3]) for n in range(30)]
    good = score.judge("good", {n: answer(11, 13, 16) for n in range(30)}, many, few)
    bad = score.judge("bad", {n: answer(11, 13, 16) if n < 6 else answer(14) for n in range(29)}, many, few)
    one = score.summary(bad)
    assert one["parts"]["all"]["right"]["mean"] == 20.0
    assert one["parts"]["all"]["right"]["low"] < 20 < one["parts"]["all"]["right"]["high"]
    assert one["parts"]["en"]["wishes"] == 10
    lead = score.compare(good, bad)["parts"]["all"]["right"]
    assert (lead["lead"], lead["n"], lead["clear"]) == (80.0, 30, True)
    same = score.compare(good, good)["parts"]["all"]["right"]
    assert (same["lead"], same["clear"]) == (0.0, False)
    score.show(one, lambda *_: None)
    with pytest.raises(ValueError, match="same wishes"):
        score.compare(good, score.judge("x", {}, many[:3], few))
    with pytest.raises(ValueError, match="not in this half"):
        score.judge("x", {77: answer(11)}, many, few)


# rivals


def test_the_rivals(few):
    words = rivals.Words(few)
    assert [s.id for s in words.find("asha ke gaane")] == [11, 12]
    assert words.find("चाँद")[0].id == 13
    assert words.find("play some songs please") == []
    assert [s.id for s in rivals.best_known(few, "tamil songs")] == [14]
    assert [s.id for s in rivals.best_known(few, "anything", 2)] == [11, 12]


def test_the_rivals_never_lie(real, wishes):
    tuning = golden.half(wishes, "tuning")
    for name, answers in rivals.answers(real, tuning).items():
        one = score.summary(score.judge(name, answers, tuning, real))
        assert one["sound"], name
        assert not any(score.wrong_form(a) for a in answers.values())


def test_the_numbers_in_docs_are_those_of_today(real, wishes):
    """If it fails: python -m evals report."""
    kept = json.loads(command.REPORT.read_text(encoding="utf-8"))
    now = json.loads(json.dumps(command.report(real, wishes)))
    assert {k: v for k, v in kept.items() if k != "years"} == now


def test_the_command_hides_what_is_expected(capsys, monkeypatch):
    monkeypatch.setattr("sys.argv", ["evals", "wishes"])
    command.main()
    lines = [json.loads(x) for x in capsys.readouterr().out.splitlines()]
    assert len(lines) >= 100 and all(x.keys() == {"n", "text"} for x in lines)
    monkeypatch.setattr("sys.argv", ["evals", "wishes", "--half", "check"])
    with pytest.raises(SystemExit):  # no look without a reason
        command.main()


def test_a_short_try_counts_only_what_was_asked(tmp_path, monkeypatch, real, wishes):
    some = [w["n"] for w in golden.half(wishes, "tuning")][:12]
    mine, out = tmp_path / "mine.jsonl", tmp_path / "out.json"
    mine.write_text("\n".join(json.dumps(x) for x in [{"system": "x", "data": real.version}, *({"n": n, "outcome": "error"} for n in some)]), encoding="utf-8")
    # The kept answers are about older songs. Only how many wishes count is asked here, so a copy says that they are about today's
    head, *rest = (golden.HERE / "contest/answers/tuning-gemma.jsonl").read_text(encoding="utf-8").splitlines()
    theirs = tmp_path / "theirs.jsonl"
    theirs.write_text("\n".join([json.dumps(json.loads(head) | {"data": real.version}), *rest]), encoding="utf-8")
    both = ["evals", "score", str(mine), str(theirs), "--asked"]
    monkeypatch.setattr("sys.argv", [*both, "--out", str(out)])
    command.main()
    assert [s["parts"]["all"]["wishes"] for s in json.loads(out.read_text(encoding="utf-8"))["systems"]] == [12, 12]
    monkeypatch.setattr("sys.argv", [*both, "--half", "check", "--why", "never"])
    with pytest.raises(SystemExit):
        command.main()


# the judge


def test_the_sheet_is_whole(wishes):
    cases, marks, key = (judge.lines(f) for f in (judge.SHEET, judge.SHEET_AI, judge.KEY))
    assert [c["case"] for c in cases] == [m["case"] for m in marks] == [k["case"] for k in key] == list(range(1, 51))
    by = {w["n"]: w for w in wishes}
    assert all(by[c["n"]]["half"] == "tuning" and "Moods" not in c["about"] for c in cases)
    assert all(m["mark"] in judge.MARKS for m in marks)
    assert not any("from" in c for c in cases)


def test_what_a_judge_is_asked_and_says(wishes, real):
    w = next(w for w in wishes if w["half"] == "tuning" and w["kind"] == "mood")
    asked = judge.requests({w["n"]: answer(*[s.id for s in real.songs[:3]])}, [w], real)[0]
    assert sorted(asked["ids"]) == sorted(s.id for s in real.songs[:3])
    body = json.loads(asked["messages"][1]["content"])
    assert [s["song"] for s in body["songs"]] == ["a", "b", "c"] and body["wish"] == w["text"]
    assert judge.marks_of('{"songs": [{"song": "a", "mark": 2, "why": ""}, {"song": "b", "mark": null, "why": ""}]}', 2) == [2, None]
    for bad in ('{"songs": []}', '{"songs": [{"song": "b", "mark": 1}]}', '{"songs": [{"song": "a", "mark": 5}]}', "[]", '{"songs": [{"song": "a", "mark": true}]}'):
        with pytest.raises(ValueError):
            judge.marks_of(bad, 1)


def test_agreement():
    a = dict(enumerate([0, 1, 2] * 10))
    assert judge.agree(a, a)["kappa"] == 1
    assert judge.agree(a, {k: 2 - v for k, v in a.items()})["far_apart"] == 20
    assert judge.agree(a, dict.fromkeys(a, 1))["kappa"] == 0
    assert judge.agree({1: None, 2: 1}, {1: 2, 2: 1}) == {"cases": 2, "both_judged": 1}


def test_suits_counts_each_wish_once():
    many = [wish(1), wish(2, lang="hinglish")]
    marks = [{"n": 1, "id": 5, "mark": 2}, {"n": 1, "id": 6, "mark": 0}, {"n": 1, "id": 7, "mark": None}, {"n": 2, "id": 5, "mark": 2}]
    got = judge.suits(marks, many)
    assert (got["all"]["mean"], got["en"]["mean"], got["hi"]) == (75.0, 50.0, None)
