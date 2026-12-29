"""The pupil: its data, the wall between it and the exam, the locked purse, and the start with a stand-in for Hugging Face. No model, no network."""

from __future__ import annotations

import json
import re
import subprocess
import sys
import time
from pathlib import Path
from types import SimpleNamespace

import pytest

from evals import golden
from nextsong import label
from nextsong.label import Purse, Stop
from pupil import data, exam, facts, hindi, leak, pairs, start, wording_fresh
from pupil import wording as say
from pupil.job import train
from pupil.script import in_hindi

ENGINE = Path(__file__).parents[1]
FACTS = json.loads(facts.FILE.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def made():
    guard = leak.Guard.exam()
    return data.make(FACTS, guard, data.SIZES), guard


# ---- The exam stays out


def test_no_example_is_near_the_exam(made):
    parts, guard = made
    assert sum(guard.dropped.values()) > 20  # the filter has work: our wordings do meet the exam by chance
    fresh = leak.Guard.exam()
    assert all(fresh.keeps(data.texts(r)) for rows in parts.values() for r in rows)
    assert not fresh.dropped


def test_a_golden_wish_is_caught_however_it_is_hidden():
    """With wishes of our own in the place of the exam."""
    guard = leak.Guard(["sad songs by Kavita Seth from the 90s", "केसरिया जैसे गाने", "mujhe purane tamil gaane sunao"])
    for near in (
        "Sad songs by Kavita Seth from the 90s!",
        "sad song by kavita seth from 90s",
        "please play 90s sad tracks by kavitha seth",
        "kesariya jaise gaane",
        "Kesaria jaise gane",
        "hey, sad songs by kavita seth from the 90s please, no remix",
        "purane tamil gane bajao",
    ):
        assert guard.near(near), near
    for far in ("happy songs by Kavita Seth", "sad songs by Arijit Singh from 2010", "purane bengali gaane", "songs"):
        assert not guard.near(far), far


def test_making_data_opens_nothing_of_the_exam_but_the_wishes(tmp_path):
    """No kept answer of a big model, no file with Apple's facts, no listening data: an ear at every file that Python opens."""
    code = f"""
import sys
opened = []
sys.addaudithook(lambda e, a: opened.append(str(a[0])) if e == "open" else None)
from pathlib import Path
from pupil import data
data.write({{"train": 300, "val": 30, "ask": 50, "fresh": 30}}, Path({str(tmp_path)!r}), None)
exam = [f for f in opened if "/evals/" in f and not f.endswith((".py", ".pyc", "wishes.jsonl")) and "__pycache__" not in f]
bad = exam + [f for f in opened if "songs.json" in f or "/site/" in f or "spent" in f or "moods" in f]
assert any(f.endswith("wishes.jsonl") for f in opened)
assert not bad, bad
"""
    done = subprocess.run([sys.executable, "-c", code], cwd=ENGINE, capture_output=True, text=True)
    assert done.returncode == 0, done.stderr[-800:]


def test_the_card_may_learn_from_two_files_only(tmp_path):
    (tmp_path / "exam.jsonl").write_text("{}\n")
    (tmp_path / "run.json").write_text(json.dumps({"files": {}}))
    with pytest.raises(ValueError):
        train.Run(tmp_path).examples("exam.jsonl")
    (tmp_path / "run.json").write_text(json.dumps({"files": {"exam.jsonl": "0" * 64}}))
    with pytest.raises(SystemExit):
        train.Run(tmp_path)


# ---- The data


def test_the_data_is_the_one_on_the_card(made):
    card = json.loads(data.CARD.read_text(encoding="utf-8"))
    files = {f"{p}.jsonl": "".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows).encode() for p, rows in made[0].items()}
    assert data.version(files) == (card["version"], card["files"])
    assert {p: len(rows) for p, rows in made[0].items()} == data.SIZES == {p: card[p]["examples"] for p in data.SIZES}


