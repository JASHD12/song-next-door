import copy
import json
from pathlib import Path

import pytest

from nextsong import corrections, extend
from nextsong.corrections import Fix
from nextsong.examples import CHART
from nextsong.rank import FILM, GUESS, PLAYED, SINGER, Shop, Song
from nextsong.site import SHELVES


def shipped():
    body = {
        "languages": {"hi": "Hindi", "ta": "Tamil", "pa": "Punjabi"},
        "films": [["Awarapan", 1], ["Don", 1]],
        "singers": ["Pritam", "Toshi", "Kaka"],
        "music": [0],
        "songs": [
            [1732271402, "Mahiya", 0, [0], 2007, "hi", 0],
            [301, "Toh Phir Aao", 0, [0], 2007, "hi", 0],
            [302, "Private Party", 1, [1], 2010, "hi", 0],
            [303, "Khaike Paan", 1, [2], 1978, "hi", 0],
        ],
    }
    shelves = {n: {} for n in range(SHELVES)}
    shelves[1732271402 % SHELVES]["1732271402"] = [[1, 900, FILM], [2, 800, PLAYED]]
    shelves[301 % SHELVES]["301"] = [[0, 900, FILM]]
    shelves[302 % SHELVES]["302"] = [[3, 700, FILM], [0, 600, PLAYED]]
    shelves[303 % SHELVES]["303"] = [[2, 700, FILM]]
    return body, shelves


FIXES = [
    Fix("Mahiya", "Pritam", 1732271402, 1842083808),
    Fix("Private Party", "Toshi", 302, 900001, film="Don", year=2022, language="ta", explicit="1"),
]

OLD_RECORDINGS = {
    1784725803: 1977,  # Dil Pe Zakham Khate Hain
    1374889449: 1983,  # Tujhse Naraz Nahin Zindagi (Masoom)
    1402161983: 1988,  # Har Ek Baat Pe Kehte Ho Tum
    1653591757: 1991,  # Shahbaaz Qalandar
    1772684203: 1981,  # Commentry Tabassum & Humen Tumse Pyar Kitna
    1402164324: 1988,  # Hazaron Khwahishen Aisi
    1402162499: 1988,  # Dil-E-Naadaan Tujhe Hua Kya Hai
    1337332059: 1998,  # Piya re piya re
    1791525342: 1963,  # Ae Mere Watan Ke Logo (Patriotic Song)
    6828801669: 1956,  # Nakhrewali
    1281286121: 1963,  # Woh Jab Yaad Aaye
}


def test_a_wrong_number_changes_and_nothing_else_moves():
    body, shelves = shipped()
    before = copy.deepcopy((body, shelves))
    assert corrections.apply(body, shelves, FIXES) == 2
    assert body["songs"][0] == [1842083808, "Mahiya", 0, [0], 2007, "hi", 0]
    assert body["songs"][1] == before[0]["songs"][1] and body["songs"][3] == before[0]["songs"][3]
    # The list came from people who played the real song: it goes to the file of the new number, as it is.
    assert shelves[1842083808 % SHELVES]["1842083808"] == before[1][1732271402 % SHELVES]["1732271402"]
    assert not shelves[1732271402 % SHELVES]
    assert body["moved"] == [[1732271402, 1842083808], [302, 900001]]


def test_no_reason_is_untrue_when_a_film_changes():
    body, shelves = shipped()
    corrections.apply(body, shelves, FIXES)
    assert body["songs"][2] == [900001, "Private Party", 2, [1], 2022, "ta", 1] and body["films"][2] == ["Don", 1]
    assert shelves[900001 % SHELVES]["900001"] == [[3, 700, GUESS], [0, 600, PLAYED]] and shelves[303 % SHELVES]["303"] == [[2, 700, GUESS]]
    assert list(body["languages"]) == ["hi", "ta", "pa"]


