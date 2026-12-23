from nextsong.films import film_groups


def song(film, singers, sure=False, year=0):
    return {"film": film, "singers": singers, "film_sure": sure, "year": year}


def test_songs_of_a_film_hold_together_even_with_different_composers():
    kabir = [
        song("kabir singh", ["arijit singh", "mithoon"], True, 2019),
        song("kabir singh", ["sachet tandon", "sachet-parampara"], True, 2019),
        song("kabir singh", ["vishal mishra"], True, 2019),
        song("kabir singh", ["parampara tandon", "sachet-parampara"], False),
    ]
    assert set(film_groups(kabir)) == {0}


def test_the_same_name_can_be_another_film_or_a_single():
    rows = [
        song("rockstar", ["mohit chauhan", "a. r. rahman"], True, 2011),
        song("rockstar", ["a. r. rahman"]),
        song("rockstar", ["some rapper"]),
        song("don", ["kishore kumar"], True, 1978),
        song("don", ["shaan"], True, 2006),
        song("best of arijit singh", ["arijit singh"]),
        song("", ["arijit singh"]),
    ]
    a = film_groups(rows).tolist()
    assert a[0] == a[1] != a[2] and a[3] != a[4] and a[5] == a[6] == -1
