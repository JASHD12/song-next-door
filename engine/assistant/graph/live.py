"""Thirty answers of the tool, looked up again. The graph was built from search lists of MusicBrainz and from Wikidata's query
service. This reads the page of each single thing instead: Wikidata's page of the film with all its statements, MusicBrainz's
page of the recording with its relations, and as a third voice the beginning of the film's article in the English Wikipedia,
which is only read here and not kept in the repo. A judge then writes the verdict for each answer into checked.tsv.
"""

from __future__ import annotations

import json
import random
import re
import time
import urllib.error
import urllib.parse
import urllib.request

from .exam import SEED, Question
from .fetch import AGENT, MB, Kept, ask

ANSWERS = 30
SAID = {"P31": "is a", "P86": "composer", "P676": "lyrics by", "P577": "published", "P364": "language", "P21": "sex or gender", "P106": "job", "P434": "MusicBrainz artist"}


def _get(url: str) -> dict:
    time.sleep(1)
    with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=60) as reply:
        return json.loads(reply.read())


def _labels(ids: list[str]) -> dict[str, str]:
    if not ids:
        return {}
    how = urllib.parse.urlencode({"action": "wbgetentities", "ids": "|".join(ids[:50]), "props": "labels", "languages": "en", "format": "json"})
    return {i: e.get("labels", {}).get("en", {}).get("value", i) for i, e in _get(f"https://www.wikidata.org/w/api.php?{how}")["entities"].items()}


def item(number: str) -> dict:
    e = _get(f"https://www.wikidata.org/wiki/Special:EntityData/{number}.json")["entities"]
    e = next(iter(e.values()))
    said: dict[str, list[str]] = {}
    for p, name in SAID.items():
        for c in e.get("claims", {}).get(p, ()):
            v = c["mainsnak"].get("datavalue", {}).get("value")
            said.setdefault(name, []).append(v if isinstance(v, str) else v.get("id") or v.get("time", "")[1:11] if v else "")
    names = _labels([x for some in said.values() for x in some if re.fullmatch(r"Q\d+", x)])
    out = {"name": e.get("labels", {}).get("en", {}).get("value", ""), "said": {k: [names.get(x, x) for x in v] for k, v in said.items()}}
    page = e.get("sitelinks", {}).get("enwiki", {}).get("title", "")
    if (page and "composer" in said) or (page and "published" in said):
        out["wikipedia"] = _article(page)
    return out


def _article(page: str) -> str:
    how = urllib.parse.urlencode({"action": "query", "prop": "revisions", "rvprop": "content", "rvslots": "main", "titles": page, "format": "json", "formatversion": 2})
    text = _get(f"https://en.wikipedia.org/w/api.php?{how}")["query"]["pages"][0].get("revisions", [{}])[0].get("slots", {}).get("main", {}).get("content", "")
    box = [line.strip() for line in text.split("\n") if re.match(r"\s*\|\s*(music|released|language|director)\s*=", line)]
    return " ".join(box)[:500]


def recording(number: str) -> dict:
    try:
        r = json.loads(ask(f"{MB}recording/{number}?fmt=json&inc=artist-credits+releases+release-groups+artist-rels+work-rels+work-level-rels"))
    except urllib.error.HTTPError as e:
        return {"error": e.code}
    works = [x["work"] for x in r.get("relations", ()) if x.get("work")]
    return {
        "title": r["title"],
        "credit": [c["artist"]["name"] for c in r.get("artist-credit", ())],
        "first": r.get("first-release-date", ""),
        "people": [f"{x['type']}: {x['artist']['name']}" for x in r.get("relations", ()) if x.get("artist")],
        "works": [{"title": w["title"], "people": [f"{x['type']}: {x['artist']['name']}" for x in w.get("relations", ()) if x.get("artist")]} for w in works],
        "releases": [f"{x['title']} ({x.get('date', '')[:4]})" for x in r.get("releases", ())][:8],
    }


def chosen(some: list[Question], music) -> list[tuple[int, dict]]:
    """Thirty questions, and one song of each answer."""
    rng = random.Random(SEED + 1)
    out = []
    for n in _order(some, rng):
        got = music.ask(list(some[n].asked), 50)
        out.append((n, rng.choice(got["found"])))
    return out


def _order(some: list[Question], rng: random.Random) -> list[int]:
    fits = [n for n, q in enumerate(some) if q.kind == "songs"]
    return sorted(rng.sample(fits, ANSWERS))


def sheet(some: list[Question], music, kept: Kept) -> str:
    out = []
    for n, song in chosen(some, music):
        numbers = {x["number"] for x in song["path"] if x["source"].startswith("wikidata")} | {music.numbers["films"][f][0] for f in [music.songs[song["row"]][0]] if f >= 0}
        rec = music.numbers["songs"][song["row"]][0]
        kept.fill(sorted(numbers - {""}), 1, lambda i: {i[0]: item(i[0])}, log=lambda *a, **k: None)
        kept.fill([rec] if rec else [], 1, lambda i: {i[0]: recording(i[0])}, log=lambda *a, **k: None)
        out += [f"## {n}. {some[n].typed}", f"row {song['row']}: {song['title']} | {song.get('film', '-')} | {song.get('year', '-')} | {', '.join(song['singers'])}"]
        out += [f"- {x['what']}: {x['from']} -> {x['to']} [{x['source']} {x['number']}: {x['says']}]" for x in song["path"]]
        out += [f"  * {i}: {json.dumps(kept.got[i], ensure_ascii=False)}" for i in (*sorted(numbers - {""}), rec) if i]
    return "\n".join(out) + "\n"
