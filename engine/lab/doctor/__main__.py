"""The data doctor: looks for wrong songs in the list, collects proof, and asks the owner. Offline, no part of the site.

  python -m lab.doctor collect <folder>   asks Apple and ListenBrainz about every song (10 minutes, a stopped run goes on)
  python -m lab.doctor page <folder>      finds, researches, doubts, and writes data/doctor/page.html (the first time 30 minutes)
  python -m lab.doctor answers <file>     says what the owner's answers would change; with --write it changes the hand-made lists
  python -m lab.doctor trial <folder>     the test with 120 songs, writes engine/lab/doctor/results.json

<folder> holds data/world/songs.jsonl, the songs of the listeners' files as `python -m nextsong world` makes them, and
raw/films.tsv. --offline asks nobody and uses only answers that were kept. Nothing from Apple goes to a model or into git.
"""

from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

from nextsong import corrections
from nextsong.lines import json_lines
from nextsong.wikidata import Released

from . import answers as said
from . import collect as ask
from . import split as test
from .facts import HOME, KEPT, SITE, Known, genres_in, played_in, songs_of, spoken_in, tracks_in
from .finder import find
from .page import cases_file, page
from .researcher import Researcher
from .sceptic import Word
from .trial import blind, trial
from .work import run
from .writer import same_person, write

NOW, BEFORE, HEARD = KEPT / "apple.jsonl", KEPT / "apple-before.jsonl", KEPT / "recordings.jsonl"
PAGE, CASES, RESULTS = KEPT / "page.html", KEPT / "cases.json", Path(__file__).with_name("results.json")
NAMES, MOST_NAMES = KEPT / "names.tsv", 10  # pairs of singers' names: all in the file, the best known on the page
EACH = 6  # recordings of one song that we ask about, the most played first


def log(text: str) -> None:
    print(text, file=sys.stderr, flush=True)


def _list() -> tuple[str, dict]:
    version = json.loads((SITE / "version.json").read_text(encoding="utf8"))["version"]
    return version, json.loads((SITE / version / "songs.json").read_text(encoding="utf8"))


def _listened(folder: Path) -> list[dict]:
    return json_lines(folder / "data/world/songs.jsonl")


def _collect(folder: Path) -> None:
    songs = songs_of(_list()[1], _listened(folder))
    ask.apple_records((s.number for s in songs), NOW, log)
    ask.recordings((m for k in range(EACH) for s in songs for m in s.heard[k : k + 1]), HEARD, log)
    if not BEFORE.exists():
        ask.apple_records((s[0] for s in test.before()["songs"]), BEFORE, log)


def _spoken(version: str, body: dict) -> dict[int, tuple[str, str]]:
    """Languages from the music graph, which is made for one version of the list. Without it the doctor asks about fewer languages."""
    file = HOME / "ask" / version / "graph.json"
    file = file if file.exists() else KEPT / "graph.json"
    graph = json.loads(file.read_text(encoding="utf8")) if file.exists() else {}
    if graph.get("data") != version:
        log("no music graph for this list: languages are only compared with Apple and with what people told us")
        return {}
    return spoken_in(graph, body["languages"])


def _page(folder: Path, offline: bool) -> None:
    version, body = _list()
    known = Known(songs_of(body, _listened(folder)), tracks_in(NOW), played_in(HEARD), _spoken(version, body), genres_in(NOW))
    released = Released.read(folder / "raw/films.tsv")
    findings = find(known, released)
    log(f"finder: {len(findings)} suspicions, {dict(Counter(f.kind for f in findings))}")
    researcher = Researcher(known, KEPT, offline, log, released)
    done = run(findings, researcher)
    log(f"sceptic: {dict(Counter(str(o.word) for _, o in done))}, services that did not answer: {researcher.silent or 'none'}")
    fixes, there = corrections.load(), {s.number for s in known.songs}
    # Two suspicions about one song would ask twice. A wrong recording explains a wrong year and a wrong film.
    wrong = {c.song.row for c, o in done if o.word in (Word.LIKELY, Word.MAYBE) and c.finding.kind == "recording"}
    asked = [
        p
        for c, o in done
        if c.finding.kind != "singer" and (c.finding.kind in ("recording", "double", "language") or c.song.row not in wrong)
        if (p := write(c, o, fixes, there, body["languages"]))
    ]
    pairs = same_person(done)
    NAMES.write_text("".join(f"{p.title}\t{p.singer}\n" for p in pairs), encoding="utf8")
    asked += pairs[:MOST_NAMES]
    log(f"{len(pairs)} pairs of names that look like one singer, all in {NAMES}")
    PAGE.write_text(page(asked, version), encoding="utf8")
    CASES.write_text(cases_file(asked, version), encoding="utf8")
    still = [f"{c.song.title} ({', '.join(c.song.singers[:2])})" for c, o in done if o.word == Word.OPEN]
    log(f"{len(still)} suspicions stay open, because Apple's search did not answer: {'; '.join(still[:10])}")
    log(f"{len(asked)} cases for the owner: {dict(Counter((p.kind, p.word) for p in asked))}, {sum(bool(p.line) for p in asked)} with a line\n{PAGE}")


def _answers(file: Path, change: bool) -> None:
    cases = json.loads(CASES.read_text(encoding="utf8"))
    got = said.read(file, cases)
    ready, by_hand = said.accept(got, cases, write=change)
    for c in ready:
        print(f"{c['file']}: {c['line']}")
    for c in by_hand:
        print(f"somebody has to look: row {c['row']}, {c['title']} ({c['singer']}), {c['kind']}")
    for (kind, word, answer), n in sorted(said.counted(got, cases).items()):
        log(f"{kind}, {word}: {answer} {n} times")
    log("written. Next: python -m nextsong correct (HANDOVER.md, section 6)" if change else "nothing changed. --write puts these lines into the lists")


def _trial(folder: Path, offline: bool) -> None:
    body = test.before()
    version, _ = _list()
    known = Known(songs_of(body, _listened(folder)), tracks_in(BEFORE), played_in(HEARD), _spoken(version, body), genres_in(BEFORE))
    some = test.split(body, known.tracks)
    films = Released.read(folder / "raw/films.tsv")
    made = trial(
        Researcher(known, KEPT, offline, log, films), some, corrections.load(), Researcher(blind(known, some.recordings), KEPT, offline, log, films), films
    )  # fmt: skip
    RESULTS.write_text(json.dumps(made, indent=1) + "\n", encoding="utf8")
    print(json.dumps(made, indent=1))


def main(words: list[str]) -> None:
    flags, rest = {w for w in words if w.startswith("--")}, [w for w in words if not w.startswith("--")]
    if len(rest) != 2 or rest[0] not in ("collect", "page", "answers", "trial") or flags - {"--offline", "--write"}:
        sys.exit(__doc__)
    step, place = rest[0], Path(rest[1])
    lock = None if step == "answers" or "--offline" in flags else ask.alone(KEPT)
    if step == "collect":
        _collect(place)
    elif step == "page":
        _page(place, "--offline" in flags)
    elif step == "answers":
        _answers(place, "--write" in flags)
    else:
        _trial(place, "--offline" in flags)
    if lock:
        lock.close()


if __name__ == "__main__":
    main(sys.argv[1:])
