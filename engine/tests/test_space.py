"""The demo of the pupil: from a form to songs, the page, the cards and what would be uploaded. A stand-in writes the forms. No model, no torch, no network."""

from __future__ import annotations

import json
import re
import subprocess
import sys
from urllib.parse import unquote

import pytest

from evals.facts import REASONS, REPO
from nextsong.search import Entry, Index
from pupil import leak, start
from pupil.data import SYSTEM
from pupil.space import build, cards, page
from pupil.space.finder import Shelf, clean

ENGINE = REPO / "engine"
VERSION = json.loads((REPO / "site/public/data/version.json").read_text())["version"]


@pytest.fixture(scope="module")
def shelf(tmp_path_factory):
    folder = tmp_path_factory.mktemp("data")
    build.put_data(folder)
    return Shelf(folder)


def said(**fields) -> str:
    return json.dumps({"kind": "songs", "speech": "en", **fields}, ensure_ascii=False)


def html(some) -> str:
    return " ".join(some)


# ---- The form


def test_a_form_is_read_field_by_field():
    assert clean(None) is None and clean([]) is None
    assert clean({"kind": "songs", "from": 1999, "to": 1990, "singers": ["A\u202e  B", 5, ""], "moods": "sad", "from_": 1, "clean": "yes"}) == {
        "kind": "songs", "speech": "en", "singers": ["A B"], "moods": ["sad"], "from": 1990, "to": 1999
    }  # fmt: skip
    assert clean({"kind": "songs", "taste": True})["kind"] == "unclear"
    assert clean({"kind": "unclear", "films": ["Taal"]})["kind"] == "songs"
    assert "singers" not in clean({"singers": ["Lata Mangeshkar"], "notSingers": ["Lata  Mangeshkar"], "films": ["Taal"]})
    assert "same" not in clean({"same": ["film"], "films": ["Taal"]})
    assert "from" not in clean({"from": True, "films": ["Taal"]}) and "from" not in clean({"from": 12, "films": ["Taal"]})


# ---- The search

FORMS = [
    {"composers": ["Ilaiyaraaja"], "languages": ["ta"], "from": 1980, "to": 1989},
    {"like": "Kabira", "notSingers": ["Arijit Singh"], "taste": True},
    {"singers": ["Alka Yagnik"], "from": 1990, "to": 1999},
    {"moods": ["wedding"], "languages": ["pa"]},
    {"films": ["Rockstar"], "singers": ["Mohit Chauhan"]},
    {"moods": ["rain", "sad"], "to": 1990},
    {"like": "Tum Hi Ho", "same": ["composer"]},
    {"like": "Kun Faya Kun", "same": ["singer", "film"]},
    {"like": "Kun Faya Kun", "same": ["year"]},
    {"title": "Kesariya"},
    {"languages": ["wo"], "moods": ["sad"]},
    {"words": "maa mother"},
    {"known": "less", "languages": ["ta"]},
    {"notFilms": ["Rockstar"], "singers": ["Mohit Chauhan"], "original": True},
    {"notLanguages": ["hi", "ur"], "known": "well"},
    {"clean": True},
]


@pytest.mark.parametrize("fields", FORMS, ids=lambda f: "-".join(f))
def test_songs_fit_and_reasons_are_true(shelf, fields):
    """The exam's own checks (evals/facts.py) and the site's lists of next songs say if each reason holds."""
    found = shelf.find({"kind": "songs", **fields})
    facts = shelf.facts
    assert found.songs and found.fit >= len(found.songs) and not found.note
    assert len({s.title for s in found.songs}) == len(found.songs) <= 5
    for s in found.songs:
        song = facts.songs[s.row]
        assert s.reasons
        for r in s.reasons:
            assert r.is_ in REASONS
            if r.is_ == "often played with":
                assert s.row in shelf.next[r.of]
            elif r.is_ == "language" and song.language != r.of:
                raise AssertionError(r)
            else:
                assert facts.true(song, {"is": r.is_, "of": r.of}), (s.title, r)
            assert not r.link or re.fullmatch(r"https://(www\.wikidata\.org/wiki/Q\d+|musicbrainz\.org/(recording|work|release-group)/[0-9a-f-]{36})", r.link)
        first, last = fields.get("from", 0), fields.get("to", 0)
        assert not (first or last) or (song.year and first <= song.year <= (last or 9999))
        assert song.language in fields.get("languages", [song.language]) and song.language not in fields.get("notLanguages", ())
        for no in fields.get("notSingers", ()):
            assert no not in s.singers
        assert s.film not in fields.get("notFilms", ())
        assert set(fields.get("moods", ())) & set(shelf.moods[s.row]) or "moods" not in fields
        assert "wo" in fields.get("languages", ()) or s.row not in shelf.foreign or "notLanguages" in fields


