from nextsong.rank import ENGINE, FILM, GUESS, NEW, PLAYED, POPULAR, SINGER, SPARE, Factors, Shop, Song, five, from_clues, picks

PLACES = [(0, 0), (0, 1), (0, 2), (0, 3), (1, 0), (2, 0), (3, 4), (4, 5)]


def shop():
    songs = [Song(100 + i, f"s{i}", film, (singer,), 2020, "hi") for i, (film, singer) in enumerate(PLACES)]
    return Shop(songs, {0: [(1, 900, FILM), (2, 800, FILM), (3, 700, FILM), (4, 600, PLAYED)], 7: [(3, 1000, PLAYED), (1, 10, PLAYED)]})


def test_best_first_with_two_per_film_and_a_popular_fill():
    out = picks(shop(), [0])
    assert [p.row for p in out] == [1, 2, 4, 5, 6]  # row 3 would be a third song of film 0
    assert [p.reason for p in out] == [FILM, FILM, PLAYED, POPULAR, POPULAR]
    assert out[0].because == 0 and out[-1].because == -1


def test_last_songs_add_up_with_fading():
    out = picks(shop(), [0, 7])
    # song 3: 1000 + 0.7 * 700 = 1490; song 1: 10 + 0.7 * 900 = 640; song 2: 560; song 4: 420
    assert [p.row for p in out][:3] == [3, 1, 4]
    assert out[0].because == 7 and out[1].because == 0


def test_a_skip_halves_the_singer_and_the_film_and_never_returns():
    out = picks(shop(), [0], [1])
    assert 1 not in [p.row for p in out]
    assert [p.row for p in out][:3] == [4, 2, 3]  # film 0 is halved: 600, 400, 350


def test_no_visit_gives_nothing():
    assert picks(shop(), []) == []


def test_clues_of_a_new_song_by_hand():
    found = from_clues(shop(), Song(900, "new", 1, (4,), 2026, "hi"))
    # Film 1 holds only row 4, singer 4 only row 6, and all 8 rows are Hindi with weights 1/20 ... 1/27.
    talk = sum(1 / (r + 20) for r in range(8))
    assert found[0] == (4, 400_000 + round(200_000 / 24 / talk), FILM)
    assert found[1] == (6, 400_000 + round(200_000 / 26 / talk), SINGER)
    assert found[2][0] == 0 and found[2][2] == POPULAR and len(found) == 8


def test_learned_clues_by_hand():
    clues = Factors(language=2000, years=[3000, 1500, 1000], no_year=500)
    songs = [Song(1, "a", -1, (0,), 2026, "hi"), Song(2, "b", 0, (1,), 2025, "ta"), Song(3, "c", -1, (2,), 0, "hi"), Song(4, "d", -1, (3,), 1990, "hi")]

    def learned(year, factors):
        song = Song(900, "new", 0, (9,), year, "hi")
        plain, found = from_clues(Shop(songs, {}), song), from_clues(Shop(songs, {}, clues=clues), song)
        up = {r: (p + 200) * factors[r] for r, p, _ in plain}
        total = sum(up[r] for r in sorted(up))
        assert {r: p for r, p, _ in found} == {r: int(x / total * 1e6 + 0.5) for r, x in up.items()}
        assert {r: w for r, _, w in found} == {r: w for r, _, w in plain}  # the reasons stay

    # same language 2 and same year 3 | one year apart 1.5 | same language 2, no year 0.5 | same language 2, far apart 1
    learned(2026, [6.0, 1.5, 1.0, 2.0])
    learned(0, [2.0, 1.0, 2.0, 2.0])  # a song without a year: the years say nothing


def test_five_cards():
    s = shop()
    cards = five(s, [0], [], [], 0.0)
    assert [(c.row, c.src) for c in cards] == [(1, ENGINE), (2, ENGINE), (4, ENGINE), (5, ENGINE), (3, SPARE)]
    assert five(s, [0], [], [], 0.999)[4].row == 7
    a = s.add_new(Song(901, "chart one", -1, (9,), 2026, "hi"))
    b = s.add_new(Song(902, "chart two", -1, (0,), 2026, "hi"))
    s.add_new(Song(903, "tamil", -1, (0,), 2026, "ta"))
    assert [(c.row, c.reason, c.src) for c in five(s, [0], [], [], 0.0)][3] == (b, SINGER, NEW)
    assert [(c.row, c.reason, c.src) for c in five(s, [0], [b], [b], 0.0)][3] == (a, GUESS, NEW)
    assert len({c.row for c in five(s, [b, 0], [4], [4], 0.5)} & {b, 0, 4}) == 0
    assert s.popular("hi") == list(range(8))  # chart songs are not in the popular list


def test_no_version_of_a_song_comes_twice():
    songs = [Song(i, t, -1, (i,), 2020, "hi") for i, t in enumerate(["Tum Se Hi", "Tum Se Hi (instrumental)", "Kesariya - Remix", "Kesariya", "Other"])]
    s = Shop(songs, {0: [(1, 900, PLAYED), (2, 800, PLAYED), (3, 700, PLAYED), (4, 100, PLAYED)]})
    assert [p.row for p in picks(s, [0])] == [2, 4]
    assert [p.row for p in picks(s, [0], [], [3])] == [4]  # was on a card before


def test_a_language_without_songs_still_gets_cards():
    s = Shop([Song(i, f"Song {i}", -1, (i,), 2020, "hi") for i in range(8)], {})
    row = s.add_new(Song(99, "Foreign", -1, (50,), 2026, ""))
    assert [p.row for p in picks(s, [row])] == [0, 1, 2, 3, 4] and len(five(s, [row], [], [], 0.5)) == 5
