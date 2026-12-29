"""The page "Which answer is better?": are the pairs those of the rule, does the page keep its secrets, and are made-up taps read rightly?"""

import json
import re
import sys
from collections import Counter

import numpy as np
import pytest

from evals import __main__ as command
from evals import golden, taps
from evals.facts import load


@pytest.fixture(scope="module")
def key():
    return taps.read_key()


@pytest.fixture(scope="module")
def page():
    text = taps.PAGE.read_text(encoding="utf-8")
    return text, json.loads(re.search(r"^const DATA = (.*);$", text, re.M)[1])


def button(key, t, side):
    """The tap of somebody who prefers "x", "y" or "same"."""
    return "both" if side == "same" else "a" if t["a"] == side else "b"


def tapped(key, choose):
    return {c: choose(t, key["pairs"][t["pair"]]) for c, t in key["taps"].items()}


def nobody(*_):
    return None


def test_the_pairs_keep_the_rule(key):
    pairs, by = key["pairs"], {w["n"]: w for w in golden.read()}
    assert len({p["n"] for p in pairs}) == len(pairs) == 50
    assert all(by[p["n"]]["half"] == "tuning" and "answer" in by[p["n"]]["do"] and by[p["n"]]["kind"] != "attack" for p in pairs)
    assert Counter(p["lang"] for p in pairs if p["code"] != "same") == taps.PREFER
    assert Counter(p["lang"] for p in pairs if p["code"] == "same") == taps.SAME
    for p in pairs:
        x, y = set(p["x"]["ids"]), set(p["y"]["ids"])
        assert len(x) == len(y) == 5 and len(x - y) >= taps.APART
        assert taps.model(p["x"]["from"]) != taps.model(p["y"]["from"])


def test_ten_come_again_later_with_sides_swapped(key):
    places = list(key["taps"].values())
    first = {t["pair"]: (i, t["a"]) for i, t in enumerate(places) if not t["again"]}
    again = [(i, t) for i, t in enumerate(places) if t["again"]]
    assert (len(places), len(first), len(again)) == (60, 50, 10)
    assert all(i - first[t["pair"]][0] >= taps.GAP and t["a"] != first[t["pair"]][1] for i, t in again)
    assert Counter(key["pairs"][t["pair"]]["lang"] for _, t in again) == taps.AGAIN
    prefers = {i: p["code"] for i, p in enumerate(key["pairs"]) if p["code"] != "same"}
    assert sum(first[i][1] == side for i, side in prefers.items()) == 17  # of 33: always A gains nothing


def test_the_page_is_the_one_of_the_key_and_tells_nothing(key, page):
    text, data = page
    assert data["set"] == key["set"] and [p["code"] for p in data["pairs"]] == list(key["taps"])
    assert all(p.keys() == {"code", "wish", "a", "b"} and p["a"].keys() == p["b"].keys() == {"say", "songs"} for p in data["pairs"])
    assert all(len(s) == 6 and all(isinstance(x, str) for x in s) for p in data["pairs"] for side in "ab" for s in p[side]["songs"])
    names = {taps.model(p[s]["from"]) for p in key["pairs"] for s in taps.SIDES} | {"tuning", "form1", "misfit", "judge", "contest", "://"}
    assert not [n for n in names - {"rules"} if n in text.casefold()] and "rules" not in taps.EMPTY.read_text(encoding="utf-8")
    ids = {str(i) for p in key["pairs"] for s in taps.SIDES for i in p[s]["ids"]}
    assert not [i for i in ids if i in text]


def test_each_side_has_the_songs_of_the_key(key, page):
    facts = load()
    if facts.version != key["data"]:
        pytest.skip("the songs are newer than the pairs; page and key stay as they are")
    for p in page[1]["pairs"]:
        t = key["taps"][p["code"]]
        pair = key["pairs"][t["pair"]]
        for side, of in (("a", t["a"]), ("b", taps.other(t["a"]))):
            assert [s[0] for s in p[side]["songs"]] == [facts.by_id[i].title for i in pair[of]["ids"]]


def test_the_same_seed_draws_the_same(key, page):
    facts = load()
    if facts.version != key["data"]:
        pytest.skip("the songs are newer than the pairs; page and key stay as they are")
    made, lines = taps.make(facts, golden.read(), taps.kept(facts.version))
    assert taps.html(made) == page[0]
    assert "".join(json.dumps(x, ensure_ascii=False) + "\n" for x in lines) == taps.KEY.read_text(encoding="utf-8")


def test_text_from_outside_cannot_end_the_script():
    assert "</script><b>" not in taps.html({"set": "x", "pairs": [{"wish": "</script><b>"}]})


@pytest.mark.parametrize(
    ("x", "y", "better"),
    [
        ((True, 0.6, 0.4), (False, 1.0, 0.0), "x"),  # the mark "right" comes first
        ((None, 0.4, 0.2), (None, 0.8, 0.2), "y"),  # then fewer songs that do not fit
        ((True, 0.6, 0.4), (True, 1.0, 0.0), "same"),  # what our facts cannot tell counts for nobody
        ((None, None, None), (None, None, None), "same"),
    ],
)
def test_what_our_code_prefers(x, y, better):
    marks = [dict(zip(("right", "fit", "doubt"), m, strict=True)) for m in (x, y)]
    assert taps.prefers(*marks) == better


def test_perfect_taps(key):
    got = taps.count(tapped(key, lambda t, p: button(key, t, p["code"])), key, nobody)
    assert got["steady"]["same"] == got["steady"]["pairs"] == 10 and got["steady"]["changed_sides"] == 0
    assert (got["code"]["sides"]["pairs"], got["code"]["sides"]["share"], got["code"]["sides"]["kappa"]) == (33, 100, 1)
    assert (got["code"]["all"]["pairs"], got["code"]["all"]["kappa"]) == (50, 1)
    assert got["code"]["sides"]["low"] < 95  # 33 of 33 does not prove always


