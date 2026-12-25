"""The steps of the engine. Run them in the engine folder: python -m nextsong <step>

With the data in the pack, no network needed:
  test    the final comparison; the numbers must equal docs/results.json (about 2 minutes)
  site    writes site/public/data and the examples in check/ (about 1 minute)
  look    shows the first picks for a few songs: python -m nextsong look "kesariya" "munbe vaa"
  add     puts songs for thin languages and the learned clues for chart songs into the shipped files; the songs there stay
  correct puts nextsong/corrections.tsv into the shipped files: the right Apple number, film or year; no song moves
  taste   writes docs/TASTE-TEST.md, a sheet for people who know the songs
  tune    tries other settings on the tuning months (about 5 minutes)
  extra   the other numbers in docs/RESULTS.md: other methods, typed spellings, how many ratings are needed (about 5 minutes)
  label   moods and occasions for songs, by a language model: the first lines of nextsong/label.py say how, and what it costs

With the network, but without the pack:
  check-apple   asks Apple about every song on the site, 200 in a call, and prints those whose title, singers, film or year do not fit
          (about 6 minutes). "check-apple --changed" asks only about the songs of corrections.tsv, "--international" about the foreign ones, "check-apple <file>" reads answers
          that were kept, one JSON object of Apple's in a line. Such a file holds Apple's facts, so it never goes into the repo

To make a new data set, in this order (about 2 hours, 12 GB of downloads, 16 GB of memory):
  fetch   public files -> raw/
  clean   raw/ -> raw/clean
  apple   Apple song numbers -> raw/apple.jsonl; can be stopped and started again
  match   raw/ -> data/
  regional  looks up the singers of thin languages too, then matches again (about 3 minutes)
  years   MusicBrainz' core file (7.9 GB more) -> data/open.jsonl, the facts without anything from Apple; learned.py needs it
  world   adds the 2,000 best known foreign songs behind the others (Apple numbers: about 20 minutes, 5 GB of memory)
  chart   learns the clues for chart songs -> nextsong/chart_clues.json; "chart --check" prints the gate's numbers (3 minutes)
Then run tune, "test --rehearse" while anything still changes, and once at the end "test --write" and site.
"""

from __future__ import annotations

import fcntl
import hashlib
import json
import os
import shutil
import sys
import time
from pathlib import Path

from .lines import json_lines
from .rank import Factors
from .regional import FULL

ENGINE = Path(__file__).resolve().parent.parent
HOME = ENGINE.parent
RAW, DATA = HOME / "raw", HOME / "data"
SITE, CHECK, RESULTS = HOME / "site/public/data", HOME / "check", HOME / "docs/results.json"
SONGS = 12_000  # songs on the website
_START = time.time()


def log(text: str) -> None:
    print(f"[{time.time() - _START:.0f}s] {text}", flush=True)


def fetch() -> None:
    import numpy as np

    from . import artists, choose, listeners, pull, source, wikidata

    RAW.mkdir(exist_ok=True)
    dump = source.newest_dump()
    log(f"newest dump: {dump}")
    if not (RAW / "top_artists.npz").exists():
        listeners.read_top_artists(source.dump_file(dump, listeners.STATS), RAW, log)
    if not (RAW / "artist_details.jsonl").exists():
        packed = RAW / "artist.tar.xz"
        if not packed.exists():
            source.fetch_big(artists.newest_artist_file(), packed, log=log)
        names = json.loads((RAW / "artist_names.json").read_text(encoding="utf8"))
        with np.load(RAW / "top_artists.npz") as z:
            reach = np.bincount(z["artists"], minlength=len(names))
        artists.read_artists(packed, {mbid for (_, mbid), n in zip(names, reach, strict=True) if mbid and n >= 3}, RAW, log)
    wanted, table = choose.choose(RAW, log=log)
    text = json.dumps({"ids": sorted(wanted.ids), "names": sorted(wanted.names), "listeners": wanted.listeners}, ensure_ascii=False)
    (RAW / "wanted.json").write_text(text, encoding="utf8")
    (RAW / "artists_chosen.jsonl").write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in table), encoding="utf8")
    pull.pull(source.dump_file(dump, pull.LISTENS), wanted.listeners, RAW / "listens", log)
    if not (RAW / "films.tsv").exists():
        wikidata.fetch_films(RAW / "films.tsv", log)


