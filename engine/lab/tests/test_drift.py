"""Old engines, and the report from public data."""

import os
from concurrent.futures.process import BrokenProcessPool
from datetime import UTC, date, datetime

import numpy as np
import pyarrow as pa
import pytest
from small import made_up

from lab import aging, drift_report, listed, world_pages
from lab.experiments import drift
from nextsong import evaluate

TUM = aging.base_title("Tum Hi Ho")
SONGS = [(TUM, ["arijit singh"], 0), (aging.base_title("Brown Munde"), ["ap dhillon"], 1)]


def test_a_song_is_listed_unknown_or_not_ours():
    some = listed.List(SONGS, 1)
    assert some.ask(TUM, ["mithoon", "arijit singh"]) == (listed.LISTED, 0)
    assert some.ask("a new song", ["ap dhillon"]) == (listed.UNKNOWN, -1)
    assert some.ask(TUM, ["somebody else"]) == (listed.OTHER, -1)


def test_a_guest_of_one_song_is_no_known_singer():
    songs = [(f"song {i}", ["arijit singh"], 0) for i in range(5)] + [("song 0", ["ed sheeran"], 0)]
    some = listed.List(songs)
    assert some.ask("shape of you", ["ed sheeran"]) == (listed.OTHER, -1)
    assert some.ask("song 0", ["ed sheeran", "arijit singh"]) == (listed.LISTED, 0)
    assert some.ask("song 9", ["ed sheeran", "arijit singh"]) == (listed.UNKNOWN, -1)


def test_each_listener_counts_once_and_the_quiet_ones_not():
    who = np.array([1] * 10 + [2] * 20 + [3] * 3)
    what = np.array([listed.UNKNOWN] * 5 + [listed.LISTED] * 5 + [listed.LISTED] * 20 + [listed.UNKNOWN] * 3)
    language = np.where(what == listed.LISTED, np.where(who == 1, 0, 1), -1)
    people, unknown, talk = listed.per_listener(who, what, language, 2)
    assert people.tolist() == [1, 2] and unknown.tolist() == [0.5, 0] and talk.tolist() == [[1, 0], [0, 1]]
    assert listed.mix(talk).tolist() == [0.5, 0.5]
    assert listed.distance(np.array([1.0, 0]), np.array([0.25, 0.75])) == 0.75


