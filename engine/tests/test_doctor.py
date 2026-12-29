import json
import re
import urllib.request

import pytest

from lab.doctor import answers, collect, finder, model, page, researcher, sceptic, split, trial, work, writer
from lab.doctor.facts import Known, Played, Song, Track, alike, played_of, songs_of
from lab.doctor.finder import COVER, DOUBLE, FILM, LANGUAGE, RECORDING, SINGER, YEAR, Finding
from lab.doctor.researcher import Case, Proof, Researcher
from lab.doctor.sceptic import Opinion, Word
from nextsong.corrections import Fix, load
from nextsong.wikidata import Released


@pytest.fixture(autouse=True)
def no_network(monkeypatch):
    def never(*_, **__):
        raise AssertionError("a test must not use the network")

    monkeypatch.setattr(urllib.request, "urlopen", never)


REAL = Played("mb-1", "Saiyyan", ("Kailash Kher",), "Jhoomo Re", 2007, 345.0, (443134288,))
SONG = Song(0, 1, "Saiyyan", ("Kailash Kher",), "Jhoomo Re", False, 2023, "hi", False, ("mb-1",), 80, "Saiyyan", ("kailash kher",), ("jhoomo re",))
RIGHT = Track(443134288, "Saiyyan", "Kailash Kher", "Kailasa Jhoomo Re", 2007, 345.4)
TREND = Track(1, "Saiyyan (Trending Version)", "Kailash Kher, Paresh Kamath", "Saiyyan (Trending Version) - Single", 2023, 62.6)


def known(song=SONG, track=TREND, played=(REAL,), more=()):
    return Known([song, *more], {track.number: track} if track else {}, {p.id: p for p in played})


def case(kind=RECORDING, why=("another length",), song=SONG, track=TREND, played=(REAL,), found=(RIGHT,), **more):
    return Case(song, Finding(song.row, kind, tuple(why), more.pop("row", -1)), track, list(played), list(found), **more)


def changed(thing, **values):
    return type(thing)(**{**vars(thing), **values})


# --- facts


def test_a_song_finds_what_listeners_played():
    body = {"songs": [[5, "Mahiya", 0, [0], 2007, "hi", 0]], "films": [["Awarapan", 1]], "singers": ["Suzanne D’Mello"]}
    heard = [
        {"title": "Mahiya", "singers": ["badshah"], "listeners": 900, "mbids": ["x"], "film": "", "film_sure": False, "films": []},
        {"title": "Mahiya", "singers": ["suzanne d'mello"], "listeners": 155, "mbids": ["y"], "film": "awarapan", "film_sure": True, "films": ["awarapan", "princess"]},
    ]
    song = songs_of(body, heard)[0]
    assert (song.heard, song.heard_films, song.film, song.film_sure) == (("y",), ("awarapan", "princess"), "Awarapan", True)


def test_a_link_to_an_album_is_no_number_of_a_song():
    def linked(*urls):
        return played_of("a", {"recording": {"name": "X", "length": 264000, "url_rels": [{"url": u} for u in urls]}}).apple

    assert linked("https://music.apple.com/in/song/1615392987") == (1615392987,)
    assert linked("https://music.apple.com/in/album/x/123?i=456", "https://music.apple.com/in/song/a-name/789") == (456, 789)
    assert linked("https://music.apple.com/in/album/x/123", "https://open.spotify.com/track/1") == ()
    assert played_of("a", {}) is None


def test_two_spellings_of_one_person():
    assert alike(["Mohammed Rafi"], ["Mohd. Rafi"]) and alike(["Chinmayi"], ["Chinmayi Sripada"]) and alike(["Rahul Dev Burman"], ["Asha Bhosle, R.D. Burman"])
    assert not alike(["Kishore Kumar"], ["Amit Kumar"]) and not alike(["KK"], ["KK Singh"])


def test_two_runs_at_once_are_refused(tmp_path):
    lock = collect.alone(tmp_path)
    with pytest.raises(SystemExit, match="already"):
        collect.alone(tmp_path)
    lock.close()
    collect.alone(tmp_path).close()


# --- finder


def test_a_wrong_recording_shows_in_its_words_and_its_length():
    assert "another length" in finder.recording(SONG, known()) and len(finder.recording(SONG, known())) > 1
    same_words = changed(TREND, title="Saiyyan", album="Jhoomo Re", credit="Kailash Kher")
    assert finder.recording(SONG, known(track=same_words)) == ["another length"]
    mended = changed(SONG, number=RIGHT.number, year=2007)
    assert finder.recording(mended, known(song=mended, track=RIGHT)) == []
    assert finder.recording(SONG, known(track=None)) == ["Apple does not have it"]


