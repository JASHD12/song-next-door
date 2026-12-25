"""Names, films and titles that the made-up wishes speak of, out of open data only.

    python -m pupil facts --world <songs.jsonl>     writes facts.json (CC0: MusicBrainz, ListenBrainz, Wikidata)

People, films and years come from ask/<version>/graph.json, whose sources are open. The titles do not: the ones on the site are Apple's.
So a song counts only if its MusicBrainz number stands in the lab's data "world", and it is called as it is called there.
"""

from __future__ import annotations

import hashlib
import json
import re
from collections import Counter
from pathlib import Path

from . import hindi

HERE = Path(__file__).parent
FILE = HERE / "facts.json"
WORLD = "dfc1c39109d9bc39e7d1fc53ec1d1cb5a37c3b4a838124cf2f456d0e917a41c8"  # songs.jsonl of "world" 71a5cfa0c2 in engine/lab/data.json
PEOPLE, FILMS, SONGS, ABROAD = 1400, 1500, 4000, 400
CODES = {
    "Hindi": "hi", "Tamil": "ta", "Punjabi": "pa", "Telugu": "te", "Malayalam": "ml", "Urdu": "ur", "Bengali": "bn", "Kannada": "kn", "Haryanvi": "hr",
    "Marathi": "mr", "English": "en", "Bhojpuri": "bh", "Gujarati": "gu", "Assamese": "as",
}  # fmt: skip
PLAIN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9 .,'&!?-]{1,48}$")


def bare(title: str) -> str:
    """'Kesariya (From "Brahmastra")' is asked for as "Kesariya"."""
    return re.split(r"\s*[(\[]|\s+-\s+", title.replace("’", "'"))[0].strip()


def titles(world: Path) -> dict[str, tuple[str, int]]:
    out = {}
    with world.open(encoding="utf-8") as lines:
        for line in lines:
            song = json.loads(line)
            name = bare(song["title"])
            if PLAIN.match(name) and not song["version"]:
                out |= dict.fromkeys(song["mbids"], (name, song["listeners"]))
    return out


def build(graph: dict, numbers: dict, named: dict[str, tuple[str, int]], hindi: dict) -> dict:
    people, films = graph["people"], graph["films"]
    sings, makes, seen, songs, abroad = Counter(), Counter(), set(), [], 0
    for row, number in sorted(zip(graph["songs"], numbers["songs"], strict=True), key=lambda x: -named.get(x[1][0], ("", 0))[1]):
        film, _, singers, _, composers, _, _, year, _, language, _ = row
        if number[0] not in named:
            continue
        title, listeners = named[number[0]]
        code = CODES.get(graph["languages"][language], "") if language >= 0 else ""
        if code in ("", "en"):  # people ask us for Indian songs: of the others only the best known
            abroad += 1
            if abroad > ABROAD:
                continue
        sings.update(singers)
        makes.update(composers)
        key = (title.lower(), film)
        if key not in seen:
            seen.add(key)
            songs.append((listeners, title, film, singers[:3], composers[:3], year or 0, code))
    in_film = Counter(s[2] for s in songs if s[2] >= 0)

    def person(i: int, count: int) -> dict:
        name = people[i][0]
        return {"name": name, "songs": count, "hindi": hindi["people"].get(name, [])}

    def most(counted: Counter) -> list[dict]:
        order = sorted(counted.items(), key=lambda x: (-x[1], people[x[0]][0]))
        return [person(i, n) for i, n in order if n >= 2 and PLAIN.match(people[i][0])][:PEOPLE]

    some_films = [
        {"name": films[i][0], "year": films[i][1] or 0, "songs": n, "composers": [people[c][0] for c in films[i][2]], "hindi": hindi["films"].get(films[i][0], [])}
        for i, n in sorted(in_film.items(), key=lambda x: (-x[1], films[x[0]][0]))
        if PLAIN.match(films[i][0])
    ]
    songs.sort(key=lambda s: (-s[0], s[1], s[2]))
    some_songs = [
        {"title": t, "film": films[f][0] if f >= 0 else "", "singers": [people[i][0] for i in s], "composers": [people[i][0] for i in c], "year": y, "language": code}
        for _, t, f, s, c, y, code in songs
        if s and all(PLAIN.match(people[i][0]) for i in s)
    ]
    return {"singers": most(sings), "composers": most(makes), "films": some_films[:FILMS], "songs": some_songs[:SONGS]}


def write(folder: Path, world: Path) -> None:
    if hashlib.sha256(world.read_bytes()).hexdigest() != WORLD:
        raise SystemExit("This is not the file songs.jsonl of the lab's data \"world\" 71a5cfa0c2")
    graph, numbers, labels = (json.loads(f.read_text(encoding="utf-8")) for f in (folder / "graph.json", folder / "graph-numbers.json", hindi.FILE))
    body = build(graph, numbers, titles(world), labels)
    head = {"source": "MusicBrainz, ListenBrainz (world 71a5cfa0c2) and Wikidata", "licence": "CC0", "graph": graph["data"]}
    parts = [f'"{k}": [\n' + ",\n".join(json.dumps(x, ensure_ascii=False) for x in rows) + "\n]" for k, rows in body.items()]
    FILE.write_text(json.dumps(head)[:-1] + ",\n" + ",\n".join(parts) + "}\n", encoding="utf-8")
    print({k: len(v) for k, v in body.items()}, {k: sum(bool(x.get("hindi")) for x in v) for k, v in body.items()})
