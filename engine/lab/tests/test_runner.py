import shutil
import subprocess
from dataclasses import replace
from pathlib import Path

import numpy as np
import pytest

from lab import experiments, gates, looks, models, runner, track
from lab.data import Wrong
from lab.experiments import Experiment, Known, Outcome, world


def quiet(_):
    pass


def simple(room):
    d = room.load()
    lead = np.random.default_rng(1).normal(room.settings["lead"], 0.05, 200)
    return Outcome({"last month": int(d.plays.month.max()), "engine": {"right": 10.0}}, {"better": lead})


def idea(**more):
    usual = {"name": "simple", "family": "f", "question": "?", "data": "world", "gate": ("better",), "run": simple}
    return Experiment(**(usual | {"settings": {"lead": 0.05}, "months": ("tune", "check")} | more))


def test_the_real_experiment_runs_from_start_to_end_on_made_up_data(lab):
    e = replace(experiments.every()["world"], settings={"songs": 300, "foreign": 40, "site": "small"}, known=())
    first = runner.run(e, log=quiet)
    assert first["numbers"]["moments"] > 100 and first["leads"]["engine over most played"]["lead"] > 0
    file = gates.file_of("world", "tune", lab / "results")
    before = file.read_text()
    assert runner.run(e, log=quiet) == first and file.read_text() == before
    assert len(looks.read()) == 1 and looks.read()[0]["tried"] == 0
    rows = track.runs()
    assert len(rows) == 2 and all("done" in r and "engine over same artist" in r for r in rows)
    assert (lab / "runs/mlflow.db").exists() and len(list((lab / "runs/files").rglob("world-tune.json"))) == 2


@pytest.mark.skipif(not shutil.which("git"), reason="the image has no git")
def test_an_old_song_list_comes_from_git(lab):
    file = lab / "site/public/data/small/songs.json"
    text = file.read_bytes()
    assert world.site_songs("small") == str(file)
    for words in (("init", "-q"), ("add", "site"), ("commit", "-q", "-m", "x"), ("rm", "-q", "-r", "site"), ("commit", "-q", "-m", "y")):
        subprocess.run(["git", "-C", str(lab), "-c", "user.name=x", "-c", "user.email=x@example.com", "-c", "commit.gpgsign=false", *words], check=True)
    assert not file.exists() and Path(world.site_songs("small")).read_bytes() == text
    with pytest.raises(Wrong):
        world.site_songs("never")


def test_the_way_to_the_check_months(lab):
    with pytest.raises(looks.Refused):
        runner.run(idea(), "check", "too early", log=quiet)
    tune = runner.run(idea(), log=quiet)
    with pytest.raises(looks.Refused):  # other settings than the ones that passed
        runner.run(idea(settings={"lead": 0.06}), "check", "changed", log=quiet)
    check = runner.run(idea(), "check", "it is finished", log=quiet)
    assert check["numbers"]["last month"] == tune["numbers"]["last month"] + 1
    with pytest.raises(looks.Refused):
        runner.run(idea(), "check", "once more", log=quiet)
    assert gates.judge(check, looks.read())["passed"] and gates.faults([tune, check], looks.read(), {check["data"]["version"]}) == []


def test_a_run_that_breaks_is_kept_and_its_look_counts(lab):
    def broken(room):
        room.load()
        raise RuntimeError("no")

    runner.run(idea(), log=quiet)
    with pytest.raises(RuntimeError):
        runner.run(idea(run=broken), "check", "it is finished", log=quiet)
    assert "failed" in track.runs()[0] and looks.ideas(looks.read(), "check", "") == 1
    assert gates.read("simple", "check") is None


def test_a_weak_idea_does_not_pass_and_a_known_number_must_come_out(lab):
    r = runner.run(idea(settings={"lead": 0.0}, known=(Known("engine/right", 10.1, "?"), Known("engine/right", 10.3, "?"))), log=quiet)
    assert not gates.judge(r, looks.read())["passed"] and [k["fits"] for k in r["known"]] == [True, False]


def test_differences_between_two_runs():
    old = {"data": 1, "settings": {}, "gate": [], "numbers": {"moments": 5, "right": 1.0}, "leads": {}}
    assert runner.differences(old, old | {"numbers": {"moments": 5, "right": 1.2}}) == []
    assert len(runner.differences(old, old | {"data": 2, "numbers": {"moments": 6, "right": 1.21}})) == 3


def test_models(lab, monkeypatch):
    runner.run(idea(), log=quiet)
    runner.run(idea(), "check", "it is finished", log=quiet)
    monkeypatch.setattr(models, "HOME", lab)
    folder, file, kept = lab / "engine/lab/results", lab / "model.bin", []
    folder.mkdir(parents=True)
    for f in (lab / "results").iterdir():
        (folder / f.name).write_text(f.read_text())
    file.write_bytes(b"weights")

    def add(version, experiment="simple", **more):
        return models.add(kept, "M", version, experiment, "what it is", file, "MIT", "the way back", "abc", **more)

    assert add("1")["state"] == "passed" and add("2")["state"] == "passed"
    with pytest.raises(ValueError):
        add("1")
    with pytest.raises(ValueError):
        models.use(kept, "M", "1", " ")
    models.use(kept, "M", "1", "yes, 1 January")
    models.use(kept, "M", "2", "yes, 2 January")
    assert [m["state"] for m in kept] == ["before", "in use"]
    lines = looks.read()
    assert models.faults(kept, lines, lab, lab / "results") == []
    page = models.page(kept, lines, lab, lab / "results")
    lead = gates.read("simple", "check")["leads"]["better"]["lead"]
    assert "yes, 2 January" in page and "the way back" in page and f"better, check months: {lead:+.2f} points" in page
    assert "passed on the check months, with a range for 1 idea\n" in page
    more = [*lines, lines[-1] | {"experiment": "z", "tried": 101}]
    with pytest.raises(looks.Refused):
        models.faults(kept, more, lab, lab / "results")
    file.write_bytes(b"other weights")
    assert "not the file" in models.faults(kept, lines, lab, lab / "results")[0]
    monkeypatch.setattr(models, "LARGE", 3)
    with pytest.raises(ValueError, match="5 MB"):
        add("3")
    assert add("3", where="somewhere")["where"] == "somewhere"


def test_a_failed_idea_can_be_written_down_but_not_used(lab, monkeypatch):
    runner.run(idea(settings={"lead": 0.0}), log=quiet)
    monkeypatch.setattr(models, "HOME", lab)
    (lab / "m").write_bytes(b"x")
    kept = []
    assert models.add(kept, "M", "1", "simple", "?", lab / "m", "MIT", "none needed", "abc")["state"] == "failed"
    with pytest.raises(ValueError):
        models.use(kept, "M", "1", "yes")
    kept[0]["state"] = "in use"
    assert any("has not passed" in x for x in models.faults(kept, looks.read(), lab, lab / "results"))
