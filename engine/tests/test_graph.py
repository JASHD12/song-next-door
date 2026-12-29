import json
from pathlib import Path

import pytest

from assistant.graph import build as b_
from assistant.graph import exam, fetch
from assistant.graph.pack import coverage, pack
from assistant.graph.steps import MOST_STEPS, Music

FACTS = [
    {"title": "Rain", "singers": ["Asha", "Ravi Rao"], "film": "Star", "language": "Hindi", "mbids": ["r0"]},
    {"title": "Sun", "singers": ["Bela"], "film": "Star", "language": "Hindi", "mbids": ["r1"]},
    {"title": "Moon", "singers": ["Asha"], "film": "Night", "mbids": ["r2"]},
    {"title": "Alone", "singers": ["Charu"]},
    {"title": "Two of Us", "singers": ["Dev"], "film": "Pair", "language": "Hindi", "mbids": ["r4", "gone"]},
    {"title": "Old", "singers": ["Dev"], "language": "Hindi", "mbids": ["r5"]},
    {"title": "Rain - Remix", "singers": ["Asha"], "language": "Hindi", "mbids": ["r6"]},
]


def rec(title, credit, date="", groups=()):
    return {"id": title, "title": title, "credit": [[mb, n, n] for mb, n in credit], "date": date, "groups": dict(groups)}


def album(title, credit, date, kinds=("Soundtrack",)):
    return {"title": title, "kinds": list(kinds), "credit": [[mb, n, n] for mb, n in credit], "date": date}


ASHA, RAVI, BELA, DEV, KIM, SEN = ("a", "Asha"), ("v", "Ravi Rao"), ("b", "Bela"), ("d", "Dev"), ("k", "Kim"), ("s", "Sen")
BOX = {
    "recordings": {
        "r0": rec("Rain", [ASHA, RAVI], "2004-05-01", {"g0": album("Star (Original Motion Picture Soundtrack)", [RAVI], "2004-05-01")}),
        "r1": rec("Sun", [BELA], "2004-05-01", {"g0": album("Star", [RAVI], "2004-05-01")}),
        "r2": rec("Moon", [ASHA], "1994", {"g2": album("Night", [KIM], "1994")}),
        "r4": rec("Two of Us", [DEV], "2010", {"g4": album("Pair", [KIM, SEN], "2010")}),
        "r5": rec("Old", [DEV], "2001", {"g5": album("Best of Dev", [DEV], "2001", ("Compilation",))}),
        "r6": rec("Something else", [("x", "Nobody")], "1990"),
        "gone": None,
    },
    "more_films": {},
    "named": {},
    "works": {"r0": [{"id": "w0", "title": "Rain", "languages": ["hin"], "people": [["composer", "v", "Ravi Rao"], ["lyricist", "s", "Sen"]]}], "r2": []},
    "items": {"a": ["Q1"], "v": ["Q2"], "b": ["Q3"], "d": ["Q4"], "k": ["Q5"], "s": ["Q6"], "x": None},
    "people": {
        "Q1": {"name": ["Asha"], "p21": ["Q6581072"], "mb": ["a"], "other": ["Asha Devi", "Asha"]},
        "Q2": {"name": ["Ravi Rao"], "p21": ["Q6581097"], "mb": ["v"], "job": ["Q36834"]},
        "Q3": {"name": ["Bela"], "mb": ["b"]},
        "Q4": {"name": ["Dev"], "p21": ["Q6581097"], "mb": ["d"]},
        "Q5": {"name": ["Kim"], "mb": ["k"], "job": ["Q36834"]},
        "Q6": {"name": ["Sen"], "mb": ["s"], "job": ["Q36834"]},
    },
    "films": {
        "name 1980": [{"film": "Q10", "x": "Star", "year": "1984"}, {"film": "Q12", "x": "Night", "year": "1994"}],
        "name 2000": [{"film": "Q11", "x": "Star", "year": "2004"}, {"film": "Q14", "x": "Pair", "year": "2010"}],
        "composer": [{"film": "Q11", "x": "Q2"}, {"film": "Q12", "x": "Q5"}, {"film": "Q14", "x": "Q5"}, {"film": "Q14", "x": "Q6"}],
        "language": [{"film": "Q12", "x": "Q5885"}],
    },
}  # fmt: skip


for number, r in BOX["recordings"].items():
    if r:
        r["id"] = number


@pytest.fixture(scope="module")
def graph():
    return b_.build(FACTS, BOX)


@pytest.fixture(scope="module")
def music(graph):
    return Music(*pack(graph, "v"), [f["title"] for f in FACTS])


def names(g, some):
    return [g.people[k].name for k in some]


# ---- Building