def test_songs_that_share_the_composer(shelf):
    start_ = shelf.song("Tum Hi Ho")
    music = set(shelf.pick(start_, [], {}, None, None, []).music)
    for s in shelf.find({"kind": "songs", "like": "Tum Hi Ho", "same": ["composer"]}).songs:
        assert music & set(s.music) and s.row != start_


@pytest.mark.parametrize(
    ("form", "says"),
    [
        (None, "no form"),
        ({"kind": "other"}, "not a wish for songs"),
        ({"kind": "unclear"}, "nothing to search by"),
        ({"singers": ["Qwertz Uiopas"]}, 'called "Qwertz Uiopas"'),
        ({"like": "Qwertz Uiopas Song"}, "No song here is called"),
        ({"languages": ["or"]}, "Nothing in our open facts"),
        ({"singers": ["Kishore Kumar"], "from": 2020}, "Nothing in our open facts"),
        ({"films": ["Rockstar"], "singers": ["Kishore Kumar"]}, "Nothing in our open facts"),
    ],
)
def test_no_songs_and_why(shelf, form, says):
    found = shelf.find(form)
    assert not found.songs and says in found.note


def test_gaps_in_the_facts_are_told(shelf):
    found = shelf.find({"kind": "songs", "moods": ["rain"], "to": 1990, "clean": True})
    assert found.left_out["years"] > 1000 and found.left_out["mood"] > 1000 and "explicit" in found.unchecked[0]
    shown = page.songs_html(found)
    assert "Left out, because our open facts have gaps" in shown and "Not checked here: explicit" in shown


def test_the_link_leads_to_the_song_and_holds_no_number_of_apple(shelf):
    """Our page searches for title and first singer. The same search in Python must bring that song."""
    b = json.loads((REPO / "site/public/data" / VERSION / "songs.json").read_text(encoding="utf-8"))
    index = Index([Entry(s[1], b["films"][s[2]][0] if s[2] >= 0 else "", tuple(b["singers"][k] for k in s[3])) for s in b["songs"]])
    rows = range(0, len(b["songs"]), 97)
    links = [shelf.pick(row, [], {}, None, None, []).link for row in rows]
    hits = sum(row in index.find(unquote(link.split("?find=")[1])) for row, link in zip(rows, links, strict=True))
    assert hits >= 0.98 * len(rows)
    assert not any(str(b["songs"][row][0]) in link for row, link in zip(rows, links, strict=True))


# ---- The page


def test_a_turn_shows_the_songs_before_the_slow_half(shelf):
    asked = []

    def ask(wish, trained):
        asked.append((wish, trained))
        return said(films=["Rockstar"], singers=["Mohit Chauhan"]) if trained else said(films=["Rockstar"], moods=["party"])

    steps = list(page.turn(ask, shelf, "  Rockstar\n gaane ", True))
    assert asked == [("Rockstar gaane", True), ("Rockstar gaane", False)]
    assert "writing" in steps[0][0] and "writing" in steps[0][1]
    assert "writing" in steps[1][0] and "Mohit Chauhan" in steps[1][1] and "Find it on Song Next Door" in steps[1][2]
    assert "party" in steps[2][0] and steps[2][0].count("differs") == 1 and "Only in the other form: Singers" in steps[2][0]
    assert len(list(page.turn(ask, shelf, "x", False))) == 2 and len(asked) == 3
    assert next(page.turn(ask, shelf, " \u202e ", True))[2].startswith("<p") and len(asked) == 3


