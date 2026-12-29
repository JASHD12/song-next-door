import json
import urllib.request

import pytest

from nextsong import label as lb
from nextsong import label_sheet as sheet_

TAGS = lb.tags()
NAMES = [t.name for t in TAGS]
SMALL = lb.MODELS[0]


@pytest.fixture(autouse=True)
def no_network(monkeypatch):
    def never(*_, **__):
        raise AssertionError("a test must not use the network")

    monkeypatch.setattr(urllib.request, "urlopen", never)


def songs(n):
    return [{"row": i, "id": 100 + i, "title": f"Song {i}", "singers": ["Somebody"]} for i in range(n)]


def reply(some, read=900, wrote=90, **more):
    text = json.dumps({str(n): t for n, t in enumerate(some, 1)})
    return 200, {}, {"choices": [{"message": {"content": text}}], "usage": {"prompt_tokens": read, "completion_tokens": wrote, **more}}


class Server:
    """Gives out prepared answers, then tags every song as sad."""

    def __init__(self, *prepared):
        self.prepared, self.bodies = list(prepared), []

    def __call__(self, body):
        self.bodies.append(body)
        if self.prepared:
            some = self.prepared.pop(0)
            if isinstance(some, Exception):
                raise some
            return some
        return reply([["sad"]] * len(json.loads(body["messages"][1]["content"])))


def run(tmp_path, server, n=10, money=0.5, tokens=lb.MOST_TOKENS, model=SMALL, rests=None):
    purse = lb.Purse(tmp_path / "spent.jsonl", money, tokens)
    rests = rests if rests is not None else []
    return lb.ask(model, songs(n), TAGS, tmp_path, purse, server, rests.append, lambda *_: None), purse


# ---- The list of tags


def test_the_tags_are_complete_and_no_word_belongs_to_two():
    assert 20 <= len(TAGS) <= 28
    assert {t.group for t in TAGS} == set(lb.GROUPS)
    seen = {}
    for t in TAGS:
        for word in {t.name, *t.english, *t.hinglish, *t.hindi}:
            assert seen.setdefault(word.lower(), t.name) == t.name, word
        assert all(any("\u0900" <= c <= "\u097f" for c in w) for w in t.hindi)
        assert all(w.isascii() for w in (*t.english, *t.hinglish))
    assert lb.UNSURE not in NAMES


def test_no_tag_asks_how_well_known_a_song_is():
    text = " ".join([*NAMES, *(f"{t.means} {' '.join(t.english)}" for t in TAGS)]).lower()
    assert not [w for w in ("popular", "famous", "hit", "trending", "viral", "best", "classic ") if w in text.split() or (w in text and " " in w)]


def test_a_broken_list_is_refused(tmp_path):
    for line in ("sad\tmood\tx\ta\tb", "sad\tcolour\tx\ta\tb\tc", "sad\tmood\tx\ta\tb\tc\nsad\tmood\tx\ta\tb\tc"):
        (tmp_path / "t.tsv").write_text(line, encoding="utf8")
        with pytest.raises(ValueError):
            lb.tags(tmp_path / "t.tsv")


# ---- What the model reads


def test_only_five_facts_go_out_and_long_ones_are_cut():
    song = {"row": 3, "id": 77123456, "title": "A\nb" + "x" * 500, "film": "F", "singers": list("abcdef"), "year": 1999, "language": "Hindi", "genre": "Bollywood"}
    line = lb.as_line(song)
    assert set(line) == {"title", "film", "singers", "year", "language"}
    assert len(line["title"]) == lb.TEXT and "\n" not in line["title"] and len(line["singers"]) == 4
    assert "77123456" not in json.dumps(lb.request(SMALL, [song], TAGS))


def test_unknown_facts_are_not_there():
    assert lb.as_line({"title": "T", "singers": [], "film": "", "year": 0}) == {"title": "T"}


def test_the_question_names_every_tag_and_pins_the_provider():
    body = lb.request(SMALL, songs(3), TAGS)
    text = body["messages"][0]["content"]
    assert all(f"- {n}: " in text for n in NAMES) and lb.UNSURE in text
    assert body["model"].endswith(":deepinfra") and body["max_tokens"] == lb.ANSWER
    assert body["response_format"]["json_schema"]["schema"]["required"] == ["1", "2", "3"]