def clean() -> None:
    from . import songs

    wanted = json.loads((RAW / "wanted.json").read_text(encoding="utf8"))
    table = songs.load(RAW / "listens", set(wanted["ids"]), set(wanted["names"]))
    log(f"plays of wanted artists: {table.num_rows:,}")
    plays, facts = songs.build(table, songs.other_names(RAW, set(wanted["ids"])), songs.secret(RAW / "listener_key"))
    songs.save(plays, facts, RAW / "clean")
    (RAW / "clean/written.json").write_text(json.dumps(songs.written(table, facts, RAW), ensure_ascii=False, indent=0), encoding="utf8")
    log(f"{len(facts):,} songs, {len(plays.song):,} plays, {plays.visit[-1] + 1:,} visits, {plays.listener.max() + 1:,} listeners")


def apple(singers: int = 1500) -> None:
    from . import songs
    from .apple import Apple, Store, numbers_from_credits, songs_of_singers
    from .wikidata import singer_numbers

    wanted = json.loads((RAW / "wanted.json").read_text(encoding="utf8"))
    same = songs.other_names(RAW, set(wanted["ids"]))
    chosen = json_lines(RAW / "artists_chosen.jsonl")
    details = {r["id"]: r["apple"] for r in json_lines(RAW / "artist_details.jsonl")}
    service, store = Apple(log), Store(RAW / "apple.jsonl")
    numbers = [n for r in chosen for n in details.get(r["id"], [])[:2]]
    songs_of_singers(service, store, list(dict.fromkeys(numbers))[:singers], log=log)
    more = singer_numbers([r["id"] for r in chosen if r["id"] and not details.get(r["id"])][:900])
    songs_of_singers(service, store, [n for some in more.values() for n in some], log=log)
    _, facts = songs.read(RAW / "clean")
    lead = {f["singers"][0] for f in facts[:12_000] if f["singers"]}
    songs_of_singers(service, store, list(numbers_from_credits(store.tracks.values(), lead, same).values()), log=log)


def match() -> None:
    from . import songs
    from .match import match as join
    from .match import read_tracks
    from .wikidata import Released

    wanted = json.loads((RAW / "wanted.json").read_text(encoding="utf8"))
    plays, facts = songs.read(RAW / "clean")
    same = songs.other_names(RAW, set(wanted["ids"]))
    plays, facts = join(plays, facts, read_tracks(RAW / "apple.jsonl"), same, Released.read(RAW / "films.tsv"), log)
    songs.save_slim(plays, facts, DATA)
    lines = ({"film": f["own_film"][0], "film_sure": f["own_film"][1], "mbids": f["mbids"]} for f in facts)
    (RAW / "clean/own.jsonl").write_text("".join(json.dumps(x, ensure_ascii=False) + "\n" for x in lines), encoding="utf8")
    shutil.copy(RAW / "clean/written.json", DATA / "written.json")


def regional() -> None:
    from . import choose, songs
    from . import language as lang
    from .apple import Apple, Store, songs_of_singers
    from .match import sure_languages
    from .regional import their_singers, without_number
    from .score import Settings, listeners_per_song, normal, pairs

    plays, facts = songs.read(DATA)
    near = normal(pairs(plays, Settings())[0], listeners_per_song(plays), Settings())
    at = without_number(facts, lang.guess(facts, near, choose.known(), sure_languages(facts)))
    same = songs.other_names(RAW, set(json.loads((RAW / "wanted.json").read_text(encoding="utf8"))["ids"]))
    known: dict[str, list[int]] = {}
    for r in json_lines(RAW / "artist_details.jsonl"):
        known.setdefault(r["name"].lower(), r["apple"])
    store = Store(RAW / "apple.jsonl")
    numbers = their_singers(facts, at, store.tracks.values(), same, known)
    log(f"{len(at)} songs of thin languages without an Apple number, by {len(numbers)} singers")
    songs_of_singers(Apple(log), store, numbers, log=log)
    match()


def years() -> None:
    from . import source
    from .wikidata import Released
    from .years import newest_core_file, open_years, recording_years

    own = json_lines(RAW / "clean/own.jsonl")
    kept = RAW / "recording_years.json"
    if not kept.exists():
        packed = RAW / "mbdump.tar.bz2"
        if not packed.exists():
            source.fetch_big(newest_core_file(), packed, log=log)
        kept.write_text(json.dumps(recording_years(packed, (m for f in own for m in f["mbids"]), log)), encoding="utf8")
    found = open_years(own, Released.read(RAW / "films.tsv"), json.loads(kept.read_text(encoding="utf8")))
    rows = ({"film": f["film"], "film_sure": f["film_sure"], "year": y} for f, y in zip(own, found, strict=True))
    (DATA / "open.jsonl").write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf8")
    log(f"an open year for {sum(map(bool, found)):,} of {len(found):,} songs, and for {sum(map(bool, found[:SONGS])):,} of the first {SONGS:,}")


