import numpy as np
import pytest

from lab import gates, looks
from lab.experiments import Experiment
from nextsong.trial import spread


def idea(**more):
    return Experiment(**({"name": "x", "family": "f", "question": "?", "data": "d", "gate": ("a",), "run": None, "months": ("tune", "check")} | more))


def test_ranges_agree_with_the_engines_and_grow_with_the_number_of_ideas():
    values = np.random.default_rng(4).normal(0.01, 0.1, 500)
    x = gates.ranges(values)
    _, low, high = spread(values)
    assert x["lead"] == round(100 * values.mean(), 3) and x["ranges"]["1"] == pytest.approx([100 * low, 100 * high], abs=0.06)
    wide = [b - a for a, b in x["ranges"].values()]
    assert wide == sorted(wide) and wide[-1] > 1.5 * wide[0]
    # 100 ideas: 0.05 / 100 on both sides together is 3.48 standard errors
    assert x["ranges"]["100"][0] == pytest.approx(100 * (values.mean() - 3.48 * values.std() / 500**0.5), abs=0.15)
    assert gates.ranges(values) == x
    with pytest.raises(ValueError):
        gates.ranges(values[:19])


def result(low, months="tune"):
    points = {str(n): [low - n / 100, 5] for n in gates.IDEAS}
    return {"experiment": "x", "family": "f", "months": months, "settings": {}, "data": {"version": "v"}, "gate": ["a"], "leads": {"a": {"lead": 1.0, "ranges": points}}}


def look(tried=1, months="tune", family="f", **more):
    return {"when": "2026-12-25", "months": months, "family": family, "experiment": "x", "settings": looks.settings_name({}), "data": "v", "tried": tried, "why": "?"} | more


def test_more_ideas_ask_for_a_clearer_lead():
    assert gates.judge(result(0.08), [look()])["passed"]
    assert gates.judge(result(0.08), [look(), look(4)])["passed"]
    assert not gates.judge(result(0.08), [look(), look(5)])["passed"]  # 6 ideas take the range for 10
    assert gates.judge(result(0.08), [look(), look(99, family="other")])["passed"]  # another question on the tuning months
    assert not gates.judge(result(0.08, "check"), [look(months="check"), look(9, "check", "other")])["passed"]  # the check months are shared
    with pytest.raises(looks.Refused):
        gates.judge(result(9), [look(101)])


def test_a_clear_lead_can_still_be_too_small():
    assert gates.judge(result(0.08) | {"least": 1.0}, [look()])["passed"]
    small = gates.judge(result(0.08) | {"least": 1.1}, [look()])
    assert not small["passed"] and small["why"] == "smaller than 1.1: a"


def test_a_negative_lead_without_a_least():
    worse = result(-3)
    worse["leads"]["a"]["lead"] = -2.0
    assert gates.judge(worse, [look()])["why"] == "no clear lead: a"


def test_zero_is_not_above_zero_and_no_gate_is_no_pass():
    assert not gates.judge(result(0.01), [look()])["passed"]
    assert not gates.judge(result(1) | {"gate": []}, [look()])["passed"]


def test_results_without_a_written_look_are_found():
    assert gates.faults([result(1)], [look()], {"v"}) == []
    assert "no look" in gates.faults([result(1)], [], {"v"})[0]
    assert "does not know the data" in gates.faults([result(1)], [look()], set())[0]
    assert "no result of the tuning months" in gates.faults([result(1, "check")], [look(months="check")], {"v"})[0]


def test_one_look_at_the_check_months(tmp_path):
    log = tmp_path / "looks.jsonl"
    with pytest.raises(looks.Refused, match="not passed"):
        looks.permit(idea(), "v", "it is finished", passed=False, file=log)
    with pytest.raises(looks.Refused, match="why"):
        looks.permit(idea(), "v", " ", passed=True, file=log)
    with pytest.raises(looks.Refused, match="does not ask"):
        looks.permit(idea(months=("tune",)), "v", "it is finished", passed=True, file=log)
    assert not log.exists()
    looks.permit(idea(tried=2), "v", "it is finished", passed=True, file=log)
    with pytest.raises(looks.Refused, match="had its look"):
        looks.permit(idea(), "v", "once more", passed=True, file=log)
    with pytest.raises(looks.Refused, match="no repeat"):
        looks.permit(idea(settings={"a": 2}), "v", "a better one", passed=True, again=True, file=log)
    looks.permit(idea(), "v", "somebody asked", passed=True, again=True, file=log)
    assert [x["tried"] for x in looks.read(log)] == [2, 0] and looks.ideas(looks.read(log), "check", "") == 2


def test_every_variant_on_the_tuning_months_counts_once(tmp_path):
    log = tmp_path / "looks.jsonl"
    for settings, version in (({"a": 1}, "v"), ({"a": 1}, "v"), ({"a": 2}, "v"), ({"a": 1}, "w")):
        looks.tuning(idea(settings=settings, tried=3), version, log)
    looks.tuning(idea(repeats="a paper", settings={"a": 9}), "v", log)
    assert [x["tried"] for x in looks.read(log)] == [3, 3, 0, 0] and looks.ideas(looks.read(log), "tune", "f") == 6