def test_languages_are_balanced_and_wishes_differ(made):
    v = data.variety(made[0]["train"])
    assert all(0.28 < n / v["examples"] < 0.40 for n in v["speech"].values())
    assert v["different_skeletons"] > 0.75 * v["examples"] and v["different_forms"] > 0.7 * v["examples"]
    assert v["most_frequent_name"] < 0.03 and set(v["languages_asked"]) == set(say.LANGUAGES) and set(v["moods"]) == set(say.MOODS)


def test_every_form_is_one_that_the_site_understands(made):
    shapes = (ENGINE.parent / "site/src/ask/shapes.ts").read_text(encoding="utf-8")
    prompts = (ENGINE.parent / "worker/src/ask/prompts.ts").read_text(encoding="utf-8")
    lists = {name: re.findall(r'"(\w+)"', re.search(rf"export const {name} = \[(.*?)\]", shapes, re.S)[1]) for name in ("MOODS", "LANGUAGES", "SAME", "SPEECHES")}
    fields = re.search(r"const FIELDS = \{(.*?)\n\};", prompts, re.S)[1]
    order = re.findall(r"(\w+): (?:\{ type: \"string\", enum|names|text|some|year|yes)", fields)
    assert tuple(order) == data.ORDER
    assert set(say.MOODS) == set(lists["MOODS"]) and set(say.LANGUAGES) == set(lists["LANGUAGES"]) and set(say.SPEECHES) == set(lists["SPEECHES"])
    for r in (r for rows in made[0].values() for r in rows):
        p = r["plan"]
        assert list(p) == [k for k in data.ORDER if k in p] and p["kind"] in ("songs", "unclear", "other")
        assert p["kind"] == "songs" or set(p) == {"kind", "speech"}
        assert p["kind"] != "songs" or set(p) - {"kind", "speech", "taste", "same", "by"}
        assert set(p.get("moods", ())) <= set(lists["MOODS"]) and set(p.get("same", ())) <= set(lists["SAME"]) and ("same" not in p or "like" in p)
        assert all(len(p.get(k, ())) <= 4 for k in data.ORDER if isinstance(p.get(k), list)) and len(r["wish"]) <= 300 and "{" not in r["wish"]


def names_in(rows):
    fields = ("singers", "composers", "films", "notSingers", "notFilms")
    forms = [p for r in rows for p in (r["plan"], r.get("before") or {})]
    return {n for p in forms for n in [*(x for k in fields for x in p.get(k, ())), *(p[k] for k in ("like", "title", "by") if k in p)]}


def test_val_has_words_or_names_that_train_never_has(made):
    known = {x["name"] for k in ("singers", "composers") for x in FACTS[k]}
    assert not {n for n in names_in(made[0]["train"] + made[0]["ask"]) if n in known and data.dealt(n) < 2}
    assert {n for n in names_in(made[0]["val"]) if n in known and data.hidden(n)}


def test_the_wishes_that_judge_dpo_have_other_words_and_names(made):
    parts, _ = made
    fresh, rest = parts["fresh"], [r for p in ("train", "val", "ask") for r in parts[p]]
    assert len(fresh) == 1000
    assert not names_in(fresh) & names_in(rest)
    assert not {data.asked(r) for r in fresh} & {data.asked(r) for r in rest}


def words_of(book) -> set[str]:
    """Every wording of a book. What nobody can say in another way (names of languages, "songs", "and") is taken from the other book by name."""

    def flat(x):
        if isinstance(x, str):
            yield from x.split("|")
        elif isinstance(x, dict):
            for y in x.values():
                yield from flat(y)
        elif isinstance(x, (list, tuple)):
            for y in x:
                yield from flat(y)

    skip = ("AND", "LANGUAGES", "NOUN", "SPEECHES", "WEIGHTS", "NICKNAMES", "HINGLISH", "PLACES")
    found = {k: v for k, v in vars(book).items() if k.isupper() and k not in skip}
    if "SCENES" in found:
        found["SCENES"] = [list(x[1:]) for x in found["SCENES"]]
    return {leak.fold(re.sub(r"\{\w+\}", "x", w)) for w in flat(found)} - {""}