def world() -> None:
    """Needs raw/ and an empty hand from Apple, 20 calls a minute at most."""
    import pyarrow as pa

    from . import extend, songs
    from . import world as world_
    from .apple import Apple, Store, songs_of_singers
    from .world_gate import number

    folder = DATA / "world"
    wanted = json.loads((RAW / "wanted.json").read_text(encoding="utf8"))
    if not (folder / "written.json").exists():
        foreign = world_.load(RAW, log=log)
        names = foreign.select(["recording_name", "release_name"])
        table = songs.load(RAW / "listens", set(wanted["ids"]), set(wanted["names"]), small=True)
        pa.default_memory_pool().release_unused()
        log(f"plays: {table.num_rows:,} of ours, {foreign.num_rows:,} of foreign songs")
        some = [table, foreign]
        del table, foreign  # so that build can let go of them
        plays, facts = songs.build(world_.both(some.pop(0), some.pop(0)), songs.other_names(RAW, set(wanted["ids"])), songs.secret(RAW / "listener_key"))
        songs.save(plays, facts, folder)
        (folder / "written.json").write_text(json.dumps(world_.written(names, RAW, facts), ensure_ascii=False, indent=0), encoding="utf8")
        del names, plays, facts
    facts = json_lines(folder / "songs.jsonl")  # the plays come later: asking Apple takes 20 minutes, and they are large
    body, shelves = extend.read(SITE / json.loads((SITE / "version.json").read_text())["version"])
    if any(s[5] == world_.WORLD for s in body["songs"]):
        sys.exit("this version has foreign songs already")
    log(f"{number(facts, body):,} songs of the site found in the data")
    world_.titled(facts)
    some = world_.candidates(facts, world_.MOST + 400)
    service, store = Apple(log), Store(RAW / "apple_world.jsonl")
    numbers, missing = world_.artist_numbers(RAW, facts, some)
    numbers += world_.search_artists(service, store, missing, log)
    songs_of_singers(service, store, numbers, log=log)
    there = {s[0] for s in body["songs"]} | {m[0] for m in body.get("moved", ())}
    chosen = world_.match(facts, some, list(store.tracks.values()), there)
    log(f"{len(chosen):,} foreign songs with an Apple number, of {len(some):,}")
    language = {s[0]: s[5] for s in body["songs"]}
    for f in facts:
        f["sure_language"] = language.get(f.get("apple", 0), "")
    before = json.dumps(shelves)
    made, shop = world_.site(songs.read(folder)[0], facts, chosen, SONGS, FULL)
    written = json.loads((folder / "written.json").read_text(encoding="utf8"))
    came = extend.add(body, shelves, made, shop, written, Factors(**body["clues"]), foreign=True)
    old = json.loads(before)
    if any(shelves[int(n)][song] != found for n, shelf in old.items() for song, found in shelf.items()):
        sys.exit("a list of an Indian song has changed")
    log(f"{came} foreign songs added, {len(body['songs'])} in all")
    _again(body, shelves)


def test(*words: str) -> None:
    from .report import final

    final(DATA, RESULTS, "--write" in words, SONGS, log, "--rehearse" in words)


def tune() -> None:
    from .report import tuning

    tuning(DATA, log)


def extra() -> None:
    from . import extra as more

    more.spellings(SITE / json.loads((SITE / "version.json").read_text())["version"], log)
    more.ratings(log)
    more.others(DATA, log)


def chart(*words: str) -> None:
    from . import chart as chart_
    from . import songs
    from .match import sure_languages

    plays, facts = songs.read(DATA)
    sure = sure_languages(facts)
    if "--check" in words:
        log(json.dumps(chart_.check(plays, facts, SONGS, sure, chart_.load())))
        return
    chart_.save(chart_.learn_all(plays, facts, list(json_lines(DATA / "open.jsonl")), SONGS, sure, log))