def test_an_engine_knows_nothing_of_its_own_month_and_later():
    plays, facts = made_up()
    aging.any_number(facts)
    ours, some = world_pages.indian(plays, facts)
    names = [(aging.base_title(f["title"]), f["singers"]) for f in some]
    split = evaluate.tuning_splits(150, 2, evaluate.TUNE - 1)[0]
    page = aging.Made(ours, some, split, 300, names)
    before = ours.where(ours.month < evaluate.TUNE - 1)
    assert page.plays == split.learners[before.listener].sum()
    assert {int(i) for i in np.flatnonzero(page.row >= 0)} <= set(before.song[split.learners[before.listener]].tolist())
    less = aging.fewer(ours, split, page.plays // 2, 1)
    heard = np.bincount(before.listener, minlength=150)
    assert not (less.learners & ~split.learners).any()
    assert page.plays // 2 <= heard[less.learners].sum() < page.plays // 2 + heard.max()


def test_old_and_new_engines_take_the_same_moments(lab, tmp_path):
    end = evaluate.TEST
    rows, little, drift = aging.alone(aging._indian, "world", end - 4, end, 3, 300, (1,), (end - 1,), tmp_path)
    assert len(list(tmp_path.glob(f"?-{end - 1}"))) == 5 and len(little)
    fresh = rows[rows[:, 1] == rows[:, 2]]
    assert (fresh[:, 5] == fresh[:, 7]).all()  # the new engine is its own rival
    for month in np.unique(rows[:, 2]):
        some = rows[rows[:, 2] == month]
        assert len({some[some[:, 1] == made][:, 4].sum() for made in np.unique(some[:, 1])}) == 1
    assert (rows[:, 5] <= rows[:, 6]).all()  # a hit needs both songs on the list
    assert all(month < end for _, _, month, *_ in drift)


def table(rows):
    who, when, artist, title = zip(*rows, strict=True)
    return pa.table({"listened_at": pa.array(when, pa.timestamp("ns")), "user_id": who, "artist_name": artist, "recording_name": title})


def test_the_report_counts_plays_of_the_days_asked_for():
    day, old = datetime(2026, 7, 3), datetime(2019, 7, 3)
    counts = drift_report.Counts(listed.List(SONGS, 1), datetime(2026, 7, 1, tzinfo=UTC), datetime(2026, 7, 8, tzinfo=UTC))
    counts.add(table([(1, day, "Arijit Singh", "Tum Hi Ho (From Aashiqui 2)")] * 9 + [(1, day, "Arijit Singh feat. X", "Brand New")] + [(1, old, "Arijit Singh", "Tum Hi Ho")]))
    counts.add(table([(1, day, "Metallica", "One"), (1, day, None, None)]))
    now = counts.numbers(["hi", "pa"])
    assert now == {"listeners": 1, "plays": 10, "unknown": 0.1, "languages": {"hi": 1.0}}
    assert counts.read == 13


LIMITS = {"unknown": 5.0, "languages": 10.0, "months": 6}  # the languages are shown, but set off nothing
NEW = {"version": "v", "listeners": 500, "unknown": 0.2, "languages": {"hi": 0.8, "pa": 0.2}, "since": "2026-12-25", "until": "2027-01-01"}


@pytest.mark.parametrize(
    ("change", "day", "old"),
    [
        ({}, date(2027, 2, 1), False),
        ({"unknown": 0.26}, date(2027, 2, 1), True),
        ({"languages": {"hi": 0.2, "pa": 0.8}}, date(2027, 2, 1), False),
        ({}, date(2027, 8, 1), True),
        ({"unknown": 0.9, "listeners": 20}, date(2027, 2, 1), False),
    ],
)
def test_when_the_report_says_old(change, day, old):
    now = NEW | change
    found, why = drift_report.verdict(now, NEW, LIMITS, "v", day)
    assert found is old and why
    text = drift_report.page(now, NEW, found, why, "v", {"hi": "Hindi", "pa": "Punjabi"})
    assert ("should be made again" in text) is old and "Hindi" in text


def test_without_a_base_of_these_lists_nothing_is_old():
    for base in (None, NEW | {"version": "another"}):
        assert drift_report.verdict(NEW, base, LIMITS, "v", date(2030, 1, 1))[0] is False


def test_the_whole_report_without_the_network(tmp_path, monkeypatch, capsys):
    day = datetime(2026, 7, 3)
    monkeypatch.setattr(drift_report, "BASE", tmp_path / "base.json")
    monkeypatch.setattr(drift_report, "newest", lambda count: [("a/file.tar", None)])
    monkeypatch.setenv("GITHUB_OUTPUT", str(tmp_path / "out"))
    for people, written in ((3, False), (drift_report.FEW, True)):
        some = table([(u, day, "Arijit Singh", title) for u in range(people) for title in ["Tum Hi Ho"] * 9 + ["no such song"]])
        monkeypatch.setattr(drift_report, "blocks", lambda url, member, some=some: [some])
        monkeypatch.setattr("sys.argv", ["", "--new-base", "--since", "2026-07-01", "--until", "2026-07-08", "--out", str(tmp_path / "report.md")])
        assert drift_report.main() == 0
        assert (tmp_path / "base.json").exists() is written  # a base from three people would be worse than none
    text = (tmp_path / "report.md").read_text()
    assert "10.0%" in text and "Nothing reached its limit" in text and text in capsys.readouterr().out
    assert (tmp_path / "out").read_text() == "old=no\nold=no\n"


def test_the_sites_own_list_can_be_read():
    version, songs, codes, names = drift_report.the_list(drift_report.DATA)
    assert version and "wo" not in codes and names["hi"] == "Hindi" and len(songs.songs) > 12_000
    assert songs.ask(TUM, ["arijit singh"]) == (listed.LISTED, codes.index("hi"))


def test_the_lowest_limit_with_few_false_alarms():
    sign = np.arange(20.0)
    old = sign >= 8
    assert drift.limit(sign, old) == 8  # a tenth of 8 good ones is less than one
    assert drift.limit(sign, sign >= 15) == 14  # one of 15 good ones may be called old
    assert drift.limit(sign, np.zeros(20, bool)) == 18


def test_lost_is_new_minus_old_for_each_listener():
    #               turn made month who moments hit both fresh fresh_there
    rows = np.array([[0, 5, 6, 1, 4, 1, 2, 3, 2], [0, 5, 7, 1, 4, 1, 2, 1, 1], [0, 5, 6, 2, 10, 5, 10, 5, 5]], float)
    assert drift.lost(rows).tolist() == [0.25, 0]  # who plays more does not count more
    assert drift.lost(rows, both=True).tolist() == [0.25, 0]
    small = rows.copy()
    small[:, drift.HIT] += [1, 0, 0]
    assert drift.by_age_alone(small, rows[::-1]) == {"listeners": 2}  # too few to say anything
    small[0, drift.MOMENTS] = 3
    with pytest.raises(ValueError, match="same moments"):
        drift.by_age_alone(small, rows)


def test_international_songs_too_and_the_whole_answer(lab, tmp_path):
    end, may = evaluate.TEST, evaluate.TUNE
    _, little, signs = aging.alone(aging._indian, "world", end - 4, end, 3, 300, (1,), (may, may - 1), tmp_path)
    foreign = aging.alone(aging._foreign, "world", may, (may, may - 1), 300, 40, tmp_path)
    assert set(foreign[:, 1]) == {may, may - 1} and foreign[:, 5].sum() > 0
    new = foreign[foreign[:, 1] == may]
    assert (new[:, 5] == new[:, 7]).all()
    assert (little[:, 2] - little[:, 1] == 1).all()
    assert drift.ages(foreign, (may,)).keys() == {"0 months old", "1 months old"}
    found = drift.Signs(signs).of(end - 3, end - 1)
    assert found["months"] == 2 and 0 <= found["languages"] <= 100


def test_a_process_that_is_stopped_does_not_wait_for_ever():
    with pytest.raises(BrokenProcessPool):
        aging.alone(os._exit, 4)
