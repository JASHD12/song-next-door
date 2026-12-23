from test_apple import song, track

from nextsong.apple import Matcher
from nextsong.wikidata import Released

FILMS = Released([("Don", 1978), ("Don", 2006), ("Kapoor & Sons", 2016), ("Jab We Met", 2007), ("Woh Kaun Thi?", 1964), ("Her", 2013)])


def test_the_nearest_film_of_that_name_counts():
    assert FILMS.year("don", 2005) == 2006 and FILMS.year("don", 1980) == 1978
    assert FILMS.year("kapoor & sons since 1921", 2016) == 2016
    assert FILMS.year("her story", 2013) == 0  # a short name is not enough
    assert FILMS.year("don", 1950) == 0 and FILMS.year("unknown", 2000) == 0
    assert FILMS.year("raja hindustani", 2026) == 1996  # corrected by hand


def test_an_older_film_with_fewer_songs_keeps_its_year():
    kal = "Love Aaj Kal (Original Motion Picture Soundtrack)"
    tracks = [track(i, f"Song {i}", "Pritam", kal, year=2020) for i in range(6)] + [track(9, "Dooriyan", "Pritam", kal, year=2009)]
    m = Matcher(tracks, {})
    s = {**song("Dooriyan", ["pritam"], "love aaj kal"), "film_sure": True}
    assert m.year(s, m.find(s), Released([("Love Aaj Kal", 2009), ("Love Aaj Kal", 2020)])) == 2009


def test_one_wrong_date_loses_against_the_rest_of_the_soundtrack():
    met = "Jab We Met (Original Motion Picture Soundtrack)"
    tracks = [track(i, f"Song {i}", "Pritam", met, year=2007) for i in range(6)] + [track(9, "Ye Ishq Hai", "Pritam", met, year=2005)]
    m = Matcher(tracks, {})
    s = {**song("Ye Ishq Hai", ["pritam"], "jab we met"), "film_sure": True}
    assert m.year(s, m.find(s), Released([])) == 2007
    old = Matcher([track(1, "Lag Ja Gale", "Lata Mangeshkar", "Woh Kaun Thi? (Original Motion Picture Soundtrack)", year=1955)], {})
    s = {**song("Lag Ja Gale", ["lata mangeshkar"], "woh kaun thi"), "film_sure": True}
    assert old.year(s, old.find(s), FILMS) == 1964


def test_a_single_keeps_its_own_year_on_a_later_album():
    tracks = [track(i, f"Song {i}", "Badshah", "ONE", year=2018) for i in range(6)] + [track(9, "Dj Waley Babu", "Badshah", "ONE", year=2015)]
    m = Matcher(tracks, {})
    s = {**song("Dj Waley Babu", ["badshah"], "one"), "film_sure": False}
    assert m.year(s, m.find(s), Released([])) == 2015
