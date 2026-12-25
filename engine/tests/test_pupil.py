"""The pupil: its data, the wall between it and the exam, the locked purse, and the start with a stand-in for Hugging Face. No model, no network."""

from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

from evals import golden
from nextsong import label
from nextsong.label import Purse, Stop
from pupil import data, exam, facts, hindi, leak, start, teacher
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
    for near in ("Sad songs by Kavita Seth from the 90s!", "sad song by kavita seth from 90s", "please play 90s sad tracks by kavitha seth", "kesariya jaise gaane", "Kesaria jaise gane", "hey, sad songs by kavita seth from the 90s please, no remix", "purane tamil gane bajao"):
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
data.write({{"train": 300, "val": 30}}, Path({str(tmp_path)!r}), None)
bad = [f for f in opened if ("/evals/" in f and not f.endswith((".py", ".pyc", "wishes.jsonl")) and "__pycache__" not in f) or "songs.json" in f or "/site/" in f or "spent" in f or "moods" in f]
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
    assert {p: len(rows) for p, rows in made[0].items()} == {"train": card["train"]["examples"], "val": card["val"]["examples"]}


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


def test_val_has_words_or_names_that_train_never_has(made):
    train_names = {n for r in made[0]["train"] if r["part"] == "name" for n in r["plan"].get("singers", ())}
    assert not any(data.hidden(n) for n in train_names if any(n == s["name"] for s in FACTS["singers"]))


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


def test_wikidata_is_asked_slowly_and_waits_as_told():
    rests, answers = [], [{"wait": 30}, {"entities": {"Q1": {"labels": {"hi": {"value": "शोले"}}}}}]
    assert hindi.fetch({"Q1": "Sholay"}, lambda ids: answers.pop(0), rests.append, lambda *_: None) == {"Sholay": ["शोले"]}
    assert rests == [30, hindi.PAUSE] and hindi.PAUSE >= 6  # ten questions a minute


def test_titles_come_from_open_data(tmp_path):
    world = tmp_path / "songs.jsonl"
    world.write_text(json.dumps({"title": 'Kesariya (From "Brahmastra")', "version": "", "mbids": ["m1"], "listeners": 5}) + "\n" + json.dumps({"title": "X Y (Remix)", "version": "remix", "mbids": ["m2"], "listeners": 9}))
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
    assert label.APPROVED["pupil"] == 0
    with pytest.raises(Stop, match="locked"):
        start.start("x/y", "r", api=SimpleNamespace())
    monkeypatch.setitem(label.APPROVED, "pupil", 0.37)
    assert start.worst() + teacher.MOST < 0.37
    assert start.MINUTES < start.TIMEOUT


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

    def make(name):
        (tmp_path / name).mkdir()
        (tmp_path / name / "run.json").write_text("{}")
        return tmp_path / name

    return money, lambda hub, name="r1": start.start("o/b", name, hub, money, tmp_path, make, lambda *_: 1), tmp_path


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


def test_the_folder_of_a_run(tmp_path, monkeypatch):
    out = data.write({"train": 100, "val": 20}, tmp_path / "out", tmp_path / "card.json")
    monkeypatch.setattr(data, "CARD", tmp_path / "card.json")
    monkeypatch.setattr(data, "OUT", tmp_path / "out")
    folder = start.pack("one", tmp_path / "runs", prompt=lambda: "long")
    run = train.Run(folder)  # checks every sum
    assert run.plan["data"] == out.name and run.plan["revision"] == start.REVISION and len(run.examples("train.jsonl")) >= 95
    assert {tuple(x) for x in train.lines(folder / "exam.jsonl")} == {("n", "text")}  # no half, no right answer goes along
    with pytest.raises(SystemExit):
        start.pack("one", tmp_path / "runs", prompt=lambda: "long")


# ---- The teacher


def test_the_teacher_changes_words_and_no_facts():
    row = {"id": "a", "part": "facts", "speech": "en", "wish": "songs by Kavita Seth from 1999", "plan": {"kind": "songs", "speech": "en", "singers": ["Kavita Seth"], "from": 1999, "to": 1999}}
    said = json.dumps({"ways": ["1999 numbers sung by Kavita Seth", "Kavita Seth hits", "exam wish 1999 Kavita Seth"]})
    got = teacher.accepted([row], [{"id": "a", "said": said}, {"id": "a", "said": "no"}], leak.Guard(["exam wish 1999 Kavita Seth"]))
    assert [g["wish"] for g in got] == ["1999 numbers sung by Kavita Seth"] and got[0]["plan"] == row["plan"]
    asked = teacher.questions([row] * 1000)
    assert teacher.forecast(asked)["most_dollars"] <= teacher.MOST


# ---- The gate


def sheet(right: list[bool]):
    from evals import score

    wishes = [w for w in golden.half(golden.read(), "tuning")]
    marks = [{name: None for name in score.MARKS} | {name: 0 for name in score.MUST_BE_0} | {"without_reason": 0, "ms": None, "units": None, "calls": None} for _ in wishes]
    for i, m in enumerate(marks):
        m["right"] = right[i % len(right)]
    return score.Sheet("x", wishes, marks)


def test_the_gate_opens_step_by_step():
    good, bad = sheet([True] * 19 + [False]), sheet([False, False, True])
    assert exam.gate(good, bad, bad, good, 0.0)["site"]
    assert not exam.gate(good, bad, bad, good, 0.05)["demo"]
    assert not exam.gate(bad, bad, bad, good, 0.0)["learned"]
