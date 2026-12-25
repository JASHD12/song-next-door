"""The music graph, step by step. Run in the engine folder: python -m assistant.graph <step>

  fetch     asks MusicBrainz and Wikidata (some hours the first time; can be stopped and started again)
  build     joins the answers -> ask/<version>/graph.json and graph-numbers.json, coverage and how well the ways agree
  shared    the cases that Python and TypeScript must both pass -> check/graph.json
  encode *  vectors of the sixty questions
  test      sixty questions: the tool against a second sum, and against searches by words and by meaning
  live      thirty answers looked up again at Wikidata's and MusicBrainz's own pages -> a sheet to judge
  report    writes the section of docs/RESULTS.md from docs/graph-results.json and checked.tsv

* needs the environment of requirements-models.txt. Answers of the servers lie in the folder SONG_GRAPH, outside the repo.
"""

from __future__ import annotations

import gzip
import os
import sys
from collections import Counter
from pathlib import Path

from nextsong.search import fold

from .. import __main__ as main
from . import fetch as f_
from .build import film_name_shown

KEPT = Path(os.environ.get("SONG_GRAPH") or main.HOME.parent / "song-graph").resolve()
RESULTS = main.HOME / "docs/graph-results.json"
BEGIN, END = "<!-- graph: written by python -m assistant.graph report -->", "<!-- graph: end -->"
BOXES = ("films", "more_films", "recordings", "moved", "works", "named", "items", "people")


def _box(name: str) -> f_.Kept:
    return f_.Kept(KEPT / f"{name}.jsonl")


def fetch() -> None:
    KEPT.mkdir(exist_ok=True)
    facts = main._facts()
    films = f_.films(_box("films"))
    ids = [i for f in facts for i in f.get("mbids", ())]
    found = _box("recordings").fill(ids, f_.MANY, f_.recordings)
    now = _box("moved").fill([i for i in ids if not found[i]], 1, f_.moved)
    # A song without a recording is looked for by its title and first singer.
    open_ = [f for f in facts if f.get("singers") and not any(found.get(i) or now.get(i) for i in f.get("mbids", ()))]
    named = _box("named").fill([f"{f['title']}|{f['singers'][0]}" for f in open_], f_.SONGS, f_.by_name)
    others = [i for some in named.values() for i in some or ()]
    works = _box("works").fill([*(i for i in ids if found[i]), *(r["id"] for r in now.values() if r), *others], f_.MANY, f_.works)
    recs = [r for some in (found, now, *(x or {} for x in named.values())) for r in some.values() if r]
    ours = {fold(r["x"]) for key, rows in films.items() if key.split()[0] in ("name", "other") for r in rows}
    names = {film_name_shown(g["title"]) for r in recs for g in r["groups"].values() if "Soundtrack" in g["kinds"]} | {f["film"] for f in facts if "film" in f}
    more = _box("more_films").fill(sorted(n for n in names if fold(n) and fold(n) not in ours), 100, f_.named_films)
    people = {c[0] for r in recs for credit in (r["credit"], *(g["credit"] for g in r["groups"].values() if "Soundtrack" in g["kinds"])) for c in credit}
    people |= {mb for some in works.values() for w in some or () for _, mb, _ in w["people"]}
    items = _box("items").fill(sorted(people), f_.PEOPLE, f_.items)
    wanted = {i for some in items.values() for i in some or ()} | {r["x"] for key in ("composer", "lyricist") for r in films[key] if r["x"].startswith("Q")}
    wanted |= {x.rsplit("/", 1)[-1] for some in more.values() for r in some or () for x in r["composer"]}
    about = _box("people")
    about.fill(sorted(wanted), f_.PEOPLE, f_.people)
    about.fill(sorted({m for p in list(about.got.values()) for m in (p or {}).get("member", ()) if m.startswith("Q")}), f_.PEOPLE, f_.people)


def _graph(order: tuple[int, ...] = ()):
    from .build import build as join

    return join(main._facts(), {name: _box(name).got for name in BOXES}, order)


def _files() -> tuple[dict, dict]:
    return main._load(main.ASK / "graph.json"), main._load(main.ASK / "graph-numbers.json")


def _music():
    from .steps import Music

    return Music(*_files(), [s[1] for s in main._load(main.SITE / main.VERSION / "songs.json")["songs"]])


def _result(name: str, value) -> None:
    now = main._load(RESULTS) if RESULTS.exists() else {}
    main._dump(RESULTS, (now if now.get("data") == main.VERSION else {"data": main.VERSION}) | {name: value}, indent=1)


