import numpy as np

from nextsong import evaluate, ruler
from nextsong.rank import SINGER
from nextsong.ruler import Paper, Sheet, Way, answer, curve, parts, passes, show, summary, together
from nextsong.score import Plays
from nextsong.shipped import Shipped

MONTH = evaluate.TUNE


def fact(n, singers, film="", language="hi"):
    return {"title": f"song {n}", "singers": singers, "film": film, "film_sure": bool(film), "version": "", "listeners": 0, "apple": 1000 + n, "sure_language": language}


# Songs 0 to 5 are old. Song 6 is by the singer of song 5, and nobody played it before the test months.
FACTS = [fact(0, ["a"], "f"), fact(1, ["b"], "f"), fact(2, ["a"]), fact(3, ["c"], language="ta"), fact(4, ["d"]), fact(5, ["e"]), fact(6, ["e"])]
SURE = {i: f["sure_language"] for i, f in enumerate(FACTS)}


def history():
    rows = []
    for who in range(30):  # the learners: 0, 1, 2 in one visit, then 4, 5 in another
        rows += [(who, 2 * who, s, MONTH - 3) for s in (0, 1, 2)] + [(who, 2 * who + 1, s, MONTH - 2) for s in (4, 5, 3)]
    for who in (30, 31):  # the strangers, twice each in the test months
        rows += [(who, 100 + 2 * who + k, s, MONTH) for k in (0, 1) for s in (0, 1, 6, 5)]
    who, visit, song, month = (np.array(x) for x in zip(*rows, strict=True))
    return Plays(who, visit, song, month, np.full(len(rows), -1), len(FACTS))


def room():
    people = np.arange(32) < 30
    return ruler.Room(history(), FACTS, evaluate.Split(people, ~people, MONTH, MONTH + 1), 10, SURE)


def test_songs_that_nobody_played_come_as_chart_songs():
    r = room()
    assert 6 not in r.site.at.tolist() and r.lesson.reach[6] == 0
    song = r.as_chart_song(6)
    assert song.singers == (r.singer_at["e"],) and song.language == "hi" and song.film == -1

    asked = []

    def spy(room, shop, songs):
        asked.extend(s.title for s in songs)
        return [[(int(room.row[5]), 10, SINGER)] for _ in songs]

    papers = answer(r, [Way("today"), Way("always song 5", new=spy)])
    # known: 0 -> 1 only. 1 -> 6 has an answer that is not on the site, 6 -> 5 starts from a song that is not on it.
    assert [len(papers[e].listener) for e in ruler.EXAMS] == [4, 4, 4]
    assert papers["known"].sheets["today"].hit.all()
    assert papers["unheard"].sheets["always song 5"].hit.all() and set(asked) == {"song 0", "song 6"}
    assert papers["unheard"].newest.tolist() == [-1] * 4


def paper(hits, other=0.0, listeners=40):
    who = np.repeat(np.arange(listeners), 4)
    n = len(who)
    made = Paper(who, np.tile([10, 2000, 5000, 9000], listeners), np.full(n, "hi"), np.tile([True, False], n // 2))
    for name, share in hits.items():
        right = np.arange(n) % 4 < 4 * share
        made.sheets[name] = Sheet(right, np.full(n, other if name != "today" else 0.1), np.tile(np.arange(1, 6), (n, 1)), np.zeros(n))
    return made


def test_numbers_by_hand():
    x = summary(paper({"today": 0.25, "better": 0.5}), "today")
    assert x["better"]["parts"]["all"] == {"listeners": 40, "right": 50.0, "lead": 25.0, "lead_low": 25.0, "lead_high": 25.0}
    assert x["better"]["other_language_change"] == [-10.0, -10.0, -10.0] and x["better"]["different_songs"] == 5
    assert "songs 1 to 1000" not in x["better"]["parts"]  # one moment per listener there, and three are needed


def test_parts_by_place_and_album():
    some = parts(paper({"today": 0.5}))
    assert some["4001 and later"].sum() == 80 and some["8001 and later"].sum() == 40 and some["hi"].all()
    assert some["album changes"].tolist()[:4] == [False, True, False, True]


def test_the_gate_wants_a_clear_lead_and_no_new_language_mix():
    quiet = lambda *a: None  # noqa: E731
    same = show({"as new": paper({"today": 0.25, "x": 0.5}), "known": paper({"today": 0.5, "x": 0.5})}, "today", quiet)
    assert passes(same, "x", "as new", ["known"])
    assert not passes(same, "x", "known", ["as new"])  # no lead there
    worse = show({"as new": paper({"today": 0.25, "x": 0.5}), "known": paper({"today": 0.5, "x": 0.25})}, "today", quiet)
    assert not passes(worse, "x", "as new", ["known"])
    mixed = show({"as new": paper({"today": 0.25, "x": 0.5}, other=0.2)}, "today", quiet)
    assert not passes(mixed, "x", "as new")


def test_turns_are_joined_and_the_curve_only_shrinks():
    a = together([{"known": paper({"today": 0.25})}, {"known": paper({"today": 0.5})}])["known"]
    assert len(a.listener) == 320 and a.sheets["today"].hit.sum() == 40 + 80
    splits = evaluate.check_splits(1000)
    assert {s.until for s in splits} == {evaluate.TEST} and {s.end for s in splits} == {evaluate.END}
    assert all((x.strangers == y.strangers).all() for x, y in zip(splits, evaluate.tuning_splits(1000), strict=True))
    quarter, half = curve(splits, 0.25), curve(splits, 0.5)
    assert (quarter[0].learners <= half[0].learners).all() and half[0].learners.sum() < splits[0].learners.sum() * 0.6
    assert (half[0].strangers == splits[0].strangers).all()


def test_the_ruler_agrees_with_the_test_of_the_website():
    r, plays = room(), history()
    shipped = Shipped(r.lesson, plays, 10)
    papers = answer(r, [Way("today")])
    assert papers["known"].sheets["today"].hit.tolist() == shipped.engine().hit.tolist()
    assert papers["as new"].sheets["today"].hit.tolist() == shipped.as_new().hit.tolist()