def test_always_a_is_noticed(key):
    got = taps.count(tapped(key, lambda *_: "a"), key, nobody)
    assert got["steady"]["same"] == 0 and got["steady"]["changed_sides"] == 10
    assert got["left"]["a"] == 60 and got["left"]["low"] > 50
    assert got["code"]["sides"]["low"] < 50 < got["code"]["sides"]["high"]
    said = []
    taps.show(got, said.append)
    assert any("WARNING" in x for x in said)


def test_random_taps_agree_by_chance_only(key):
    rng = np.random.default_rng(3)
    many = [taps.count(tapped(key, lambda *_: str(rng.choice(["a", "b"]))), key, nobody) for _ in range(300)]
    assert abs(np.mean([g["code"]["sides"]["share"] for g in many]) - 50) < 2
    assert abs(np.mean([g["code"]["sides"]["kappa"] for g in many])) < 0.04
    assert np.mean([g["code"]["sides"]["low"] <= 50 <= g["code"]["sides"]["high"] for g in many]) > 0.9


def test_i_do_not_know_and_missing_taps_are_left_out(key):
    all_ = tapped(key, lambda t, p: button(key, t, p["code"]))
    got = taps.count(dict(list(all_.items())[:7]), key, nobody)
    assert got["taps"] == got["code"]["all"]["pairs"] == 7 and got["steady"]["pairs"] == 0
    got = taps.count(dict.fromkeys(all_, "unknown"), key, nobody)
    assert got["code"]["all"]["pairs"] == 0 and got["left"]["sides"] == 0
    taps.show(got, lambda _: None)


def test_ranges_and_kappa_by_hand():
    assert taps.wilson(5, 10) == pytest.approx((0.2366, 0.7634), abs=1e-4)
    assert taps.wilson(10, 10) == pytest.approx((0.7225, 1), abs=1e-4)
    # 8 of 10 the same, both say x half of the time: chance is one half
    got = taps.agree([("x", "x")] * 4 + [("y", "y")] * 4 + [("x", "y"), ("y", "x")])
    assert (got["share"], got["kappa"]) == (80, 0.6)
    assert taps.agree([("x", "x")] * 5)["kappa"] is None
    assert taps.needed(5) == 5 and taps.needed(3) is None and taps.needed(0) is None


def test_the_judge_counts_once_it_has_marks(tmp_path, key):
    assert not any(taps.judge_prefers(p, taps.judge_marks(tmp_path)) for p in key["pairs"])
    p = key["pairs"][0]
    for side, mark in (("x", 2), ("y", 1)):
        rows = [{"n": p["n"], "id": i, "mark": mark if k < 3 else None} for k, i in enumerate(p[side]["ids"])]
        (tmp_path / f"{p[side]['from']}.jsonl").write_text("".join(json.dumps(r) + "\n" for r in rows))
    mark = taps.judge_marks(tmp_path)
    assert taps.judge_prefers(p, mark) == "x"
    got = taps.count(tapped(key, lambda t, _: button(key, t, "x")), key, mark)
    assert got["judge"]["known"] == 1 and got["judge"]["sides"]["same"] == 1


def run(monkeypatch, *args):
    monkeypatch.setattr(sys, "argv", ["evals", "taps", *map(str, args)])
    command.main()


def test_saved_and_copied_say_the_same(tmp_path, monkeypatch, capsys, key):
    all_ = tapped(key, lambda t, p: button(key, t, p["code"]))
    (tmp_path / "a.json").write_text(json.dumps({"page": "better-answer", "set": key["set"], "taps": all_}))
    (tmp_path / "b.txt").write_text(f"here it is:\nbetter-answer {key['set']}\n" + " ".join(f"{c}={v}" for c, v in all_.items()))
    run(monkeypatch, tmp_path / "a.json", "--out", tmp_path / "out.json")
    one = capsys.readouterr().out
    run(monkeypatch, tmp_path / "b.txt")
    assert one == capsys.readouterr().out and "33 of 33" in one and "One person" not in one and "This is one person" in one
    assert "can't be measured yet" in one
    assert json.loads((tmp_path / "out.json").read_text())["taps"] == 60


def test_wrong_files_are_told_in_plain_words(tmp_path, monkeypatch, key):
    code = next(iter(key["taps"]))

    def saved(**more):
        return json.dumps({"page": "better-answer", "set": key["set"], "taps": {code: "a"}} | more).encode()

    wrong = {
        b"\x89PNG\xff\x00": "not a text file", b"": "no taps in it", b"hello": "no taps in it", b"[1]": "not the file of the page", b'{"taps": 3}': "not the file of the page",
        saved(set="00000000"): "another set", saved(taps={"zzzzz": "a"}): "does not have: zzzzz", saved(taps={code: "c"}): "does not have: c",
        saved(taps={code: ["a"]}): "does not have",
        saved(taps={}): "nothing has been tapped", f"better-answer {key['set']} {code}=a {code}=b".encode(): "twice",
    }  # fmt: skip
    for body, why in wrong.items():
        (tmp_path / "f").write_bytes(body)
        with pytest.raises(SystemExit, match=why):
            run(monkeypatch, tmp_path / "f")
    with pytest.raises(SystemExit, match="can't be read"):
        run(monkeypatch, tmp_path / "missing.json")


def test_the_pairs_are_drawn_only_once(monkeypatch):
    before = taps.KEY.read_bytes()
    monkeypatch.setattr(sys, "argv", ["evals", "pairs"])
    with pytest.raises(SystemExit, match="not drawn again"):
        command.main()
    assert taps.KEY.read_bytes() == before