CLEAN = [
    {"title": "Mahiya", "version": "", "film": "awarapan", "film_sure": True, "singers": ["suzanne", "annie"], "mbids": [], "listeners": 9},
    {"title": "Right Film", "version": "", "film": "one", "film_sure": True, "singers": ["annie"], "mbids": [], "listeners": 8},
    {"title": "Other Film", "version": "", "film": "two", "film_sure": True, "singers": ["annie"], "mbids": [], "listeners": 7},
    {"title": "An Album", "version": "", "film": "best of annie", "film_sure": False, "singers": ["annie"], "mbids": [], "listeners": 6},
]
BODY = {
    "songs": [
        [5, "Right Film", 0, [0, 1], 2001, "hi", 0],
        [6, "Other Film", 0, [0], 2001, "ta", 0],
        [7, "An Album", 2, [0], 2015, "hi", 0],
        [8, "Nowhere", 0, [0, 1], 1990, "hi", 0],
    ],
    "films": [["One", 1], ["Two", 1], ["Best of Annie", 0]],
    "singers": ["Annie", "Only Apple Knows"],
}


def test_facts_come_from_open_data_only(tmp_path):
    films = tmp_path / "films.tsv"
    films.write_text("One\t2001\nTwo\t1950\n", encoding="utf8")
    first, second, third, fourth = lb.open_facts(BODY, CLEAN, films)
    assert first["film"] == "One" and first["year"] == 2001 and first["singers"] == ["Annie"]
    assert "film" not in second and "year" not in second  # the site names another film than listeners do: neither is told
    assert "film" not in third and "year" not in third  # an album is not a film, and its year is Apple's
    assert fourth == {"row": 3, "id": 8, "title": "Nowhere", "singers": ["Annie"]}  # not among the clean songs: no film, year or language


def test_the_source_numbers_are_kept_but_never_sent(tmp_path):
    first = lb.open_facts(BODY, [CLEAN[1] | {"mbids": list("abcdefg"), "foreign": True}], None)[0]
    assert first["mbids"] == list("abcde") and first["foreign"]
    bare = {k: v for k, v in first.items() if k not in ("mbids", "foreign")}
    assert lb.as_line(first) == lb.as_line(bare)
    assert lb.about(SMALL, first | {"foreign": False}, TAGS) == lb.about(SMALL, bare, TAGS)


def test_a_year_far_from_the_site_is_left_out(tmp_path):
    films = tmp_path / "films.tsv"
    films.write_text("One\t1961\n", encoding="utf8")
    assert "year" not in lb.open_facts(BODY, CLEAN, films)[0]


def test_songs_that_hold_something_from_apple_are_refused():
    with pytest.raises(ValueError, match="Apple"):
        lb.open_facts(BODY, [CLEAN[0] | {"apple": 5}], None)


# ---- The answer


def test_a_good_answer():
    assert lb.read_answer('{"2": [], "1": ["sad", "rain"], "3": ["not sure"]}', 3, NAMES) == [["sad", "rain"], [], ["not sure"]]


@pytest.mark.parametrize(
    "text",
    [
        "Sure! {}",
        "[]",
        '{"1": ["sad"]}',
        '{"1": ["sad"], "2": [], "3": []}',
        '{"1": ["sad"], "1": ["happy"], "2": []}',
        '{"1": ["popular"], "2": []}',
        '{"1": ["Sad"], "2": []}',
        '{"1": "sad", "2": []}',
        '{"1": ["sad", "sad"], "2": []}',
        '{"1": ["sad", "not sure"], "2": []}',
        '{"1": ["sad", "calm", "happy", "rain", "folk", "rap"], "2": []}',
        '{"1": [1], "2": []}',
        '{"1": null, "2": []}',
    ],
)
def test_anything_else_is_an_error(text):
    with pytest.raises(lb.BadAnswer):
        lb.read_answer(text, 2, NAMES)


