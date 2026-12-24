import bz2
import io
import tarfile

import pytest

from nextsong.wikidata import Released
from nextsong.years import YEARS, open_years, recording_years

A, B, C, D, OLD, NOWHERE = (f"{c * 8}-0000-4000-8000-000000000000" for c in "abcdef")
AT = "2026-12-16 00:28:11.465666+00"
NEXT = YEARS[-1] + 1


def recording(number, gid, name="Kesariya"):
    return f"{number}\t{gid}\t{name}\t7\t268000\t\t0\t{AT}\tf"


def track(recording, medium, name="Kesariya"):
    return f"{recording}{medium}\t{NOWHERE}\t{recording}\t{medium}\t1\tA1\t{name}\t7\t\\N\t0\t{AT}\tf"


def medium(number, release):
    return f"{number}\t{release}\t1\t\\N\t\t0\t\\N\t12\t{NOWHERE}"


def release(number, status="1"):
    return f"{number}\t{NOWHERE}\tBrahmāstra\t7\t70\t{status}\t\\N\t\\N\t\\N\t\\N\t\t0\t-1\t{AT}"


# Recording 1 is on release 100 (2003) and on the older 200 (1998). Every medium has ten times less than its release.
TABLES = {
    "medium": [medium(10, 100), medium(20, 200), medium(30, 300)],
    "recording": [recording(1, A), recording(2, B), recording(3, C), recording(4, D)],
    "recording_gid_redirect": [f"{OLD}\t1\t{AT}"],
    "release": [release(100), release(200, "\\N"), release(300)],
    "release_country": ["100\t99\t2003\t5\t\\N", "100\t222\t2004\t\\N\t\\N", "300\t99\t\\N\t\\N\t\\N"],
    "release_unknown_country": ["200\t1998\t\\N\t\\N"],
    "track": [track(1, 10), track(1, 20), track(2, 10), track(3, 30)],
}


def pack(folder, schema="31\n", order=None, **changed):
    """A tiny file like mbdump.tar.bz2. A table that is None is left out."""
    tables = {name: rows for name, rows in (TABLES | changed).items() if rows is not None}
    files = {"TIMESTAMP": f"{AT}\n", "SCHEMA_SEQUENCE": schema, "mbdump/artist": "1\tnot read\n"}
    files |= {f"mbdump/{name}": "\n".join(tables[name]) + "\n" for name in order or sorted(tables)}
    file = folder / "mbdump.tar.bz2"
    with tarfile.open(file, "w:bz2") as tar:
        for name, text in files.items():
            head = tarfile.TarInfo(name)
            head.size = len(text.encode())
            tar.addfile(head, io.BytesIO(text.encode()))
    return file


def years(file, *wanted):
    return recording_years(file, wanted, log=lambda text: None)


def test_the_earliest_release_counts_with_or_without_a_country(tmp_path):
    file = pack(tmp_path)
    assert years(file, A, B) == {A: 1998, B: 2003}
    assert list(tmp_path.iterdir()) == [file]  # nothing is unpacked to disk


def test_no_date_no_track_and_an_unknown_id_give_no_year(tmp_path):
    assert years(pack(tmp_path), C, D, NOWHERE) == {}
    assert years(pack(tmp_path)) == {}


def test_an_id_that_was_merged_into_another_is_found(tmp_path):
    file = pack(tmp_path)
    assert years(file, OLD) == {OLD: 1998}
    assert years(file, OLD, A) == {OLD: 1998, A: 1998}


@pytest.mark.parametrize("wrong", [1900, 1929, NEXT])
def test_a_year_that_cannot_be_right_is_passed_over(tmp_path, wrong):
    file = pack(tmp_path, release_unknown_country=[f"200\t{wrong}\t1\t1"], release_country=["100\t99\t2003\t5\t1", f"300\t99\t{wrong}\t1\t1"])
    assert years(file, A, C) == {A: 2003}


def test_the_first_and_the_last_possible_year_count(tmp_path):
    file = pack(tmp_path, release_unknown_country=["200\t1930\t1\t1", f"300\t{YEARS[-1]}\t1\t1"])
    assert years(file, A, C) == {A: 1930, C: YEARS[-1]}


def test_a_release_that_never_came_out_does_not_count(tmp_path):
    assert years(pack(tmp_path, release=[release(100), release(200, "6"), release(300)]), A) == {A: 2003}


def test_quotes_tabs_line_ends_and_backslashes_in_names_do_no_harm(tmp_path):
    names = ['Kun Faya Kun (From "Rockstar', "one\\ttwo\\nthree\\\\", "\\\\N", '\'केसरिया, "x"']
    songs = [recording(n, gid, name) for n, gid, name in zip((1, 2, 3, 4), (A, B, C, D), names, strict=True)]
    file = pack(tmp_path, recording=songs, track=[track(n, 20, name) for n, name in zip((1, 2, 3, 4), names, strict=True)])
    assert years(file, A, B, C, D) == dict.fromkeys((A, B, C, D), 1998)