def test_a_song_without_a_number_of_apples_is_left_alone():
    assert finder.recording(changed(SONG, number=900_001), known()) == []


def test_lengths_of_versions_do_not_count():
    live = changed(REAL, id="mb-2", title="Saiyyan (live)", seconds=62.0)
    assert finder.lengths(changed(SONG, heard=("mb-2", "mb-1")), known(played=(REAL, live))) == [REAL]


def test_a_year_needs_somebody_who_knows_better():
    assert finder.year(SONG, known(), None) == ["it was out before this year"]
    assert finder.year(changed(SONG, year=2008), known(), None) == []
    film = changed(SONG, film="Parasmani", film_sure=True, year=1989)
    old = changed(REAL, year=1963)
    assert "two sources name another year" in finder.year(film, known(played=(old,), track=changed(TREND, year=1989)), Released([("Parasmani", 1963)]))


def test_the_same_song_in_two_rows():
    a, b = changed(SONG, title="Mehabooba", film="KGF", heard=()), changed(SONG, row=1, number=2, title="Mehbooba", film="KGF", heard=())
    some = Known([a, b], {1: changed(RIGHT, number=1), 2: changed(RIGHT, number=2)}, {})
    assert [(f.row, f.other) for f in finder.doubles(some)] == [(1, 0)]
    some.tracks[2] = changed(RIGHT, number=2, seconds=200)
    assert finder.doubles(some) == []


# --- sceptic


def test_what_people_played_refutes_strange_words():
    said = sceptic.quick(case(why=("another version",), track=changed(TREND, seconds=345.0)))
    assert said and said.word == Word.REFUTED
    assert sceptic.quick(case()) is None


def test_another_spelling_of_the_singer_is_no_error():
    rafi = changed(SONG, singers=("Mohammed Rafi",))
    assert sceptic.quick(case(why=("no singer in common",), song=rafi, track=changed(TREND, credit="Mohd. Rafi"), played=())).word == Word.REFUTED


def test_a_better_recording_is_likely_and_a_length_alone_is_refuted():
    said = sceptic.judge(case())
    assert (said.word, said.number) == (Word.LIKELY, RIGHT.number)
    plain = changed(TREND, title="Saiyyan", album="Jhoomo Re", seconds=300)
    assert sceptic.judge(case(track=plain, found=())).word == Word.REFUTED
    assert sceptic.judge(case(track=plain)).word == Word.MAYBE


def test_no_answer_is_not_a_refutation():
    c = case(track=changed(TREND, title="Saiyyan", album="Jhoomo Re"), found=())
    c.searched = False
    assert sceptic.judge(c).word == Word.OPEN and writer.write(c, sceptic.judge(c), [], {1}) is None


def test_the_better_one_must_be_the_same_version_by_the_same_singer():
    others = [changed(RIGHT, title="Saiyyan (Live)"), changed(RIGHT, credit="Somebody Else"), changed(RIGHT, seconds=300), changed(RIGHT, album="Lofi Hits")]
    assert researcher.better(case(found=others), [345.0]) is None


def test_a_year_of_another_recording_does_not_count():
    dhadak = changed(SONG, year=2018)
    assert sceptic.judge(case(YEAR, song=dhadak, track=changed(TREND, seconds=226.0))).word == Word.REFUTED
    assert sceptic.judge(case(YEAR, song=dhadak, track=RIGHT)).year == 2007


def test_yaaro_of_love_is_not_yaaro_of_friendship():
    love = changed(SONG, title="Yaaro (Love)")
    assert not finder.same_recording(love, changed(REAL, title="Yaaro (Friendship)"))
    assert not finder.same_recording(changed(SONG, title="Alif (skit 1)"), changed(REAL, title="Alif (skit 3)"))
    assert finder.same_recording(SONG, changed(REAL, title='Saiyyan (From "Jhoomo Re")'))


def test_the_most_played_recording_counts():
    live = changed(REAL, id="mb-2", seconds=62.0)
    k = known(changed(SONG, heard=("mb-1", "mb-2")), changed(TREND, title="Saiyyan", album="Jhoomo Re"), (REAL, live))
    assert finder.recording(k.songs[0], k) == ["not the recording that most people played"]