# ---- Asking


def test_answers_are_kept_and_never_paid_twice(tmp_path):
    server = Server()
    got, purse = run(tmp_path, server, 25)
    assert len(got) == 25 and got[100] == ["sad"] and len(server.bodies) == 3
    paid = purse.spent
    again = Server()
    got, purse = run(tmp_path, again, 25)
    assert len(got) == 25 and not again.bodies and purse.spent == paid


def test_an_old_answer_does_not_count_for_other_facts_or_another_model():
    song = songs(1)[0]
    assert lb.about(SMALL, song, TAGS) != lb.about(SMALL, song | {"year": 1999}, TAGS)
    assert lb.about(SMALL, song, TAGS) != lb.about(lb.MODELS[1], song, TAGS)
    assert lb.about(SMALL, song, TAGS) == lb.about(SMALL, song | {"row": 9}, TAGS)


def test_a_bad_answer_is_asked_again(tmp_path):
    server = Server((200, {}, {"choices": [{"message": {"content": "sorry"}}], "usage": {"prompt_tokens": 5, "completion_tokens": 5}}), (200, {}, {"what": 1}))
    got, _ = run(tmp_path, server)
    assert len(got) == 10 and len(server.bodies) == 3


def test_songs_whose_answers_stay_bad_are_left_out(tmp_path):
    bad = (200, {}, {"choices": [{"message": {"content": "{}"}}], "usage": {"prompt_tokens": 5, "completion_tokens": 5}})
    got, _ = run(tmp_path, Server(bad, bad, bad), 20)
    assert set(got) == set(range(110, 120))


def test_a_busy_server_gets_its_rest(tmp_path):
    rests = []
    got, _ = run(tmp_path, Server((429, {"retry-after": "7"}, {}), (503, {}, {})), rests=rests)
    assert len(got) == 10 and rests == [7.0, 10.0, lb.PAUSE]
    assert lb._patience({"retry-after": "9999"}, 0) == lb.LONGEST


@pytest.mark.parametrize("status", [400, 401, 402, 403])
def test_a_refusal_stops_everything_at_once(tmp_path, status):
    server = Server((status, {}, {"said": "no"}))
    with pytest.raises(lb.Stop, match=str(status)):
        run(tmp_path, server, 30)
    assert len(server.bodies) == 1 and lb.Purse(tmp_path / "spent.jsonl").spent == (0, 0)


def test_three_groups_without_an_answer_stop_it(tmp_path):
    server = Server(*[(500, {}, {})] * 50)
    with pytest.raises(lb.Stop, match="three"):
        run(tmp_path, server, 100)
    assert len(server.bodies) == 9


# ---- Money


def test_the_real_cost_takes_the_place_of_the_highest(tmp_path):
    _, purse = run(tmp_path, Server())
    assert purse.spent == (990, pytest.approx((900 * 0.06 + 90 * 0.36) / 1e6))


def test_a_higher_cost_that_the_server_names_counts(tmp_path):
    _, purse = run(tmp_path, Server(reply([["sad"]] * 10, cost=0.01)))
    assert purse.spent[1] == pytest.approx(0.01)


def test_without_an_answer_the_highest_cost_stays(tmp_path):
    _, purse = run(tmp_path, Server(TimeoutError()))
    body = lb.request(SMALL, songs(10), TAGS)
    top = lb.most_tokens(body)
    assert purse.spent[0] == top + lb.ANSWER + 990
    assert purse.spent[1] > SMALL.cost(top, lb.ANSWER)


def test_no_call_is_made_that_could_pass_the_limit(tmp_path):
    one = SMALL.cost(lb.most_tokens(lb.request(SMALL, songs(10), TAGS)), lb.ANSWER)
    server = Server()
    with pytest.raises(lb.Stop, match="limit"):
        run(tmp_path, server, 10, money=one * 0.99)
    assert not server.bodies
    server = Server(*[reply([["sad"]] * 10, 12_000, 700)] * 99)
    with pytest.raises(lb.Stop, match="limit"):
        run(tmp_path, server, 400, tokens=40_000)
    assert 0 < len(server.bodies) < 5 and lb.Purse(tmp_path / "spent.jsonl").spent[0] <= 40_000


