"""The purse and the asking of the contest. No test calls a model."""

import json

import pytest

from evals import contest as c
from nextsong import label as lb

ASKED = {"messages": [{"role": "system", "content": "You read"}, {"role": "user", "content": "{}"}], "max_tokens": 100}


def reply(said='{"kind":"songs"}', read=1000, wrote=50, **more):
    return 200, {}, {"choices": [{"message": {"content": said}, "finish_reason": "stop"}], "usage": {"prompt_tokens": read, "completion_tokens": wrote, **more}}


class Server:
    def __init__(self, *replies):
        self.replies, self.bodies = list(replies), []

    def __call__(self, body):
        self.bodies.append(body)
        r = self.replies.pop(0)
        if isinstance(r, Exception):
            raise r
        return r


def ask(folder, server, key="k.0", variant="qwen4", wish="1"):
    purse = lb.Purse(folder / "spent.jsonl", purpose="contest")
    return c.question(variant, key, ASKED, f"{variant} several {wish}", purse, c.Kept(variant, folder), server, lambda _: None), purse


def test_an_answer_is_kept_and_never_paid_twice(tmp_path):
    server = Server(reply())
    first, purse = ask(tmp_path, server)
    assert (first["said"], first["read"], first["wrote"]) == ('{"kind":"songs"}', 1000, 50)
    assert purse.spent[1] == pytest.approx(c.MODELS["qwen4"].cost(1000, 50))
    again, purse = ask(tmp_path, server)
    assert again == first and len(server.bodies) == 1
    assert server.bodies[0]["model"] == "Qwen/Qwen4-35B-A3B:deepinfra"


def test_thoughts_are_counted_and_not_kept(tmp_path):
    status, headers, body = reply()
    body["choices"][0]["message"]["reasoning_content"] = "secret thoughts"
    got, _ = ask(tmp_path, Server((status, headers, body)))
    assert got["thought"] == 15 and "secret" not in (tmp_path / "qwen4.jsonl").read_text()


@pytest.mark.parametrize("status", [400, 401, 402, 403, 404, 422])
def test_a_refusal_closes_the_purse(tmp_path, status):
    purse = lb.Purse(tmp_path / "spent.jsonl", purpose="contest")
    with pytest.raises(lb.Stop, match=str(status)):
        c.question("qwen4", "k.0", ASKED, "qwen4 several 1", purse, c.Kept("qwen4", tmp_path), Server((status, {}, {"said": "no"})), lambda _: None)
    assert purse.closed and purse.spent[1] == 0


def test_a_lost_answer_counts_in_full_and_is_asked_again(tmp_path):
    got, purse = ask(tmp_path, Server(TimeoutError(), (503, {}, {}), reply()))
    assert got["said"] and purse.spent[1] > c.MODELS["qwen4"].cost(1000, 50)


def test_a_dearer_price_named_by_the_service_counts(tmp_path):
    assert ask(tmp_path, Server(reply(estimated_cost=0.01)))[1].spent[1] == pytest.approx(0.01)


def test_a_run_needs_a_trial_a_price_and_room(tmp_path):
    file, purse = tmp_path / "spent.jsonl", lb.Purse(tmp_path / "spent.jsonl", purpose="contest")
    m = c.MODELS["qwen4"]
    today = {f"{m.name}:{m.provider}": (m.into, m.out)}
    with pytest.raises(lb.Stop, match="trial"):
        c.allow("qwen4", "several", 100, purse, today, file)
    c.allow("qwen4", "several", 10, purse, today, file)
    with pytest.raises(lb.Stop, match="costs"):
        c.allow("qwen4", "several", 10, purse, {f"{m.name}:{m.provider}": (m.into * 2, m.out)}, file)
    for n in range(10):
        purse.settle(purse.take(10, 0.01, f"qwen4 several {n}"), 10, 0.004)
    assert c.costs(file) == {"qwen4 several": (10, pytest.approx(0.04))}
    assert c.forecast("qwen4", "several", 100, file) == pytest.approx(0.4)
    c.allow("qwen4", "several", 100, purse, today, file)
    with pytest.raises(lb.Stop, match="forecast"):
        c.allow("qwen4", "several", 120, purse, today, file)


def test_the_rules_write_a_plan():
    en, hi = c.rules([{"n": 1, "text": "sad hindi songs from the 90s"}, {"n": 2, "text": "पुराने उदास गाने"}])
    plan = en["plan"]
    assert (plan["languages"], plan["from"], plan["to"], plan["moods"], plan["speech"], plan["taste"]) == (["hi"], 1990, 1999, ["sad"], "en", True)
    assert (hi["plan"]["speech"], hi["plan"]["to"]) == ("hi", 1989)


def test_only_one_run_at_a_time_may_spend(tmp_path):
    c.alone(tmp_path / "spent.jsonl")
    with pytest.raises(SystemExit, match="in use"):
        c.alone(tmp_path / "spent.jsonl")


def test_the_judge_marks_every_song_or_none(tmp_path):
    asked = c.cases()
    assert len(asked) == 50 and all(len(r["ids"]) == 1 for r in asked)
    two = [asked[0], {**asked[1], "ids": [1, 2]}]
    good = reply('{"songs": [{"song": "a", "mark": 2, "why": "x"}]}')
    purse = lb.Purse(tmp_path / "spent.jsonl", purpose="contest")
    got = c.judged(two, purse, c.Kept("judge", tmp_path), "cases", Server(good, good), lambda _: None)
    assert got == [[2], [None, None]]


def test_the_report_is_what_the_kept_answers_say():
    assert json.loads(c.REPORT.read_text(encoding="utf-8")) == json.loads(json.dumps(c.report()))


def test_the_kept_tuning_wishes_are_the_tuning_half():
    from evals import golden

    kept = [json.loads(line) for line in (c.HERE / "tuning.jsonl").read_text(encoding="utf-8").splitlines()]
    assert kept == [{"n": w["n"], "text": w["text"]} for w in golden.half(golden.read(), "tuning")]
