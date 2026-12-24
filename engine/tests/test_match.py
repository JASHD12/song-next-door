import numpy as np

from nextsong.match import match, sure_languages
from nextsong.score import Plays
from nextsong.wikidata import Released


def test_songs_with_one_apple_number_become_one():
    people = 6
    rows = [(p, p, s) for p in range(people) for s in (0, 1)] + [(p, p, 2) for p in range(5)]
    who, visit, song = (np.array(x) for x in zip(*sorted(rows), strict=True))
    plays = Plays(who, visit, song, np.full(len(rows), 2026 * 12), np.full(len(rows), -1), 3)
    blank = {"version": "", "film_sure": False, "mbids": [], "listeners": 5}
    facts = [
        {**blank, "title": "Raataan Lambiyan", "singers": ["jubin nautiyal"], "film": "t series hits", "films": ["t series hits", "shershaah"]},
        {**blank, "title": "Raatan Lambiya", "singers": ["jubin nautiyal", "asees kaur"], "film": "shershaah"},
        {**blank, "title": "Another Song", "singers": ["somebody"], "film": ""},
    ]
    track = {"id": 7, "title": "Raataan Lambiyan", "credit": "Jubin Nautiyal & Asees Kaur", "album": "Shershaah (Original Motion Picture Soundtrack)"}
    tracks = [{**track, "year": 2021, "genre": "Bollywood", "explicit": False, "seconds": 230, "singer": 1}]
    plays, facts = match(plays, facts, tracks, {}, Released([]), log=lambda _: None)
    assert [f["title"] for f in facts] == ["Raataan Lambiyan", "Another Song"]
    assert facts[0]["apple"] == 7 and facts[0]["listeners"] == 6 and facts[0]["year"] == 2021 and "apple" not in facts[1]
    assert facts[0]["film"] == "shershaah" and facts[0]["film_sure"]  # Apple's soundtrack settled it
    assert facts[0]["own_film"] == ("t series hits", False)  # what listeners' files said, without Apple
    assert sure_languages(facts) == {0: "hi"}
    assert plays.songs == 2 and len(plays.song) == 11  # the two doubles in each visit became one play


def test_languages_corrected_by_hand():
    facts = [
        {"title": "Tum Jab Paas", "singers": ["prateek kuhad"]},
        {"title": "Co2", "singers": ["prateek kuhad"]},
        {"title": "Vaseegara", "singers": ["bombay jayashri"], "sure_language": "te"},
        {"title": "Vaseegara (Telugu)", "singers": ["bombay jayashri"], "sure_language": "te", "version": "telugu"},
    ]
    assert sure_languages(facts) == {0: "hi", 2: "ta", 3: "te"}  # a version that names its language keeps it


def test_the_page_has_more_corrections_than_the_tested_engine():
    facts = [{"title": "Everyday", "singers": ["sanjith hegde"]}, {"title": "Kasoor", "singers": ["prateek kuhad"]}]
    assert sure_languages(facts) == {1: "hi"}
    assert sure_languages(facts, "languages.tsv", "labels.tsv") == {0: "ml", 1: "hi"}