def test_the_limit_counts_all_runs_and_calls_that_were_cut_off(tmp_path):
    purse = lb.Purse(tmp_path / "s.jsonl", 1.0)
    purse.take(1000, 0.4, "x")  # the program dies here
    purse = lb.Purse(tmp_path / "s.jsonl", 1.0)
    call = purse.take(1000, 0.5, "x")
    with pytest.raises(lb.Stop):
        purse.take(1000, 0.2, "x")
    purse.settle(call, 10, 0.1)
    assert lb.Purse(tmp_path / "s.jsonl", 1.0).spent == (1010, pytest.approx(0.5))


def test_nobody_can_set_a_limit_above_what_pro_includes(tmp_path):
    assert lb.TRIAL_MONEY < lb.MOST_MONEY < lb.INCLUDED
    for money, tokens in ((lb.INCLUDED, 5), (0, 5), (float("nan"), 5), (1, lb.MOST_TOKENS + 1)):
        with pytest.raises(ValueError):
            lb.Purse(tmp_path / "s.jsonl", money, tokens)


def test_the_owners_limit_is_one_dollar_for_everything_ever_spent(tmp_path):
    assert lb.MOST_MONEY == 1.0
    lb.Purse(tmp_path / "s.jsonl").take(10, 0.9, "x")
    with pytest.raises(lb.Stop, match="limit"):
        lb.Purse(tmp_path / "s.jsonl").take(10, 0.11, "x")


def quiet(*_):
    pass


def test_the_forecast_comes_from_the_trial_and_stops_the_run(tmp_path):
    with pytest.raises(lb.Stop, match="no trial"):
        lb.forecast(SMALL, songs(30), TAGS, tmp_path)
    run(tmp_path, Server(reply([["sad"]] * 10, cost=0.02)), 10)
    assert lb.forecast(SMALL, songs(30), TAGS, tmp_path) == pytest.approx(0.04)
    server = Server()
    purse = lb.Purse(tmp_path / "spent.jsonl")
    with pytest.raises(lb.Stop, match="forecast"):
        lb.ask_all([SMALL], songs(600), TAGS, tmp_path, purse, server, quiet, quiet)
    assert not server.bodies


def test_all_songs_are_asked_once_and_a_second_run_goes_on(tmp_path):
    run(tmp_path, Server(), 10)
    server, purse = Server(), lb.Purse(tmp_path / "spent.jsonl")
    lb.ask_all([SMALL], songs(95), TAGS, tmp_path, purse, server, quiet, quiet)
    asked = [t["title"] for b in server.bodies for t in json.loads(b["messages"][1]["content"]).values()]
    assert sorted(asked) == sorted(s["title"] for s in songs(95)[10:])
    assert len(lb.Purse(tmp_path / "spent.jsonl").calls) == 10  # every call has its own number
    assert lb.Purse(tmp_path / "spent.jsonl").spent[1] == pytest.approx(purse.spent[1])
    again = Server()
    lb.ask_all([SMALL], songs(95), TAGS, tmp_path, purse, again, quiet, quiet)
    assert not again.bodies


def test_foreign_songs_are_asked_about_on_their_own_and_the_question_fits_them(tmp_path):
    some = songs(25)
    for s in some[::2]:
        s["foreign"] = True
    server = Server()
    got = lb.ask(SMALL, some, TAGS, tmp_path, lb.Purse(tmp_path / "spent.jsonl"), server, quiet, quiet)
    assert len(got) == 25
    for body in server.bodies:
        abroad = "songs from all over the world" in body["messages"][0]["content"]
        assert abroad != ("songs from India and Pakistan" in body["messages"][0]["content"])
        titles = {t["title"] for t in json.loads(body["messages"][1]["content"]).values()}
        assert all(bool(s.get("foreign")) == abroad for s in some if s["title"] in titles)