def test_words_behind_the_name_do_no_harm_when_the_length_is_right():
    part = changed(RIGHT, title="Saiyyan (Male Vocals)")
    assert not researcher.fits(SONG, part) and researcher.better(case(found=[part]), [345.0]) == part


def test_wikidata_can_save_a_year():
    darr = changed(SONG, film="Darr", film_sure=True, year=1993)
    old = changed(REAL, year=1990)
    assert sceptic.judge(case(YEAR, song=darr, track=RIGHT, played=(old,), films=[("Q1", "Darr", 1993)])).word == Word.REFUTED
    assert sceptic.judge(case(YEAR, song=changed(darr, year=2015), track=RIGHT, played=(old,), films=[("Q1", "Darr", 1991)])).word == Word.LIKELY


def test_a_language_needs_two_who_agree_and_nobody_against():
    def said(*why, ours="hi"):
        return sceptic.judge(case(LANGUAGE, why, song=changed(SONG, language=ours)))

    assert (said("MusicBrainz: bn", "the singer's other songs: bn").word, said("MusicBrainz: bn").word) == (Word.LIKELY, Word.MAYBE)
    assert said("MusicBrainz: bn", "the singer's other songs: bn").language == "bn"
    assert said("Wikidata: ta", "Apple: te", ours="te").word == Word.REFUTED  # a dubbed film
    assert said("Apple: pa").word == said("MusicBrainz: ur").word == said("MusicBrainz: ta", "Apple: te").word == Word.REFUTED


def test_a_remix_does_not_have_the_year_of_the_old_song():
    remix = changed(SONG, title="Lag Ja Gale (Remix)", year=1964, heard=())
    track = changed(TREND, title="Lag Ja Gale (ChillOut Mix)", year=2024, album="Lag Ja Gale (ChillOut Mix) - Single")
    why = finder.covers(remix, known(remix, track))
    said = sceptic.judge(case(COVER, why, song=remix, track=track, played=()))
    assert (said.word, said.year) == (Word.MAYBE, 2024)
    assert finder.covers(changed(SONG, year=1964), known(track=changed(RIGHT, number=1, year=2024))) == []  # only sold again


def test_one_singer_in_two_spellings():
    song = changed(SONG, singers=("Sapna Awasti", "Sapna Awasthi", "Shaan"))
    assert finder.twins(song) == [("Sapna Awasti", "Sapna Awasthi")]
    c = case(SINGER, ("Sapna Awasti and Sapna Awasthi",), song=song)
    asked = writer.same_person([(c, sceptic.judge(c)), (c, sceptic.judge(c))])
    assert [p.title for p in asked] == ["Sapna Awasthi and Sapna Awasti"] and "yes" in page.page(asked, "v1")
    one = changed(REAL, names=("Sapna Awasthi", "Shaan"))  # a source with one of them does not make them two
    assert sceptic.judge(case(SINGER, ("Sapna Awasti and Sapna Awasthi",), song=song, played=(one,))).word == Word.LIKELY
    turned = case(SINGER, ("Sapna Awasthi and Sapna Awasti",), song=song)
    assert len(writer.same_person([(c, sceptic.judge(c)), (turned, sceptic.judge(turned))])) == 1
    both = changed(REAL, names=("Sapna Awasti", "Sapna Awasthi"))
    assert sceptic.judge(case(SINGER, ("Sapna Awasti and Sapna Awasthi",), song=song, played=(both,))).word == Word.REFUTED


def test_one_name_goes_on_where_the_other_ends():
    a, b = changed(SONG, title="Lag Ja Gale Se Phir"), changed(SONG, row=1, number=2, title="Lag Ja Gale Se", heard=())
    some = Known([a, b], {1: changed(RIGHT, number=1), 2: changed(RIGHT, number=2)}, {})
    assert [(f.row, f.other) for f in finder.beginnings(some)] == [(1, 0)]


def test_the_same_recording_on_another_record_is_no_better():
    here, there = changed(RIGHT, number=1, album="Best of Kailash"), changed(RIGHT, seconds=345.2)
    assert sceptic.judge(case(why=("not the recording that most people played",), track=here, found=(there,))).word == Word.REFUTED


def test_speech_over_the_song_is_never_proposed():
    talk = changed(RIGHT, number=9, title="Saiyyan (with Dialogues)", seconds=345.0)
    assert researcher.better(case(found=(talk,)), [345.0]) is None
    assert researcher.better(case(found=(talk, RIGHT)), [345.0]) == RIGHT