def _site():
    from dataclasses import replace

    from . import chart as chart_
    from . import evaluate, songs
    from . import language as lang
    from .choose import known
    from .engine import Clues
    from .match import sure_languages
    from .score import Settings
    from .site import Site

    plays, facts = songs.read(DATA)
    lesson = evaluate.Lesson.of_everybody(plays, facts, known(), Settings(), sure_languages(facts))
    # The page shows the languages corrected after the final test. The engine keeps the ones it was tested with.
    shown = lang.guess(facts, lesson.near, known(), sure_languages(facts, "languages.tsv", "labels.tsv"))
    site = Site(lesson.engine(), facts, shown, lesson.count, SONGS, full=FULL)
    return site, replace(site.shop(Clues()), clues=chart_.load()), json.loads((DATA / "written.json").read_text(encoding="utf8"))


def site() -> None:
    from . import corrections, examples

    made, shop, written = _site()
    log(f"{len(shop.songs):,} songs")
    body = json.dumps([[vars(s) for s in shop.songs], list(shop.next.items())], default=list)
    version = hashlib.sha256(body.encode()).hexdigest()[:10]
    SITE.mkdir(parents=True, exist_ok=True)
    sizes = made.write(shop, written, version, time.strftime("%Y-%m-%d"), SITE, corrections.moved(corrections.load(), {s.id for s in shop.songs}))
    # The version before this one stays, for visitors who have the page open while a new one goes online.
    old = sorted((p for p in SITE.iterdir() if p.is_dir() and p.name != version), key=lambda p: -p.stat().st_mtime)
    for folder in old[1:]:
        shutil.rmtree(folder)
    log(f"version {version}: songs.json {sizes['songs.json'] / 1e6:.2f} MB, all files {sum(sizes.values()) / 1e6:.1f} MB")
    log(f"examples: {examples.write(SITE / version, CHECK, version)}")


def add() -> None:
    from . import chart as chart_
    from . import extend

    old = json.loads((SITE / "version.json").read_text())["version"]
    body, shelves = extend.read(SITE / old)
    if "clues" in body:
        sys.exit("this version has the additions already")
    made, shop, written = _site()
    log(f"{extend.add(body, shelves, made, shop, written, chart_.load())} songs added, {len(body['songs'])} in all")
    _again(body, shelves)


def _again(body: dict, shelves: dict) -> None:
    """Writes the shipped files anew, under a new version, with the examples."""
    from . import examples, extend

    version = hashlib.sha256(json.dumps([{k: v for k, v in body.items() if k not in ("version", "made")}, shelves]).encode()).hexdigest()[:10]
    extend.write(body, shelves, version, time.strftime("%Y-%m-%d"), SITE)
    log(f"version {version}, examples: {examples.write(SITE / version, CHECK, version)}")


def correct() -> None:
    from . import corrections, extend

    old = json.loads((SITE / "version.json").read_text())["version"]
    body, shelves = extend.read(SITE / old)
    changed = corrections.apply(body, shelves, corrections.load())
    log(f"{changed} songs corrected, {len(body['moved'])} of them have another number")
    if changed:
        _again(body, shelves)


def check_apple(*words: str) -> None:
    from . import check, extend
    from .apple import Apple

    body, _ = extend.read(SITE / json.loads((SITE / "version.json").read_text())["version"])
    wanted = [s[0] for s in body["songs"]]
    if "--changed" in words:
        from . import corrections

        wanted = [f.number for f in corrections.load()]
    if "--international" in words:
        wanted = [s[0] for s in body["songs"] if s[5] == "wo"]
    files = [w for w in words if not w.startswith("--")]
    answers = check.read(Path(files[0])) if files else check.ask(Apple(log), wanted, log)
    found = check.doubts(body, answers, set(wanted))
    for line in found:
        print(line)
    log(f"{len(found)} of {len(wanted)} songs are doubtful")


def look(*asked: str) -> None:
    from . import examples
    from .rank import picks

    version = json.loads((SITE / "version.json").read_text())["version"]
    shop, index, places = examples.load(SITE / version)
    why = ("often played with it", "same film or album", "same singer", "fans play both", "popular", "guess")

    def name(r: int) -> str:
        s = shop.songs[r]
        return f"{s.title} ({places.singers[s.singers[0]] if s.singers else '?'}, {places.films[s.film] if s.film >= 0 else 'single'}, {s.year})"

    for text in asked or ("kesariya", "softly", "husn", "pal pal dil ke paas", "kun faya kun", "lag ja gale", "naatu naatu"):
        found = index.find(text)
        print(f"\n{text} -> {name(found[0]) if found else 'nothing found'}")
        for p in picks(shop, found[:1]):
            print(f"    {name(p.row)}: {why[p.reason]}")