def test_the_work_names_the_composer_and_a_film_may(graph):
    rain, sun, moon = graph.songs[:3]
    assert (names(graph, rain.composers), rain.composers_way, names(graph, rain.lyricists)) == (["Ravi Rao"], b_.WORK, ["Sen"])
    assert (names(graph, sun.composers), sun.composers_way) == (["Ravi Rao"], b_.ONLY)
    assert (names(graph, moon.composers), moon.composers_way) == (["Kim"], b_.ONLY)


def test_two_composers_of_a_film_say_nothing_about_a_song(graph):
    assert graph.songs[4].film >= 0 and graph.songs[4].composers == []


def test_the_right_one_of_two_films_with_one_name(graph):
    assert graph.films[graph.songs[0].film].item == "Q11" and graph.songs[0].year == 2004
    films = b_.Films(BOX["films"], {})
    assert films.find("Star", [0], set(), set()) == ""  # not clear: none
    assert films.find("Star", [0, 1985], set(), set()) == "Q10"
    assert films.find("Star", [1995], set(), set()) == ""
    assert films.find("Star", [1995], set(), {"Q2"}) == "Q11"  # a shared composer settles it
    assert films.find("Night", [1994], {"Hindi"}, set()) == "Q12"  # a Tamil film, dubbed
    assert films.find("Night", [1996], {"Hindi"}, set()) == ""


def test_a_composer_who_is_credited_is_no_singer(graph):
    assert names(graph, graph.songs[0].singers) == ["Asha"]


def test_a_collection_gives_no_year_and_no_film(graph):
    assert (graph.songs[5].year, graph.songs[5].film) == (0, -1)


def test_a_recording_of_another_song_is_left_out(graph):
    assert graph.songs[6].recording == "" and graph.songs[6].year == 0


def test_the_language_of_a_film_helps_out(graph):
    assert (graph.songs[2].language, graph.songs[2].language_way) == ("Tamil", b_.SPOKEN)


def test_nothing_is_known_about_a_voice_unless_wikidata_says_so(graph):
    voice = {p.name: p.voice for p in graph.people}
    assert (voice["Asha"], voice["Dev"], voice["Bela"], voice["Charu"]) == ("w", "m", "", "")


def test_two_members_are_their_group():
    people = b_.People({}, {})
    a, b, g = (people.get(item=i, name=i) for i in ("Q1", "Q2", "Q3"))
    people.all[g].members, people.groups = [a, b], [g]
    assert b_.groups(people, [a, b]) == [g] and b_.groups(people, [a]) == [a]


def test_sources_are_held_against_each_other():
    about = {"QS": {"job": ["Q36834", "Q177220"]}, "QC": {"job": ["Q36834"]}}
    people = b_.People({}, about)
    sings, writes, maker, group = (people.get(item=i, name=i) for i in ("QS", "QC", "QM", "QG"))
    people.all[group].members, people.groups = [maker, 99], [group]
    who = lambda ways, elsewhere=(): b_.who_composed(people, ways, set(elsewhere))  # noqa: E731
    assert who({b_.LISTED: [sings], b_.ONLY: [maker]}) == {b_.ONLY: [maker]}  # just sang it
    assert who({b_.LISTED: [writes], b_.ONLY: [maker]}) == {b_.LISTED: [writes], b_.ONLY: [maker]}
    assert who({b_.LISTED: [writes], b_.ONLY: [maker], b_.SOUNDTRACK: [maker]}) == {b_.ONLY: [maker], b_.SOUNDTRACK: [maker]}
    assert who({b_.ONLY: [maker], b_.SOUNDTRACK: [writes]}) == {}  # they differ and nothing decides
    assert who({b_.ONLY: [maker]}, [writes]) == {}  # somebody else made songs of this film
    assert who({b_.ONLY: [maker], b_.SOUNDTRACK: [group]}) == {b_.ONLY: [group], b_.SOUNDTRACK: [group]}


@pytest.mark.parametrize(
    ("title", "film"),
    [
        ("Rockstar (Original Motion Picture Soundtrack)", "Rockstar"),
        ("Slumdog Millionaire: Music From the Motion Picture", "Slumdog Millionaire"),
        ("K.G.F: Chapter 1", "K.G.F: Chapter 1"),
        ("Dil To Pagal Hai", "Dil To Pagal Hai"),
    ],
)
def test_the_name_of_a_film_on_a_soundtrack(title, film):
    assert b_.film_name_shown(title) == film


def test_coverage_counts(graph):
    c = coverage(graph, [False] * len(FACTS))
    assert c["All"]["songs"] == 7 and c["All"]["composer"] == 3 and c["Tamil"]["film with a number"] == 1


# ---- The tool

BEGIN = [{"from": "film", "is": "Star"}, {"to": "composer"}, {"to": "songs"}]