def test_the_two_books_share_no_wording():
    both = words_of(say) & words_of(wording_fresh)
    assert not {w for w in both if len(w.replace("x", "").split()) > 1}, both
    assert len(both) < 30


def test_no_wish_is_in_two_files(made):
    keys = [(leak.fold(r["wish"]), json.dumps(r.get("before"), ensure_ascii=False)) for rows in made[0].values() for r in rows]
    assert len(keys) == len(set(keys))


def test_years_mean_what_they_say():
    m = data.Maker(FACTS, "val")
    for _ in range(400):
        plan: dict = {}
        text, _adjective = m.years(plan)
        year = [int(x) for x in re.findall(r"\b(?:19|20)\d\d\b", text)]
        if re.search(r"before|older than", text) and year:
            assert (plan["from"], plan["to"]) == (0, year[0] - 1), text
        if re.search(r"after|newer than", text) and year:
            assert (plan["from"], plan["to"]) == (year[0] + 1, 0), text
        if text in ("old", "vintage"):
            assert plan == {"to": 1990}


def test_a_change_keeps_the_rest():
    m = data.Maker(FACTS, "train")
    for _ in range(300):
        r = m.row("change", "en")
        if re.fullmatch("no remixes|only originals", r["wish"].lower()):
            assert r["plan"] == data.compact({**r["before"], "original": True})


def test_hindi_names_must_sound_like_ours():
    e = {"labels": {"hi": {"value": "शोले (1975 फ़िल्म)"}}, "aliases": {"hi": [{"value": "कुछ और"}]}}
    assert hindi.spelled(e, "Sholay") == ["शोले"]
    assert in_hindi("Tum Hi Ho") == "तुम ही हो" and in_hindi("Tum Xyz") == ""


def test_wikidata_is_asked_slowly_waits_as_told_and_loses_nothing():
    rests, saved, have = [], [], {}
    names = {f"Q{i}": "Sholay" for i in range(1, 52)}  # two questions of fifty
    label_ = {"labels": {"hi": {"value": "शोले"}}}
    answers = [{"wait": 30}, {"entities": {"Q1": label_}}, {"entities": {"Q51": label_}}]
    assert hindi.fetch(names, have, lambda ids: answers.pop(0), rests.append, time.monotonic() + 1000, lambda: saved.append(len(have)), lambda *_: None)
    assert have["Q1"] == ["शोले"] and saved == [50, 51] and 30 in rests and min(rests) >= hindi.PAUSE >= 6  # ten questions a minute
    left: dict = {}
    assert not hindi.fetch({"Q1": "Sholay"}, left, lambda ids: {"wait": 30}, rests.append, time.monotonic() + 10, lambda: None, lambda *_: None) and not left


def test_titles_come_from_open_data(tmp_path):
    world = tmp_path / "songs.jsonl"
    world.write_text(
        json.dumps({"title": 'Kesariya (From "Brahmastra")', "version": "", "mbids": ["m1"], "listeners": 5})
        + "\n"
        + json.dumps({"title": "X Y (Remix)", "version": "remix", "mbids": ["m2"], "listeners": 9})
    )
    assert facts.titles(world) == {"m1": ("Kesariya", 5)}


# ---- What the card does with answers


def test_answers_are_read_and_marked():
    assert train.form('{"kind":"songs","speech":"en"} and more') == {"kind": "songs", "speech": "en"}
    assert train.form('{"kind":"songs"') is None and train.form(None) is None and train.form("[1]") is None
    row = {"part": "facts", "plan": {"kind": "songs", "speech": "en", "singers": ["A B"], "to": 1990}}
    good, half = '{"kind":"songs","speech":"en","singers":["a b"],"to":1990,"films":[]}', '{"kind":"songs","speech":"en","singers":["C"]}'
    got = train.score([row, row, row], [good, half, "?"])
    assert got["exact"] == round(1 / 3, 4) and got["no_form"] == 1 and 0.5 < got["fields_f1"] < 0.7