def test_text_from_outside_never_becomes_page_code(shelf):
    bad = "<img src=x onerror=alert(1)>"
    for answer in (said(singers=[bad]), bad, said(films=["Rockstar"], words=bad), '{"kind":"songs","title":"' + bad + '"}'):
        shown = "".join(html(s) for s in page.turn(lambda w, t, a=answer: a, shelf, bad))
        assert "<img" not in shown and "&lt;img" in shown


def test_a_broken_model_tells_nothing_of_the_wish(shelf, capsys):
    def ask(wish, trained):
        raise RuntimeError(f"cannot read {wish}")

    last = list(page.turn(ask, shelf, "my secret wish"))[-1]
    got = page.tool(ask, shelf, "my secret wish")
    shown = capsys.readouterr()
    assert "could not answer" in last[2] and not got["songs"]
    assert "secret" not in html(last) + json.dumps(got) + shown.out + shown.err and "RuntimeError" in shown.out


def test_nothing_is_written_while_it_answers(shelf, tmp_path):
    """An ear at every file that Python opens for writing."""
    code = f"""
import sys
from pathlib import Path
from pupil.space import build, page
from pupil.space.finder import Shelf
build.put_data(Path({str(tmp_path)!r}))
shelf, wrote = Shelf(Path({str(tmp_path)!r})), []
sys.addaudithook(lambda e, a: wrote.append(a) if e == "open" and isinstance(a[1], str) and set(a[1]) & set("wax+") else None)
list(page.turn(lambda w, t: '{{"kind":"songs","films":["Rockstar"]}}', shelf, "my secret wish"))
page.tool(lambda w, t: '{{"kind":"songs","films":["Rockstar"]}}', shelf, "my secret wish")
assert not wrote, wrote
"""
    done = subprocess.run([sys.executable, "-c", code], cwd=ENGINE, capture_output=True, text=True)
    assert done.returncode == 0, done.stderr[-800:]
    assert "secret" not in done.stdout + done.stderr


def test_the_tool_for_programs(shelf):
    got = page.tool(lambda w, t: said(composers=["Ilaiyaraaja"], languages=["ta"]), shelf, "x")
    assert json.loads(json.dumps(got)) == got and len(got["songs"]) == 5
    assert "Music by Ilaiyaraaja (" in got["songs"][0]["reasons"][0] and got["songs"][0]["link"].startswith("https://listen.")
    assert page.tool(lambda w, t: "no form", shelf, "x")["form"] is None
    assert page.tool(lambda w, t: said(), shelf, "")["songs"] == []


def test_our_examples_are_not_the_exam():
    guard = leak.Guard.exam()
    tried = json.loads((ENGINE / "pupil/space/tried.json").read_text(encoding="utf-8"))
    assert all(not guard.near(w) for w in [*page.EXAMPLES, *(x["wish"] for x in tried["wishes"])])


def test_the_page_and_the_tool_in_gradio(shelf):
    """Only where Gradio is installed: it is not among the engine's own packages."""
    pytest.importorskip("gradio")
    from pupil.space import app

    demo = app.build(lambda w, t: said(films=["Rockstar"]), shelf)
    shown = demo.get_api_info()["named_endpoints"]
    assert list(shown) == ["/songs_for_a_wish"]


# ---- The cards


def test_cards_are_what_the_numbers_give():
    n = json.loads(cards.NUMBERS.read_text(encoding="utf-8"))
    assert (cards.HERE / "MODEL_CARD.md").read_text(encoding="utf-8") == cards.model_card(n)
    assert (cards.HERE / "DATA_CARD.md").read_text(encoding="utf-8") == cards.data_card(n)


def test_numbers_agree_with_the_files_of_the_run():
    n = json.loads(cards.NUMBERS.read_text(encoding="utf-8"))
    kept = json.loads((ENGINE / f"pupil/results/{n['run']}.json").read_text(encoding="utf-8"))
    assert all(n[k] == kept[k] for k in ("base", "revision", "data", "seed", "settings", "val", "versions", "card"))
    assert (n["base"], n["revision"]) == (start.BASE, start.REVISION)
    run = ENGINE / "pupil/runs" / n["run"]
    if (run / "tuning.json").exists():  # not in git
        assert cards.numbers(run) == n