def test_a_tag_named_twice_counts_once_and_saves_the_other_nine(tmp_path):
    server = Server(reply([["sad", "sad", "rain"], *[["happy"]] * 9]))
    got, _ = run(tmp_path, server)
    assert got[100] == ["sad", "rain"] and got[109] == ["happy"] and len(server.bodies) == 1
    for text in ("sorry", "[1]", '{"1": ["sad"], "1": []}', '{"1": [["sad"]]}', '{"1": 5}'):
        assert lb.each_tag_once(text) == text  # for the strict reader


def test_what_ten_songs_spoil_is_asked_again_in_small_groups(tmp_path):
    run(tmp_path, Server(), 10)
    sizes = []

    def server(body):
        n = len(json.loads(body["messages"][1]["content"]))
        sizes.append(n)
        return reply([["sad"]] * n) if n <= lb.FEW else reply([["no such tag"]] * n)

    lb.ask_all([SMALL], songs(20), TAGS, tmp_path, lb.Purse(tmp_path / "spent.jsonl"), server, quiet, quiet)
    assert sizes == [10] * lb.TRIES + [lb.FEW] * 5
    assert len(lb.Answers(tmp_path, SMALL).got) == 20


def test_each_purpose_has_the_limit_that_the_owner_approved(tmp_path):
    assert lb.APPROVED == {"moods": 1.0, "contest": 0.6, "pupil": 0.37, "pupil-dpo": 0.0}
    assert lb.Purse(tmp_path / "c.jsonl", purpose="contest").money == 0.6
    with pytest.raises(ValueError):
        lb.Purse(tmp_path / "c.jsonl", 0.61, purpose="contest")
    assert lb.Purse(tmp_path / "s.jsonl").money == 1.0
    with pytest.raises(ValueError):
        lb.Purse(tmp_path / "s.jsonl", 1.01)
    with pytest.raises(KeyError):
        lb.Purse(tmp_path / "s.jsonl", 0.1, purpose="something else")


def test_one_refusal_stops_all_calls(tmp_path):
    run(tmp_path, Server(), 10)
    bodies = []

    def refuse(body):
        bodies.append(body)
        return 402, {}, {"said": "no"}

    with pytest.raises(lb.Stop, match="402"):
        lb.ask_all([SMALL], songs(900), TAGS, tmp_path, lb.Purse(tmp_path / "spent.jsonl"), refuse, quiet, quiet)
    assert len(bodies) <= lb.CALLS


def test_a_higher_price_or_a_missing_model_stops_it():
    m = SMALL
    lb.check_prices([m], {f"{m.name}:{m.provider}": (m.into, m.out)})
    for today in ({}, {f"{m.name}:{m.provider}": (m.into * 2, m.out)}, {f"{m.name}:another": (0.0, 0.0)}):
        with pytest.raises(lb.Stop):
            lb.check_prices([m], today)


def test_only_a_placeholder_goes_out_as_the_key(monkeypatch):
    sent = {}

    class Reply:
        status = 200

        def __enter__(self):
            return self

        def __exit__(self, *_):
            pass

        def read(self):
            return b"{}"

    def catch(ask, timeout):
        sent.update(ask.headers)
        return Reply()

    monkeypatch.setenv("HF_TOKEN", "hf_secret")
    monkeypatch.setattr(urllib.request, "urlopen", catch)
    lb.post(lb.request(SMALL, songs(1), TAGS))
    assert sent["Authorization"] == f"Bearer {lb.KEY}" and "secret" not in str(sent)


# ---- The sample