def test_what_the_model_reads_is_the_same_everywhere():
    row = {"wish": "नए गाने", "before": {"kind": "songs", "speech": "hi"}, "plan": {"kind": "songs", "speech": "hi", "from": 2020}}
    assert train.user(row) == data.message(row) and train.user({"wish": "x"}) == data.message({"wish": "x"})
    assert data.answer(row["plan"]).startswith(train.BEGIN)


# ---- Money


def test_the_purse_is_locked_until_the_owner_agrees(monkeypatch):
    assert label.APPROVED["pupil"] == 0.37 and start.worst() < 0.37  # agreed on 25 December 2026
    assert label.APPROVED["pupil-dpo"] == 0
    with pytest.raises(Stop, match="locked"):
        start.start("x/y", "r", after="r0", api=SimpleNamespace())
    monkeypatch.setitem(label.APPROVED, "pupil-dpo", 0.50)
    with pytest.raises(Stop, match="January"):
        start.purse("pupil-dpo", "2026-12")
    assert start.purse("pupil-dpo", "2027-01") and start.worst(kind="pupil-dpo") < 0.50
    assert start.MINUTES < start.TIMEOUT and start.DPO_MINUTES < start.DPO_TIMEOUT


class Hub:
    """Hugging Face, played."""

    def __init__(self, price=0.40 / 60, private=True, fail=None):
        self.price, self.private, self.fail, self.sent, self.jobs = price, private, fail, [], []

    def list_jobs_hardware(self):
        return [SimpleNamespace(name="t4-small", unit_label="minute", unit_cost_usd=self.price)]

    def bucket_info(self, name):
        return SimpleNamespace(private=self.private)

    def batch_bucket_files(self, bucket, add):
        self.sent += [remote for _, remote in add]

    def run_job(self, **how):
        self.jobs.append(how)
        if self.fail:
            raise self.fail
        return SimpleNamespace(id="job1")

    def inspect_job(self, job_id):
        return SimpleNamespace(status=SimpleNamespace(stage="COMPLETED"), durations=SimpleNamespace(running_secs=1790))

    def sync_bucket(self, *a, **k):
        pass


@pytest.fixture
def begin(tmp_path, monkeypatch):
    monkeypatch.setitem(label.APPROVED, "pupil", 0.37)
    monkeypatch.setitem(sys.modules, "huggingface_hub", SimpleNamespace(Volume=lambda **k: k))
    money = Purse(tmp_path / "spent.jsonl", purpose="pupil")

    def make(name, after=""):
        (tmp_path / name).mkdir()
        (tmp_path / name / "run.json").write_text("{}")
        return tmp_path / name

    return money, lambda hub, name="r1": start.start("o/b", name, "", hub, money, tmp_path, make, lambda *_: 1), tmp_path


def test_a_start_costs_at_most_the_time_limit(begin):
    money, go, runs = begin
    hub = Hub()
    assert go(hub) == "job1" and money.spent[1] == pytest.approx(1 / 3)
    how = hub.jobs[0]
    assert how["timeout"] == "50m" and how["attempts"] == 1 and how["flavor"] == "t4-small" and "secrets" not in how and "token" not in str(how).lower().replace("tokenizers", "")
    with pytest.raises(Stop, match="limit is near"):  # a second one does not fit, as long as the first may cost everything
        go(hub, "r2")
    assert len(hub.jobs) == 1
    assert start.fetch("r1", hub, money, runs) == "COMPLETED"
    assert money.spent[1] == pytest.approx(0.40 * 31 / 60)
    start.fetch("r1", hub, money, runs)
    assert money.spent[1] == pytest.approx(0.40 * 31 / 60)


def test_the_rounded_price_of_a_minute_is_no_higher_price(begin):
    assert begin[1](Hub(price=0.006667)) == "job1"  # what huggingface.co/api/jobs/hardware says: 0.40002 dollars an hour


def test_what_stops_a_start_before_it_costs(begin):
    money, go, _ = begin
    for hub in (Hub(price=0.5 / 60), Hub(private=False)):
        with pytest.raises(Stop):
            go(hub)
        assert not hub.jobs and not hub.sent
    assert money.spent == (0, 0)