def test_a_film_that_listeners_name_stays():
    song = changed(SONG, film="Jhoomo Re", film_sure=True)
    assert sceptic.judge(case(FILM, ("another film",), song=song)).word == Word.REFUTED
    assert sceptic.judge(case(FILM, ("another film",), song=changed(song, film="Sholay"))).word == Word.MAYBE


# --- model: only a place for one


def test_a_model_sees_nothing_of_apples_and_not_our_year():
    c = case(track=changed(TREND, title="APPLETITLE", credit="APPLECREDIT", album="APPLEALBUM"), found=[changed(RIGHT, title="APPLEFOUND")])
    asked = []
    model.read(c, lambda q: asked.append(q) or "{}")
    text = asked[0]
    assert "APPLE" not in text and "62.6" not in text and "2023" not in text and str(RIGHT.number) not in text and "443134288" not in text
    assert "mb-1" in text and "another length" not in text


def test_a_model_can_only_add_doubt():
    maybe, no = Opinion(Word.MAYBE, "a doubt"), Opinion(Word.REFUTED, "fine")
    answer = json.dumps({"recording": "mb-1", "year": 2023, "doubt": "odd"})
    assert model.second_sceptic(case(), no, lambda _: 1 / 0) is no
    assert model.second_sceptic(case(YEAR), maybe, lambda _: answer).word == Word.REFUTED
    assert model.second_sceptic(case(), maybe, lambda _: answer).why == "a doubt. A second reader says: odd"
    for useless in ("no JSON", "[]", '{"recording": "made up"}'):
        assert model.second_sceptic(case(), maybe, lambda _, u=useless: u) is maybe


# --- writer


def test_a_line_that_the_hand_made_list_can_read(tmp_path):
    p = writer.write(case(), sceptic.judge(case()), [], {1})
    assert p.file == "corrections.tsv" and p.instead == ""
    file = tmp_path / "corrections.tsv"
    file.write_text(p.line + "\n", encoding="utf8")
    assert load(file) == [Fix("Saiyyan", "Kailash Kher", 1, RIGHT.number, year=2007)]


def test_a_song_that_was_corrected_before_keeps_its_first_number():
    before = Fix("Saiyyan", "Kailash Kher", 77, 1, film="Kailasa")
    p = writer.write(case(), sceptic.judge(case()), [before], {1})
    assert p.instead == "77" and p.line.split("\t")[2:6] == ["77", str(RIGHT.number), "", "Kailasa"]


def test_a_number_of_another_row_is_not_proposed():
    p = writer.write(case(), sceptic.judge(case()), [], {1, RIGHT.number})
    assert p.line == "" and "already" in p.doubt


def test_foreign_songs_go_to_their_own_lists():
    p = writer.write(case(song=changed(SONG, language="wo")), sceptic.judge(case()), [], {1})
    assert (p.file, p.line) == ("world_numbers.tsv", f"Saiyyan\tkailash kher\t{RIGHT.number}")


def test_nothing_is_asked_about_a_refuted_case():
    assert writer.write(case(), Opinion(Word.REFUTED, "fine"), [], set()) is None


# --- page and answers


def proposals():
    evil = case(song=changed(SONG, title='<script>alert("x")</script>'))
    some = [writer.write(case(), sceptic.judge(case()), [], {1}), writer.write(evil, Opinion(Word.MAYBE, "a doubt"), [], {1})]
    return some


def test_the_page_shows_foreign_words_as_words_and_says_how_it_works():
    text = page.page(proposals(), "v1")
    assert "<script>alert" not in text and "&lt;script&gt;alert" in text
    assert text.count("<article") == 2 and text.count('type="radio"') == 6
    assert "Nothing changes before you say yes" in text and "https://musicbrainz.org/recording/mb-1" in text
    assert not re.search(r"[–—]", re.sub(r"<style>.*?</style>", "", text, flags=re.DOTALL))
    bad = changed(proposals()[0], proof=(Proof("x", "javascript:alert(1)"),))
    with pytest.raises(ValueError, match="safe"):
        page.page([bad], "v1")


def saved(tmp_path, made, given):
    file = tmp_path / "doctor-answers.json"
    file.write_text(json.dumps({"made": made, "answers": given}), encoding="utf8")
    return file


