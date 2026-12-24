import json

import numpy as np
import pyarrow as pa
import pyarrow.parquet as pq

from nextsong import songs, world
from nextsong.rank import GUESS, PLAYED, WORLD, Factors, Shop, Song, five, from_clues, picks
from nextsong.score import Plays
from nextsong.trial import make_guesses

START = 1_780_000_000
ARTISTS = [("Arijit Singh", "in1"), ("Earth, Wind & Fire", "f1"), ("Shakira", "f2"), ("Nobody", "n1"), ("Lana", "f3"), ("Raja", "f4")]
PLAYED_BY_ALL = [  # credit, title, artist ids
    ("Earth, Wind & Fire", "September", ["f1"]),
    ("Shakira", "Loca (Remix)", []),
    ("Arijit Singh, Shakira", "Duo", ["in1", "f2"]),
    ("Arijit Singh", "Kesariya", []),
    ("Nobody", "Zap", ["n1"]),
    ("Lana ft Shakira", "Zed", ["f3", "f2"]),
    ("Raja", "Unsaid", []),
]


def raw(folder, listeners=5):
    (folder / "listens").mkdir()
    (folder / "wanted.json").write_text(json.dumps({"ids": ["in1"], "names": ["arijit singh", "raja"], "listeners": [1]}))
    (folder / "artist_names.json").write_text(json.dumps(ARTISTS))
    n = len(ARTISTS)
    np.savez(folder / "top_artists.npz", users=np.array([1]), starts=np.array([0, n]), artists=np.arange(n), plays=np.ones(n, int))
    (folder / "artist_country.tsv").write_text("in1\tIN\tx\nf1\tUS\tx\nf2\tCO\tx\nf3\tUS\tx\nf4\tID\tx\n")
    rows = [(who, START + i * 200, c, t, ids) for who in range(listeners) for i, (c, t, ids) in enumerate(PLAYED_BY_ALL)]
    who, time, credit, title, ids = zip(*rows, strict=True)
    empty = pa.array([None] * len(rows), pa.string())
    table = pa.table({
        "user_id": pa.array(who), "listened_at": pa.array(time), "artist_name": pa.array(credit), "release_name": pa.array(["Al"] * len(rows)),
        "recording_name": pa.array(title), "recording_mbid": empty, songs.IDS: pa.array(ids, pa.list_(pa.string())),
    })  # fmt: skip
    pq.write_table(table, folder / "listens/0.parquet")
    return folder


def test_foreign_songs_and_ours_are_told_apart(tmp_path):
    raw(tmp_path)
    ours = songs.load(tmp_path / "listens", {"in1"}, {"arijit singh", "raja"})
    foreign = world.load(tmp_path, 5, cores=1, log=lambda _: None)
    plays, facts = songs.build(world.both(ours, foreign), {})
    # Nobody has no country, so nobody knows. Raja without an id is the Indian one. A name with commas stays one name.
    assert {f["title"]: (f["foreign"], f["singers"]) for f in facts} == {
        "September": (True, ["earth, wind & fire"]),
        "Loca (Remix)": (True, ["shakira"]),
        "Duo": (False, ["arijit singh", "shakira"]),
        "Kesariya": (False, ["arijit singh"]),
        "Zed": (True, ["lana", "shakira"]),
        "Unsaid": (False, ["raja"]),
    }
    assert len(plays.song) == 30


def test_songs_with_few_listeners_are_not_read(tmp_path):
    raw(tmp_path, listeners=4)
    assert world.load(tmp_path, 5, cores=1, log=lambda _: None).num_rows == 0


def test_noises_are_no_songs():
    fact = {"title": "Rain Sounds for Sleep", "film": "", "singers": ["x"]}
    assert world.no_song(fact) and not world.no_song(fact | {"title": "Have You Ever Seen the Rain"})


def shop():
    rows = [Song(1, "One", -1, (0,), 2020, "hi"), Song(2, "Two", -1, (1,), 2020, "hi"), Song(3, "Three", -1, (2,), 2020, WORLD), Song(4, "Four", -1, (0,), 2020, WORLD)]
    lists = {0: [(1, 100, PLAYED)], 1: [(0, 500, PLAYED)], 2: [(3, 900, PLAYED), (0, 400, PLAYED)], 3: [(2, 800, GUESS)]}
    return Shop(rows, lists, clues=Factors(1000, [1000], 1000))


def test_no_foreign_song_follows_an_indian_one():
    s = shop()
    assert [p.row for p in picks(s, [0])] == [1]
    assert [p.row for p in picks(s, [2, 0])] == [1]  # also not because of the song before
    assert [p.row for p in picks(s, [1, 2])] == [3, 0]  # the Indian song before does not count
    assert [p.row for p in picks(s, [1, 2, 0, 3])] == []  # but none of the visit comes again
    assert [p.row for p in picks(s, [2])] == [3, 0]  # the other way round is allowed
    assert {c.row for c in five(s, [0], [], [], 0.5)} == {1}
    # A new song by a singer who has a foreign song on the site, too
    assert [row for row, _, _ in from_clues(s, Song(9, "New", -1, (0,), 2026, "hi"))] == [0, 1]
    assert s.popular("") == [0, 1] and s.popular(WORLD) == [2, 3]


def test_only_some_songs_may_be_the_hidden_one():
    n = np.array
    plays = Plays(n([0] * 6), n([0] * 6), n([0, 1, 2, 3, 4, 5]), n([5] * 6), n([-1] * 6), 6)
    g = make_guesses(plays, 0, 9, least=1, fits=n([True, False, True, False, False, True]))
    assert g.answer.tolist() == [2, 5] and g.visits == [[0, 1], [0, 1, 2, 3, 4]]