def test_a_refused_start_is_free_and_an_unsure_one_is_not(begin):
    money, go, _ = begin
    refused, unsure = RuntimeError("403"), RuntimeError("gone")
    refused.response = SimpleNamespace(status_code=403)
    with pytest.raises(RuntimeError):
        go(Hub(fail=refused))
    assert money.spent[1] == 0
    with pytest.raises(RuntimeError):
        go(Hub(fail=unsure), "r2")
    assert money.spent[1] == pytest.approx(1 / 3)


def test_a_step_is_learned_in_portions_that_the_card_can_hold():
    for plan in (start.RUN, start.DPO):
        got = train.portions(plan)
        assert got["per_device_train_batch_size"] * got["gradient_accumulation_steps"] == plan["batch"]
    # measured with the real shape of the model: 7.45 MB a token beside 3.5 GB of weights, the longest example has 224 tokens
    assert start.RUN["at_a_time"] * 224 * 7.45 / 1000 + 3.5 < 11
    with pytest.raises(SystemExit):
        train.portions({"batch": 16, "at_a_time": 5})


def test_the_folder_of_a_run(tmp_path, monkeypatch):
    out = data.write({"train": 100, "val": 20, "ask": 30, "fresh": 20}, tmp_path / "out", tmp_path / "card.json")
    monkeypatch.setattr(data, "CARD", tmp_path / "card.json")
    monkeypatch.setattr(data, "OUT", tmp_path / "out")
    folder = start.pack("one", tmp_path / "runs", prompt=lambda: "long")
    run = train.Run(folder)  # checks every sum
    assert run.plan["data"] == out.name and run.plan["revision"] == start.REVISION and len(run.examples("train.jsonl")) >= 95
    assert {tuple(x) for x in train.lines(folder / "exam.jsonl")} == {("n", "text")}  # no half, no right answer goes along
    with pytest.raises(SystemExit):
        start.pack("one", tmp_path / "runs", prompt=lambda: "long")


def test_the_folder_for_dpo_goes_on_from_the_normal_training(tmp_path, monkeypatch):
    data.write({"train": 100, "val": 20, "ask": 30, "fresh": 20}, tmp_path / "out", tmp_path / "card.json")
    monkeypatch.setattr(data, "CARD", tmp_path / "card.json")
    monkeypatch.setattr(data, "OUT", tmp_path / "out")
    first = tmp_path / "runs/one"
    (first / "adapter").mkdir(parents=True)
    for f in ("adapter_config.json", "adapter_model.safetensors"):
        (first / "adapter" / f).write_text(f)
    result = {"data": data.newest().name, "base": "b", "revision": "r", "files": {f"adapter/{f.name}": train.checksum(f) for f in (first / "adapter").iterdir()}}
    (first / "result.json").write_text(json.dumps(result))
    folder = start.pack("two", tmp_path / "runs", prompt=lambda: "long", after="one")
    run = train.Run(folder)
    assert run.plan["base"] == "b" and run.plan["from"]["run"] == "one" and not (folder / "train.jsonl").exists() and len(run.plan["settings"]) <= 2
    (first / "result.json").write_text(json.dumps({**result, "data": "other"}))
    with pytest.raises(SystemExit, match="not the one"):
        start.pack("three", tmp_path / "runs", prompt=lambda: "long", after="one")


# ---- Pairs for DPO


RIGHT = {"kind": "songs", "speech": "en", "singers": ["Kavita Seth", "A. B."], "to": 1990}


@pytest.mark.parametrize(
    ("said", "what"),
    [
        ('{"kind":"songs","speech":"en","singers":["a b","kavita seth"],"films":[],"to":1990}', ""),  # order, capitals, points and empty fields say nothing
        ('{"kind":"songs"', "no form"),
        ('{"kind":"other","speech":"en"}', "kind"),
        ('{"kind":"songs","speech":"en","singers":["Kavita Seth","A B"]}', "years left out"),
        ('{"kind":"songs","speech":"en","singers":["Kavita Seth"],"to":1990}', "people"),
        ('{"kind":"songs","speech":"hi","singers":["Kavita Seth","A B"],"to":1990}', "speech"),
    ],
)
def test_a_mistake_is_one_only_if_the_site_would_do_something_else(said, what):
    assert pairs.mistake(RIGHT, pairs.form(said)) == what