def many():
    out = []
    for i in range(12_600):
        language = "hi" if i % 2 else ("ta", "pa", "te", "ml", "bn")[i // 2 % 5]
        out.append([i, "T", -1, [], (0, 1965, 1985, 1995, 2005, 2015, 2024)[i % 7], language, 0])
    return out + [[99_000 + i, "T", -1, [], 2020, "as", 0] for i in range(3)]


def test_the_sample_is_always_the_same_and_spread():
    all_songs = many()
    rows = lb.sample(all_songs)
    assert rows == lb.sample(all_songs) and len(set(rows)) == 200
    assert rows != lb.sample(all_songs, seed=1)
    spoken = [all_songs[r][5] for r in rows]
    assert 50 < spoken.count("hi") < 80 and all(spoken.count(c) > 20 for c in ("ta", "pa", "te", "ml", "bn"))
    assert {all_songs[r][4] for r in rows} == {0, 1965, 1985, 1995, 2005, 2015, 2024}
    assert min(sum(a <= r < b for r in rows) for a, b in ((0, 2000), (2000, 6000), (6000, 99_999))) > 50


# ---- The page and its result


def made_sheet():
    body = {"songs": [[1, "A </script><b>", 0, [0], 1999, "hi", 0], [2, "B", -1, [0], 0, "hi", 0], [3, "C", 1, [], 0, "hi", 0]]}
    body |= {"films": [["F", 1], ["G", 0]], "singers": ["S"]}
    said = {"m1": {1: ["rain", "sad"], 2: ["not sure"], 3: ["party"]}, "m2": {1: ["sad"], 2: [], 3: ["rain"]}}
    return sheet_.items(body, [0, 1, 2], said, TAGS)


def test_the_page_asks_each_tag_once_and_does_not_say_who_chose_it():
    sheet = made_sheet()
    assert [s["tags"] for s in sheet["songs"]] == [["sad", "rain"], ["party", "rain"]]
    assert sheet["songs"][0]["by"] == {"sad": ["m1", "m2"], "rain": ["m1"]}
    text = sheet_.html(sheet)
    assert "m1" not in text and "</script><b>" not in text and "http" not in text.replace("http-equiv", "")
    assert sheet["songs"][0]["film"] == "Film: F" and sheet["songs"][1]["film"] == "Album: G"


def written(sheet, answers):
    letters = "".join(chr(97 + a * 4 + b) for a, b in zip(answers[::2], [*answers[1::2], 0][: len(answers[::2])], strict=True))
    return f"moods1 {sheet['page']} {letters} {sheet_.check_word(sheet['page'], letters)}"


def test_the_result_is_read_and_a_cut_text_is_refused():
    sheet = made_sheet()
    text = written(sheet, [1, 2, 3, 0])
    assert sheet_.read_result(f"here you are:\n{text}\nbye now", sheet) == [1, 2, 3, 0]
    assert sheet_.read_result(text.replace(" ", "\n").upper(), sheet) == [1, 2, 3, 0]
    a, b, letters, check = text.split()
    for wrong in ("", f"{a} {b} {letters[:-1]} {check}", f"{a} {b} {letters[::-1]} {check}", f"{a} 00000000 {letters} {check}"):
        with pytest.raises(ValueError):
            sheet_.read_result(wrong, sheet)


def big_sheet(tags):
    return {"page": "0" * 8, "models": {"m": {"songs": len(tags), "answered": len(tags), "unsure": 0, "none": 0}}, "songs": [{"tags": [t], "by": {t: ["m"]}} for t in tags]}


def test_the_gate_and_the_tags_that_go():
    sheet = big_sheet(["sad"] * 80 + ["rain"] * 10 + ["rap"] * 2)
    text = sheet_.report(sheet, [[1] * 80 + [1] * 6 + [2] * 4 + [1] * 2])
    assert "GATE 1: passed" in text and "Tags that go: rain." in text and "Too few votes to ship: rap" in text and "two people" in text
    text = sheet_.report(sheet, [[1] * 60 + [2] * 20 + [1] * 12])
    assert "GATE 1: not passed" in text
    assert "88.0% right, 88 of 100" in sheet_.report(big_sheet(["sad"] * 50), [[1] * 44 + [2] * 6] * 2)


def test_exactly_85_percent_passes_and_a_half_finished_page_decides_nothing():
    sheet = big_sheet(["sad"] * 20)
    assert "GATE 1: passed" in sheet_.report(sheet, [[1] * 17 + [2] * 3])
    assert "GATE 1: not passed" in sheet_.report(sheet, [[1] * 16 + [2] * 4])
    assert "GATE 1: not decided" in sheet_.report(sheet, [[1] * 18 + [0] * 2])
    assert "GATE 1: not decided" in sheet_.report(sheet, [[3] * 20])