def test_cards_say_what_is_open():
    model, data = ((cards.HERE / f).read_text(encoding="utf-8") for f in ("MODEL_CARD.md", "DATA_CARD.md"))
    assert "check half is still closed" in model and SYSTEM in model
    head = data.split("---")[1]
    assert "# OPEN" in head and not re.search(r"^license:", head, re.M)


# ---- What would go up


@pytest.fixture
def run(tmp_path):
    """A run in small, with files beside it that must stay here."""
    from pupil.job.train import checksum

    folder = tmp_path / "run"
    (folder / "adapter").mkdir(parents=True)
    for f in ("adapter_config.json", "adapter_model.safetensors", "training_args.bin", "README.md"):
        (folder / "adapter" / f).write_text(f"{f}: stand-in")
    for f in ("train.jsonl", "val.jsonl", "exam.jsonl", "pupil-exam.jsonl", "tuning.json"):
        (folder / f).write_text(f"{f}: stand-in")
    files = {f"adapter/{f}": checksum(folder / "adapter" / f) for f in build.ADAPTER}
    (folder / "result.json").write_text(json.dumps({"files": files}))
    (folder / "run.json").write_text(
        json.dumps({**dict.fromkeys(build.SETTINGS, "x"), "bucket": "private", "files": {f: checksum(folder / f) for f in ("train.jsonl", "val.jsonl")}})
    )
    return folder


def test_only_what_is_on_the_lists_goes_up(run, tmp_path):
    out = tmp_path / "out"
    build.build(run, "somebody", out)
    files = {str(f.relative_to(out)) for f in out.rglob("*") if f.is_file()}
    assert {f for f in files if f.startswith("model/")} == {"model/README.md", "model/adapter_config.json", "model/adapter_model.safetensors"}
    assert {f for f in files if f.startswith("dataset/")} == {"dataset/README.md", "dataset/train.jsonl", "dataset/val.jsonl"}
    assert not [f for f in files if re.search(r"exam|wishes|golden|songs\.json|training_args|tuning|spent|composers|label", f)]
    assert "NAME/" not in "".join((out / f / "README.md").read_text(encoding="utf-8") for f in ("space", "model", "dataset"))
    assert set(json.loads((out / "space/pupil/space/settings.json").read_text())) == set(build.SETTINGS)
    numbers = {str(s[0]) for s in json.loads((REPO / "site/public/data" / VERSION / "songs.json").read_text(encoding="utf-8"))["songs"] if s[0] > 10**8}
    data = "".join(f.read_text(encoding="utf-8") for f in (out / "space/pupil/space/data").iterdir())
    assert not numbers & set(re.findall(r"\d{9,}", data))  # Apple's song numbers
    # The folder stands on its own: nothing of the repo is needed beside it.
    # -S keeps other packages out, so it shows too that only model.py and app.py need some
    code = """from pathlib import Path
from pupil.space import page
from pupil.space.finder import Shelf
print(len(Shelf(Path("pupil/space/data")).find({"films": ["Rockstar"]}).songs))"""
    done = subprocess.run([sys.executable, "-S", "-B", "-c", code], cwd=out / "space", capture_output=True, text=True, env={})
    assert done.stdout.strip() == "5", done.stderr[-500:]


def test_a_changed_adapter_is_refused(run, tmp_path):
    (run / "adapter/adapter_model.safetensors").write_text("another")
    with pytest.raises(SystemExit):
        build.build(run, "somebody", tmp_path / "out")
    with pytest.raises(SystemExit):
        build.build(run, "../somebody", tmp_path / "out")


def test_versions_are_the_same_everywhere():
    needs = dict(x.split("==") for x in (build.HERE / "requirements.txt").read_text().split())
    card = (build.HERE / "SPACE_CARD.md").read_text(encoding="utf-8")
    assert f"sdk_version: {needs['gradio[mcp]']}\n" in card and start.REVISION in card and start.BASE in card
    trained = json.loads(cards.NUMBERS.read_text(encoding="utf-8"))["versions"]
    assert needs["transformers"] == trained["transformers"] and needs["peft"] == trained["peft"]
