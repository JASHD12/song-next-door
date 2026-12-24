import copy
from types import SimpleNamespace

from nextsong import extend
from nextsong.rank import FILM, GUESS, PLAYED, SINGER, Factors, Shop, Song
from nextsong.site import SHELVES

CLUES = Factors(1000, [1000], 1000)
WRITTEN = {"people": {"x": "Mr X", "y": "Ms Y", "z": "Z", "m": "Maker"}, "films": {"f": "Film", "g": "Other Film"}}


def shipped():
    body = {
        "languages": {"hi": "Hindi"},
        "films": [["Film", 1]],
        "singers": ["Mr X", "Maker"],
        "music": [1],
        "songs": [[10, "One", 0, [0, 1], 2020, "hi", 0], [11, "Two", -1, [0], 2021, "hi", 0], [12, "Gone", -1, [0], 2021, "hi", 0]],
    }
    shelves = {n: {} for n in range(SHELVES)}
    shelves[10]["10"] = [[1, 500, 0]]
    return body, shelves


def newest():
    # "Two" has another number now, "Gone" is missing. 20 and 21 are Marathi. Hindi is full, English is never added.
    songs = [
        Song(10, "One", 0, (0, 1), 2020, "hi"),
        Song(99, "Two (Remastered)", -1, (0,), 2021, "hi"),
        Song(22, "Hindi song", -1, (2,), 2022, "hi"),
        Song(20, "Marathi one", 0, (2, 3), 2023, "mr"),
        Song(21, "Marathi two", 1, (2,), 2024, "mr"),
        Song(23, "English", -1, (2,), 2024, "en"),
    ]
    lists = {3: [(4, 900, FILM), (1, 800, PLAYED), (2, 700, PLAYED), (0, 600, FILM)], 4: [(3, 900, SINGER), (0, 300, SINGER)]}
    made = SimpleNamespace(singers=["x", "m", "y", "z"], films=[("f", 1), ("g", 0)], music=frozenset({1, 3}))
    return made, Shop(songs, lists)


def test_old_songs_stay_and_new_ones_come_behind_them():
    body, shelves = shipped()
    before = copy.deepcopy((body, shelves))
    assert extend.add(body, shelves, *newest(), WRITTEN, CLUES, full=2) == 2
    assert body["songs"][:3] == before[0]["songs"] and shelves[10]["10"] == before[1][10]["10"]
    assert body["singers"] == ["Mr X", "Maker", "Ms Y", "Z"] and body["music"] == [1, 3]
    assert body["films"] == [["Film", 1], ["Other Film", 0]]
    assert body["songs"][3:] == [[20, "Marathi one", 0, [2, 3], 2023, "mr", 0], [21, "Marathi two", 1, [2], 2024, "mr", 0]]
    assert list(body["languages"])[:2] == ["hi", "mr"] and body["clues"] == vars(CLUES)
    # "Two" is found by its title and singer, the Hindi song that did not come in is left out, and no reason is untrue.
    assert shelves[20]["20"] == [[4, 900, SINGER], [1, 800, PLAYED], [0, 600, FILM]]
    assert shelves[21]["21"] == [[3, 900, SINGER], [0, 300, GUESS]]


def test_files_can_be_read_again(tmp_path):
    body, shelves = shipped()
    extend.add(body, shelves, *newest(), WRITTEN, CLUES, full=2)
    extend.write(body, shelves, "v2", "2026-12-24", tmp_path)
    again, lists = extend.read(tmp_path / "v2")
    assert again == body | {"version": "v2", "made": "2026-12-24"} and lists == shelves


def test_foreign_songs_come_alone_and_stand_last_among_the_languages():
    body, shelves = shipped()
    before = copy.deepcopy((body, shelves))
    made, shop = newest()
    shop.songs[5] = Song(23, "English", -1, (2,), 2024, extend.WORLD)
    shop.next[5] = [(0, 900, PLAYED), (3, 800, PLAYED)]  # Marathi one does not come in, so it cannot stand in the list
    assert extend.add(body, shelves, made, shop, WRITTEN, CLUES, foreign=True) == 1
    assert body["songs"][:3] == before[0]["songs"] and body["songs"][3][0] == 23 and shelves[10]["10"] == before[1][10]["10"]
    assert shelves[23 % SHELVES]["23"] == [[0, 900, PLAYED]]
    assert list(body["languages"])[:2] == ["hi", extend.WORLD] and body["languages"][extend.WORLD] == "International"