def test_the_order_of_the_tables_does_not_matter(tmp_path):
    names = sorted(TABLES)
    for order in (names, names[::-1], ["recording", "track", *(n for n in names if n not in ("recording", "track"))]):
        assert years(pack(tmp_path, order=order), A, B, OLD) == {A: 1998, B: 2003, OLD: 1998}


@pytest.mark.parametrize("name", sorted(TABLES))
def test_a_missing_table_is_an_error(tmp_path, name):
    with pytest.raises(ValueError, match=f"lacks .'{name}'"):
        years(pack(tmp_path, **{name: None}), A)


@pytest.mark.parametrize("name", sorted(TABLES))
def test_a_table_with_another_number_of_columns_is_an_error(tmp_path, name):
    with pytest.raises(ValueError, match="columns"):
        years(pack(tmp_path, **{name: [row + "\t1" for row in TABLES[name]]}), A)


def test_a_newer_version_of_the_tables_is_an_error(tmp_path):
    with pytest.raises(ValueError, match="version 32"):
        years(pack(tmp_path, schema="32\n"), A)


def test_a_file_that_was_cut_off_is_an_error(tmp_path):
    file = pack(tmp_path)
    file.write_bytes(file.read_bytes()[:-60])
    with pytest.raises(EOFError):
        years(file, A)


def test_a_file_of_several_packed_streams_can_be_read(tmp_path):
    file = pack(tmp_path)
    plain = bz2.decompress(file.read_bytes())
    file.write_bytes(b"".join(bz2.compress(plain[i : i + 5000]) for i in range(0, len(plain), 5000)))
    assert years(file, A) == {A: 1998}


FILMS = Released([("Don", 1978), ("Don", 2006), ("Jab We Met", 2007), ("Awarapan", 2007), ("Soon", NEXT), ("Hungama", 1971), ("Hungama", 2003), ("愛", 2024)])


def song(film="", *mbids, sure=True, **more):
    return {"title": "x", "singers": ["y"], "film": film, "film_sure": sure and bool(film), "mbids": list(mbids), **more}


def one(film="", *found, sure=True):
    """The year of one song for which MusicBrainz knows the years `found`."""
    recorded = dict(zip((A, B, C), found, strict=False))
    return open_years([song(film, *recorded, sure=sure)], FILMS, recorded)[0]


def test_a_film_with_a_name_of_its_own_gives_its_year():
    assert one("jab we met") == 2007
    assert one("Jab We Met", 2019) == 2007  # the song came out again on a collection


def test_without_a_sure_film_the_earliest_year_from_musicbrainz_counts():
    assert one("", 2015, 2012, 2019) == 2012
    assert one("jab we met", 2015, sure=False) == 2015
    assert one("", 1900, NEXT, 2015) == 2015
    assert one("") == 0 and one("", 1900) == 0


def test_ids_that_musicbrainz_does_not_date_are_passed_over():
    assert open_years([song("", A, B), song("", C)], FILMS, {B: 2011}) == [2011, 0]


def test_of_several_films_the_nearest_possible_one_counts():
    assert one("don", 2006) == 2006 and one("don", 2007) == 2006
    assert one("don", 2005) == 2006  # songs may come out before their film
    assert one("don", 1978) == 1978
    assert one("don", 1995) == 1978  # nearer to 2006, but a song cannot be older than its film


def test_if_it_is_not_clear_which_film_is_meant_there_is_no_year():
    assert one("don", 2012) == 0  # a collection, with a song from 1978 or from 2006
    assert one("don") == 0


def test_a_song_older_than_all_films_of_that_name_keeps_its_own_year():
    assert one("don", 1965) == 1965


def test_a_film_that_wikidata_does_not_know_leaves_the_year_from_musicbrainz():
    assert one("unknown film", 2014) == 2014 and one("unknown film") == 0
    assert one("awarapan 2", 2026) == 2026 and one("awarapan 2") == 0  # not 2007, the year of the first part
    assert one("காதல்", 2004) == 2004  # nothing is left of this name after `fold`, as of the one in the list


def test_years_corrected_by_hand_come_first():
    assert one("hungama") == one("hungama", 1971) == 2003
    assert one("raja hindustani", 2010) == 1996


def test_a_film_that_is_not_out_yet_does_not_date_a_song_that_is():
    assert one("soon", YEARS[-1]) == YEARS[-1] and one("soon") == 0


def test_what_comes_from_apple_is_never_read():
    songs = [song("jab we met", A), song("don", B), song("don"), song("", C), song("")]
    recorded = {A: 2019, B: 2006, C: 2015}
    right = [2007, 2006, 0, 2015, 0]
    wrong = {"apple": 1977, "year": 1977, "explicit": True, "sure_language": "ta"}
    assert open_years(songs, FILMS, recorded) == right
    assert open_years([s | wrong for s in songs], FILMS, recorded) == right