def test_pairs_have_the_right_form_first_and_at_most_two_a_wish():
    row = {"id": "a", "speech": "en", "part": "facts", "wish": "x", "plan": RIGHT}
    good, bad = json.dumps(RIGHT), [json.dumps({**RIGHT, "to": y}) for y in (1991, 1991, 1992, 1993)]
    got, count = pairs.pairs([row], {"a": [good, *bad]}, 1, kind=1, speech=1)
    assert len(got) == 2 and len({p["rejected"] for p in got}) == 2 and count["right"] == 1 and count["samples"] == 5
    assert all(json.loads(p["chosen"]) == RIGHT and pairs.mistake(RIGHT, pairs.form(p["rejected"])) for p in got)


def test_pairs_are_balanced():
    found = [
        {"mistake": m, "speech": s}
        for m, n in (("names", 600), ("kind", 100), ("years", 100), ("moods", 100), ("words", 100))
        for s in ("en", "hi", "hinglish", "en")
        for _ in range(n // 4)
    ]
    kept = pairs.balanced(found, pairs.KIND, pairs.SPEECH)
    for key, share in (("mistake", pairs.KIND), ("speech", pairs.SPEECH)):
        assert max(sum(p[key] == x for p in kept) for x in {p[key] for p in kept}) <= share * len(kept) + 1
    assert len(kept) > 450  # 533 is the most that the kinds of mistake alone would allow


def test_the_gate_of_dpo(tmp_path, monkeypatch, made):
    rows = made[0]["fresh"]
    right = [json.dumps(r["plan"], ensure_ascii=False) for r in rows]
    (tmp_path / "fresh.jsonl").write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows))
    (tmp_path / "card.json").write_text(json.dumps({"files": {"fresh.jsonl": train.checksum(tmp_path / "fresh.jsonl")}}))
    monkeypatch.setattr(data, "CARD", tmp_path / "card.json")

    def said(who, wrong, broken=0, none=False):
        body = ["nothing" if i < broken else '{"kind":"songs","speech":"en","from":1}' if i < wrong else None if none and i == 999 else x for i, x in enumerate(right)]
        (tmp_path / f"{who}-fresh.jsonl").write_text("".join(json.dumps({"n": i, "said": x}) + "\n" for i, x in enumerate(body)))

    said("sft", 300)
    for wrong, broken, passed in ((200, 0, True), (298, 0, False), (300, 0, False), (350, 0, False), (200, 1, False)):
        said("dpo", wrong, broken)
        assert exam.fresh(tmp_path)["passed"] is passed, (wrong, broken)
    said("dpo", 200, none=True)
    with pytest.raises(SystemExit, match="no verdict"):
        exam.fresh(tmp_path)
    (tmp_path / "fresh.jsonl").write_text("{}\n")
    with pytest.raises(SystemExit, match="fixed before"):
        exam.fresh(tmp_path)


# ---- The gate


def sheet(right: list[bool]):
    from evals import score

    wishes = golden.half(golden.read(), "tuning")
    marks = [dict.fromkeys(score.MARKS) | dict.fromkeys(score.MUST_BE_0, 0) | {"without_reason": 0, "ms": None, "units": None, "calls": None} for _ in wishes]
    for i, m in enumerate(marks):
        m["right"] = right[i % len(right)]
    return score.Sheet("x", wishes, marks)


def test_the_gate_opens_step_by_step():
    good, bad = sheet([True] * 19 + [False]), sheet([False, False, True])
    assert exam.gate(good, bad, bad, good, 0.0)["site"]
    assert not exam.gate(good, bad, bad, good, 0.05)["demo"]
    assert not exam.gate(bad, bad, bad, good, 0.0)["learned"]