def test_only_a_yes_changes_the_list(tmp_path):
    some = proposals()
    cases = json.loads(page.cases_file(some, "v1"))
    target = tmp_path / "corrections.tsv"
    target.write_text("# first line\n", encoding="utf8")
    for word in ("no", "unsure"):
        got = answers.read(saved(tmp_path, "v1", {some[0].id: word}), cases)
        assert answers.accept(got, cases, tmp_path, write=True) == ([], []) and target.read_text() == "# first line\n"
    got = answers.read(saved(tmp_path, "v1", {p.id: "yes" for p in some}), cases)
    ready, by_hand = answers.accept(got, cases, tmp_path)
    assert (len(ready), len(by_hand)) == (1, 1) and target.read_text() == "# first line\n"  # without --write nothing changes
    answers.accept(got, cases, tmp_path, write=True)
    answers.accept(got, cases, tmp_path, write=True)
    assert target.read_text() == f"# first line\n{some[0].line}\n"
    assert answers.counted(got, cases) == {("recording", "likely", "yes"): 1, ("recording", "maybe", "yes"): 1}


def test_two_answers_about_one_song_make_one_line(tmp_path):
    word = Opinion(Word.MAYBE, "a doubt", language="bn")
    some = [proposals()[0], writer.write(case(LANGUAGE, ("MusicBrainz: bn",)), word, [], {1})]
    target = tmp_path / "corrections.tsv"
    target.write_text("", encoding="utf8")
    answers.accept({p.id: "yes" for p in some}, json.loads(page.cases_file(some, "v1")), tmp_path, write=True)
    assert load(target) == [Fix("Saiyyan", "Kailash Kher", 1, RIGHT.number, year=2007, language="bn")]


def test_a_line_that_clashes_changes_nothing(tmp_path):
    some = proposals()
    cases = json.loads(page.cases_file(some, "v1"))
    target = tmp_path / "corrections.tsv"
    before = f"Another\tSinger\t5\t{RIGHT.number}\t\t\t\t\t\t\twhy\n"
    target.write_text(before, encoding="utf8")
    with pytest.raises(ValueError, match="twice"):
        answers.accept({some[0].id: "yes"}, cases, tmp_path, write=True)
    assert target.read_text() == before and [f.name for f in tmp_path.iterdir()] == ["corrections.tsv"]


def test_answers_of_another_page_are_refused(tmp_path):
    cases = json.loads(page.cases_file(proposals(), "v1"))
    for made, given in (("v0", {}), ("v1", {"unknown": "yes"}), ("v1", {proposals()[0].id: "maybe"})):
        with pytest.raises(ValueError):
            answers.read(saved(tmp_path, made, given), cases)


# --- the whole way, and the test


def test_the_whole_way_with_answers_that_were_kept(tmp_path):
    line = {"trackId": RIGHT.number, "trackName": RIGHT.title, "artistName": RIGHT.credit, "collectionName": RIGHT.album, "releaseDate": "2007-01-01", "trackTimeMillis": 345400}
    (tmp_path / "searches.jsonl").write_text(json.dumps({"asked": "Saiyyan Kailash Kher", "answer": [line]}) + "\n", encoding="utf8")
    k = known()
    done = work.run(finder.find(k), Researcher(k, tmp_path, offline=True, log=lambda _: None))
    assert {c.finding.kind: o.word for c, o in done}[RECORDING] == Word.LIKELY
    assert [o.number for c, o in done if c.finding.kind == RECORDING] == [RIGHT.number]


def test_the_test_songs_are_drawn_once_and_apart():
    fixes = load()
    corrected = {f.old for f in fixes}
    body = {"songs": [[n, "", -1, [], 0, "hi", 0] for n in [*corrected, *range(10, 5000)]]}
    a = split.split(body, corrected | set(range(10, 5000)))
    assert (len(a.recordings), len(a.facts), len(a.right), len(a.test)) == (40, 20, 60, 120)
    assert a == split.split(body, corrected | set(range(10, 5000))) and not set(a.practice) & a.test and not set(a.right) & corrected


def test_ranges_and_chance():
    assert trial.between(0, 60) == [0.0, 0.06] and trial.between(60, 60) == [0.94, 1.0]
    assert trial.by_chance(0, 0) == 1.0 and trial.by_chance(6, 0) == 0.0312


def test_blind_leaves_only_the_length():
    hidden = trial.blind(known(), {1})
    assert finder.recording(SONG, hidden) == ["another length"]


def test_a_double_is_only_noted():
    c = case(DOUBLE, ("the same length",), track=RIGHT, other=changed(SONG, row=3, number=9), other_track=RIGHT, row=3)
    p = writer.write(c, sceptic.judge(c), [], {1, 9})
    assert p.kind == DOUBLE and p.line == "" and "no row may move" in p.then
