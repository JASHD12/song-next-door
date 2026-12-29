"""The year of a newer film is not the year of an old recording: assistant/years.py."""

import json

import pytest

from assistant import years
from evals.facts import REPO
from nextsong.search import fold

VERSION = json.loads((REPO / "site/public/data/version.json").read_text())["version"]
VOICES = {fold("Kishore Kumar"): (1948, 1990), fold("Mukesh"): (1941, 1979)}


def song(number, *singers, year):
    return [number, "A Song", -1, list(singers), year, "hi", 0]


def fact(*singers, year):
    return [-1, 0, list(singers), 7, [], 0, [], year, 9 if year else 0, 0, 14]


def text(year):
    return "A Song. Sung by A" + (f". From {year}, the {year // 10 * 10}s" if year else "") + ". Moods: sad."


def test_a_year_after_the_last_record_goes_unless_somebody_has_looked():
    late = years.too_late
    assert late(2024, ["Kishore Kumar"], VOICES) == (1948, 1990) and not late(1990, ["Kishore Kumar"], VOICES) and not late(0, ["Kishore Kumar"], VOICES)
    assert not late(2024, ["Arijit Singh"], VOICES) and late(2024, ["Arijit Singh", "Mukesh", "Kishore Kumar"], VOICES) == (1948, 1979)
    assert not late(2011, ["Mukesh"], VOICES, right=2011) and not late(2012, ["Mukesh"], VOICES, right=2011)
    assert late(2022, ["Mukesh"], VOICES, right=2011) == (1941, 1979)


def test_each_file_is_judged_by_its_own_year_and_by_the_singers_of_both():
    page = {"version": "v", "singers": ["Kishore Kumar", "Arijit Singh"], "songs": [song(1, 0, year=1958), song(2, 0, year=2024), song(3, 1, year=2024), song(4, 1, year=2020)]}
    graph = {"data": "v", "people": [["Kishore Kumar", 2, [], []], ["Arijit Singh", 2, [], []]]}
    graph["songs"] = [fact(0, year=2024), fact(year=2024), fact(1, year=2024), fact(0, year=0)]
    found = years.undated(page, graph, {"data": "v", "texts": [text(0), text(2024), text(2024), text(0)]})
    assert found == {"data": "v", "list": [[1, 1948, 1990], [3, 1948, 1990]], "graph": [0, 1], "texts": [1]}
    years.without(graph, found["graph"])
    assert [s[7:9] for s in graph["songs"]] == [[0, 0], [0, 0], [2024, 9], [0, 0]]
    with pytest.raises(ValueError):
        years.undated(page, graph, {"data": "w", "texts": []})


def test_the_kept_file_is_what_the_tables_say_today():
    assert json.loads((REPO / "ask" / VERSION / years.NAME).read_text(encoding="utf-8")) == years.made(VERSION), "run python -m assistant.years"


def test_whoever_was_looked_up_is_in_the_list_with_that_title():
    page = json.loads((REPO / "site/public/data" / VERSION / "songs.json").read_text(encoding="utf-8"))
    titles = {s[0]: s[1] for s in page["songs"]}
    rows = [line.split("\t") for line in years.CHECKED.read_text(encoding="utf-8").splitlines() if not line.startswith("#")]
    assert len(rows) == len(years.new_records()) and all(titles[int(number)] == title and why for number, _, title, why in rows)