def test_steps_with_path_and_sources(music):
    got = music.ask([*BEGIN, {"keep": "voice", "is": "woman"}, {"keep": "years", "before": 2005}])
    assert got["ok"] and got["count"] == 1 and got["unknown"] == {"voice": 1}  # Bela: Wikidata does not say
    path = got["found"][0]["path"]
    assert [x["what"] for x in path] == ["composer", "composer", "woman", "year"]
    assert [(x["source"], x["number"]) for x in path] == [("wikidata film", "Q11"), ("musicbrainz work", "w0"), ("wikidata person", "Q1"), ("wikidata film", "Q11")]


def test_drop_and_other_names(music):
    got = music.ask([{"from": "singer", "is": "asha devi"}, {"drop": "film", "is": "Star"}])
    assert [x["title"] for x in got["found"]] == ["Moon"] and got["unknown"] == {"film": 1}


@pytest.mark.parametrize(
    ("steps", "why", "step"),
    [
        ([{"from": "film", "is": "Nowhere"}], "unknown name", 0),
        ([{"from": "song", "is": "Rain"}], "several", 0),
        ([{"from": "singer", "is": "Asha"}, {"keep": "years", "before": 1950}], "nothing", 1),
        ([{"from": "singer", "is": "Kim"}], "unknown name", 0),  # composes, does not sing
        ([], "bad step", 0),
        ("drop table songs", "bad step", 0),
        ([{"to": "songs"}], "bad step", 0),
        ([{"from": "film", "is": "Star", "sql": "1"}], "bad step", 0),
        ([{"from": "film", "is": "x" * 121}], "bad step", 0),
        ([{"from": "film", "is": "Star", "year": True}], "bad step", 0),
        ([{"from": "songs"}, {"to": "singer"}], "bad step", 1),
        ([{"from": "songs"}, {"keep": "language", "is": "Klingon"}], "bad step", 1),
        ([{"from": "songs"}, {"keep": "years"}], "bad step", 1),
        ([{"from": "film", "is": "Star"}] + [{"to": "songs"}] * MOST_STEPS, "bad step", MOST_STEPS),
        ([{"from": "film", "is": "Star"}, 5], "bad step", 1),
    ],
)
def test_clear_answers_instead_of_errors(music, steps, why, step):
    got = music.ask(steps)
    assert (got["ok"], got["why"], got["step"]) == (False, why, step) and got["say"]


def test_near_names_are_offered(music):
    assert [x["name"] for x in music.ask([{"from": "singer", "is": "Aasho"}])["names"]] == ["Asha"]


def test_files_of_two_versions_are_refused(graph):
    body, numbers = pack(graph, "v")
    with pytest.raises(ValueError, match="versions"):
        Music(body, numbers | {"data": "w"}, [f["title"] for f in FACTS])


def test_the_exam_counts_right_songs():
    assert exam.right_of_ten([1, 2, 3], frozenset([1, 9])) == 0.5
    assert exam.right_of_ten(list(range(20)), frozenset(range(5, 30))) == 0.5


# ---- Asking politely


def test_a_stopped_run_goes_on(tmp_path):
    file = tmp_path / "x.jsonl"
    file.write_text('["a",1]\n["b",', encoding="utf8")
    asked = []
    kept = fetch.Kept(file)
    kept.fill(["a", "b", "c"], 2, lambda some: asked.extend(some) or {"b": 2}, log=lambda *a, **k: None)
    assert asked == ["b", "c"] and fetch.Kept(file).got == {"a": 1, "b": 2, "c": None}


# ---- The same answers as the website's module

SHARED = Path(__file__).parents[2] / "check/graph.json"


def test_the_shared_cases():
    shared = json.loads(SHARED.read_text(encoding="utf8"))
    small = Music(shared["graph"], shared["numbers"], shared["titles"])
    for case in shared["cases"]:
        assert small.ask(case["steps"], case.get("most", 20)) == case["answer"], case["steps"]


def test_a_film_has_the_name_that_people_use():
    from assistant.graph.build import Film, Films, Graph, _name_films

    named = [{"film": "Q1", "x": "Immortal Love", "year": "1972"}, {"film": "Q2", "x": "Brahmastra Part One", "year": "2022"}]
    got = {"name 0": named, "other 0": [{"film": "Q1", "x": "Amar Prem"}]}
    films = [Film("Immortal Love", item="Q1", songs={0, 1}), Film("Brahmastra Part One", item="Q2", songs={2, 3, 4}), Film("We Are Family", songs={5, 6, 7})]
    names = ["Amar Prem", "Amar Prem", "Brahmastra", "Brahmastra", "Brahmastra", "Something Else", "Something Else", "Something Else"]
    _name_films(Graph([], films, []), Films(got, {}), [{"film": n} for n in names], [[] for _ in names])
    assert [(f.name, f.other) for f in films] == [("Amar Prem", ["Immortal Love"]), ("Brahmastra Part One", ["Brahmastra"]), ("We Are Family", [])]