def build() -> None:
    from . import build as b_
    from .pack import coverage, pack

    g = _graph()
    body = main._load(main.SITE / main.VERSION / "songs.json")
    music = set(body["music"])
    for name, some in zip(("graph", "graph-numbers"), pack(g, main.VERSION), strict=True):
        main._dump(main.ASK / f"{name}.json", some, separators=(",", ":"))
    sizes = {f"{n}.json": [len(b := (main.ASK / f"{n}.json").read_bytes()), len(gzip.compress(b, 9))] for n in ("graph", "graph-numbers")}
    agree = {b_.WAYS[way][1]: some for way, some in b_.agreement(g).items()}
    found = coverage(g, [bool(music & set(s[3])) for s in body["songs"]])
    ways = {
        what: {" | ".join(b_.WAYS[w]): n for w, n in Counter(getattr(s, f"{what}_way") for s in g.songs).most_common() if w}
        for what in ("film", "singers", "composers", "year", "language")
    }
    out = {
        "songs": len(g.songs),
        "people": len(_files()[0]["people"]),
        "films": len(g.films),
        "sizes": sizes,
        "ways": ways,
        "agree": agree,
        "years": b_.years_agree(g),
        "languages": found,
    }
    _result("graph", out)
    for name, some in out.items():
        print(name, some if name != "languages" else "")
    for name, some in found.items():
        print(name, some)


def shared() -> None:
    from .shared import shared as cases

    main._dump(main.HOME / "check/graph.json", cases(), indent=1)


def _questions():
    from .exam import questions

    return questions(_graph())


def encode() -> None:
    from ..vectors import EMBEDDERS, Kept

    typed = [q.typed for q in _questions()]
    for e in EMBEDDERS.values():
        kept = Kept(KEPT / "vectors", e, True)
        kept.make(kept.missing(typed))


def test() -> None:
    from dataclasses import replace

    from nextsong import label
    from nextsong.language import NAMES

    from ..texts import Doc
    from ..vectors import EMBEDDERS, Kept
    from ..wish import Reader
    from ..words import Words, best
    from .exam import SHOWN, same, table

    music, some = _music(), _questions()
    _, places, _, docs = main._docs()
    reader = Reader(label.tags(), places.singers, places.films)
    g = _graph()
    names = lambda ks: tuple(g.people[k].name for k in ks)  # noqa: E731
    richer: list[Doc] = []
    for d, link in zip(docs, g.songs, strict=True):
        film = d.film or (g.films[link.film].name if link.film >= 0 else "")
        richer.append(replace(d, music=names(link.composers) or d.music, year=link.year or d.year, film=film))

    def by_words(w: Words):
        def find(q) -> list[int]:
            wish = reader.read(q.typed)
            return best(w.scores(q.typed, wish, NAMES.get(wish.language, "")), SHOWN)

        return find

    def by_tool(q) -> list[int]:
        got = music.ask(list(q.asked), SHOWN)
        return [x["row"] for x in got["found"]] if got["ok"] else []

    searches = {"Graph, with the steps given": by_tool, "Words": by_words(Words(docs)), "Words, texts with the graph's film, composer and year": by_words(Words(richer))}
    texts = main._load(main.ASK / "texts.json")["texts"]
    typed = [q.typed for q in some]
    for e in EMBEDDERS.values():
        songs, asked = Kept(main.WORK, e, False), Kept(KEPT / "vectors", e, True)
        if songs.missing(texts) or asked.missing(typed):
            print(f"{e.name}: no vectors, left out")
            continue
        close = dict(zip(typed, asked.of(typed) @ songs.of(texts).T, strict=True))
        searches[f"Meaning ({e.name.split('/')[1]})"] = lambda q, close=close: best(close[q.typed] + 2, SHOWN)
    kinds = Counter(q.steps for q in some if q.kind == "songs")
    out = {
        "questions": len(some),
        "tool_right": sum(same(q, music) for q in some),
        "about_songs": dict(kinds),
        "table": table(some, searches),
        "asked": [{"steps": q.steps, "typed": q.typed, "asked": q.asked, "right": len(q.right)} for q in some],
    }
    _result("test", out)
    print(out["tool_right"], "of", len(some), kinds, *out["table"].items(), sep="\n")
    for q in some:
        print(q.steps, q.typed, len(q.right))


def live() -> None:
    from .live import sheet

    (KEPT / "live.md").write_text(sheet(_questions(), _music(), _box("live")), encoding="utf8")


def report() -> None:
    from .report import section

    text = main.REPORT.read_text(encoding="utf8")
    before, _, rest = text.partition(BEGIN)
    main.REPORT.write_text(f"{before}{BEGIN}\n{section(main._load(RESULTS))}{END}{rest.partition(END)[2]}", encoding="utf8")


STEPS = {f.__name__: f for f in (fetch, build, shared, encode, test, live, report)}

if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in STEPS:
        sys.exit(__doc__)
    STEPS[sys.argv[1]]()