def taste() -> None:
    from . import examples
    from .taste import sheet

    version = json.loads((SITE / "version.json").read_text())["version"]
    shop, _, places = examples.load(SITE / version)
    (HOME / "docs/TASTE-TEST.md").write_text(sheet(shop, places, version), encoding="utf8")
    log("written to docs/TASTE-TEST.md")


def label(*words: str) -> None:
    from . import extend, label_sheet
    from . import label as lb

    folder = Path(os.environ.get("SONG_LABELS") or HOME.parent / "song-labels").resolve()
    if folder.is_relative_to(HOME):
        sys.exit("answers and costs must lie outside the repo")
    folder.mkdir(parents=True, exist_ok=True)
    what, rest = (words[0], words[1:]) if words else ("", ())
    if what == "result" and rest:
        texts = [Path(w).read_text(encoding="utf8") for w in rest]
        sheet = label_sheet.of_text(folder, texts[0])
        print(label_sheet.report(sheet, [label_sheet.read_result(t, sheet) for t in texts]))
        return
    version = json.loads((SITE / "version.json").read_text())["version"]
    body, _ = extend.read(SITE / version)
    facts_file = folder / f"facts-{version}.jsonl"  # one for each list of songs; the older ones stay
    if what == "facts" and len(rest) == 2:
        rows = lb.open_facts(body, list(json_lines(Path(rest[0]))), Path(rest[1]))
        facts_file.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf8")
        log(f"{len(rows):,} songs, " + ", ".join(f"{sum(k in r for r in rows):,} with {k}" for k in ("singers", "film", "year", "language")))
        return
    models = [m for m in lb.MODELS if not rest or m.short in rest]
    if what not in ("cost", "trial", "page", "all") or len(models) < len(rest):
        sys.exit(f"{lb.__doc__}\nModels: {', '.join(m.short for m in lb.MODELS)}")
    facts = list(json_lines(facts_file))
    if [f["id"] for f in facts] != [s[0] for s in body["songs"]]:
        sys.exit(f"{facts_file.name} belongs to other songs: run the step 'label facts' again")
    rows, tags = lb.sample(body["songs"]), lb.tags()
    songs = [facts[r] for r in rows]
    if what == "cost":
        for m in models:
            for name, some in ((f"{len(songs)} songs", songs), (f"all {len(facts):,}", facts)):
                asks = [lb.request(m, some[i : i + lb.EACH], tags) for i in range(0, len(some), lb.EACH)]
                top = sum(lb.most_tokens(a) for a in asks)
                print(f"{m.name:40s} {name:12s} at most {m.cost(top, len(asks) * lb.ANSWER):7.4f} dollars, {len(asks):,} calls, each at its longest")
        return
    if what == "all":
        purse = lb.Purse(folder / "spent.jsonl")
        both = [m for m in lb.MODELS if m.short in lb.PAIR]
        alone = (folder / "running").open("w")
        try:
            fcntl.flock(alone, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            sys.exit("another run uses this folder already")
        try:
            lb.check_prices(both, lb.prices())
            lb.ask_all(both, facts, tags, folder, purse, log=log)
        except lb.Stop as why:
            log(f"stopped: {why}")
        log("used so far: {:,} tokens, {:.4f} dollars at most".format(*purse.spent))
        return
    if what == "trial":
        purse = lb.Purse(folder / "spent.jsonl", lb.TRIAL_MONEY)
        try:
            lb.check_prices(models, lb.prices())
            for m in models:
                lb.ask(m, songs, tags, folder, purse, log=log)
        except lb.Stop as why:
            log(f"stopped: {why}")
        log("used so far: {:,} tokens, {:.4f} dollars at most".format(*purse.spent))
        return
    said = {}
    for m in models:
        got = lb.Answers(folder, m).got
        said[m.name] = {s["id"]: got[k] for s in songs if (k := lb.about(m, s, tags)) in got}
        log(f"{m.name}: {len(said[m.name])} of {len(songs)} songs answered")
    log(f"the page: {label_sheet.save(folder, label_sheet.items(body, rows, {m: g for m, g in said.items() if g}, tags))}")


_ALL = (fetch, clean, apple, match, regional, years, test, tune, extra, chart, site, add, world, correct, check_apple, look, taste, label)
STEPS = {f.__name__.replace("_", "-"): f for f in _ALL}

if __name__ == "__main__":
    if len(sys.argv) < 2 or sys.argv[1] not in STEPS:
        sys.exit(__doc__)
    STEPS[sys.argv[1]](*sys.argv[2:])