def test_a_year_can_become_unknown(tmp_path):
    file = tmp_path / "corrections.tsv"
    file.write_text("Mahiya\tPritam\t1732271402\t\t\t\t-\t\t\t\tno open source knows the year\n", encoding="utf8")
    fixes = corrections.load(file)
    body, shelves = shipped()
    assert corrections.apply(body, shelves, fixes) == 1 and body["songs"][0] == [1732271402, "Mahiya", 0, [0], 0, "hi", 0]
    assert corrections.facts(fixes[0], {"singers": ["pritam"], "year": 2007}) == {"year": 0}
    assert corrections.apply(body, shelves, fixes) == 0


def test_international_stays_behind_the_languages_that_have_songs():
    body, shelves = shipped()
    body["languages"] = {"hi": "Hindi", "ta": "Tamil", "wo": "International", "or": "Odia", "": ""}
    body["songs"] += [[400 + n, f"Foreign {n}", -1, [], 2020, "wo", 0] for n in range(9)]
    corrections.apply(body, shelves, FIXES)
    assert list(body["languages"]) == ["hi", "ta", "wo", "or", ""]


def test_twice_is_the_same_as_once():
    body, shelves = shipped()
    corrections.apply(body, shelves, FIXES)
    once = copy.deepcopy((body, shelves))
    assert corrections.apply(body, shelves, FIXES) == 0 and (body, shelves) == once


def test_a_singer_of_the_other_recording_goes_and_films_of_one_name_stay_apart():
    body, shelves = shipped()
    body["songs"] += [[304, "Jalabulajangu", 1, [1], 2006, "ta", 0], [305, "Yeh Mera Dil", 1, [1], 1978, "hi", 0]]
    fix = Fix("Khaike Paan", "Kaka", 303, 303, film="Don", year=2021, without="Kaka")
    corrections.apply(body, shelves, [FIXES[1], Fix("Jalabulajangu", "Toshi", 304, 304, film="Don", year=2022), fix])
    assert [s[2] for s in body["songs"]] == [0, 0, 2, 2, 2, 1] and body["songs"][3][3] == []
    assert corrections.facts(fix, {"singers": ["kaka", "toshi"]}) == {"film": "don", "film_sure": True, "singers": ["toshi"], "year": 2021}


def test_a_title_and_a_film_can_go():
    body, shelves = shipped()
    corrections.apply(body, shelves, [Fix("Mahiya", "Pritam", 1732271402, 1842083808, called="Maahiya", film="-")])
    assert body["songs"][0][:3] == [1842083808, "Maahiya", -1] and body["moved"] == [[1732271402, 1842083808, "Mahiya"]]
    assert shelves[1842083808 % SHELVES]["1842083808"][0] == [1, 900, SINGER]


def test_a_film_without_songs_goes():
    body, shelves = shipped()
    corrections.apply(body, shelves, [Fix("Private Party", "Toshi", 302, 302, film="Awarapan", year=2007), Fix("Khaike Paan", "Kaka", 303, 303, film="Donn")])
    assert body["films"] == [["Awarapan", 1], ["Donn", 1]] and [s[2] for s in body["songs"]] == [0, 0, 0, 1]


def test_a_number_that_another_song_has_is_refused():
    with pytest.raises(ValueError, match="belongs to row 1"):
        corrections.apply(*shipped(), [Fix("Mahiya", "Pritam", 1732271402, 301)])
    with pytest.raises(ValueError, match="is not in the list"):
        corrections.apply(*shipped(), [Fix("Mahiya", "Pritam", 5, 6)])
    with pytest.raises(ValueError, match="is not in the list"):
        corrections.apply(*shipped(), [Fix("Another Song", "Pritam", 301, 6)])


def test_the_list_is_read_strictly(tmp_path):
    file = tmp_path / "corrections.tsv"
    line = "Mahiya\tPritam\t5\t6\t\t\t2007\t\t\t\twrong song\n"
    file.write_text("# head\n" + line, encoding="utf8")
    assert corrections.load(file) == [Fix("Mahiya", "Pritam", 5, 6, year=2007)]
    for wrong in (line + line, line + "Else\tPritam\t6\t7\t\t\t\t\t\t\tchain\n", "Mahiya\tPritam\t5\t6\t\t\t2007\t\t\t\t\n"):
        file.write_text(wrong, encoding="utf8")
        with pytest.raises(ValueError):
            corrections.load(file)


def test_the_real_list_and_the_shipped_files_agree():
    fixes = corrections.load()
    assert len(fixes) > 100
    mahiya = next(f for f in fixes if f.old == 1732271402)
    assert (mahiya.title, mahiya.number) == ("Mahiya", 1842083808)
    assert corrections.for_song(fixes, {"title": "Mahiya", "singers": ["suzanne d'mello", "pritam"]}) == mahiya
    assert corrections.for_song(fixes, {"title": "Mahiya", "singers": ["somebody else"]}) is None


def test_an_old_number_on_the_chart_brings_no_new_song():
    from nextsong.incoming import Incoming, Places, add_all

    shop = Shop([Song(9, "Mahiya", -1, (0,), 2007, "hi")], {0: []})
    shop.row_of[5] = 0
    places = Places([], ["Pritam"], {0})
    assert add_all(shop, places, [Incoming(5, "Maahi", "Toshi", "Maahi - Single", 2024, "Bollywood", False)]) == []
    assert len(add_all(shop, places, [CHART[1]])) == 1


def test_the_versions_on_disk_can_be_corrected(tmp_path):
    body, shelves = shipped()
    corrections.apply(body, shelves, FIXES)
    extend.write(body, shelves, "v2", "2026-12-24", tmp_path)
    again, lists = extend.read(tmp_path / "v2")
    assert again["moved"] == body["moved"] and lists == shelves


def on_the_site():
    site = Path(__file__).parents[2] / "site/public/data"
    return json.loads((site / json.loads((site / "version.json").read_text())["version"] / "songs.json").read_text(encoding="utf8"))


def test_an_old_recording_has_its_own_year_on_the_site():
    """Each of them stood with the year of a newer film or edition. The source of each year is in corrections.tsv."""
    years = {s[0]: s[4] for s in on_the_site()["songs"]}
    assert {n: years[n] for n in OLD_RECORDINGS} == OLD_RECORDINGS


def test_every_corrected_year_and_film_is_on_the_site():
    body = on_the_site()
    songs = {s[0]: s for s in body["songs"]}
    fixes = corrections.load()
    assert not [f.title for f in fixes if f.year and songs[f.number][4] != max(f.year, 0)]
    films = {f.title: body["films"][songs[f.number][2]][0] for f in fixes if f.film and f.film != corrections.NONE}
    assert films == {f.title: f.film for f in fixes if f.title in films} and films["Nakhrewali"] == "New Delhi"


def test_a_song_names_only_those_who_sing_on_the_recording_that_plays():
    body = on_the_site()
    names = {s[0]: [body["singers"][k] for k in s[3]] for s in body["songs"]}
    fixes = [f for f in corrections.load() if f.without]
    assert not [f.title for f in fixes if set(f.without.split(", ")) & set(names[f.number])]
    assert not [f.title for f in fixes if not names[f.number]]  # and somebody is left
    assert names[1274602956] == ["Kishore Kumar", "Asha Bhosle"]  # Yeh Raaten Yeh Mausam: not the band Sanam, who sang it in 2014
    assert "A. R. Rahman" not in names[1106994426]  # Rehnuma from Rocky Handsome


def test_the_songs_of_one_film_have_its_year_and_its_language():
    body = on_the_site()
    songs = {s[0]: s for s in body["songs"]}
    assert (songs[1338726657][4], songs[1748639658][4]) == (1968, 2024)  # Likhe Jo Khat Tujhe, Laage Ura Dhura
    assert {songs[n][4] for n in (874449065, 874449062)} == {2006}  # Jatra
    assert {songs[n][5] for n in (1753227898, 1753227895, 1753227897)} == {"ml"}  # Anwar
