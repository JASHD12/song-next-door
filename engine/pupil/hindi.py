"""How names of people and films are written in Hindi: labels of Wikidata (CC0), for the ones in ask/<version>/graph.json.

    python -m pupil hindi          asks Wikidata again and writes hindi.json. Only its own item numbers leave this machine

A label counts only if it sounds like the name in our list. Some are translations of a title: they would teach nonsense.
"""

from __future__ import annotations

import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from collections.abc import Callable, Iterable
from difflib import SequenceMatcher
from pathlib import Path

from nextsong.search import fold

HERE = Path(__file__).parent
FILE = HERE / "hindi.json"
API = "https://www.wikidata.org/w/api.php"
AGENT = {"User-Agent": "song-graph/0.1"}  # no name and no address of anybody
AT_ONCE = 50
PAUSE = 7.0  # seconds between two questions: without an address of ours in the header, Wikimedia allows 10 a minute (mediawiki.org, "Rate limits")
MOST_WAIT = 300
LIKE = 0.72  # how much of the sound must be the same
HINDI = re.compile(r"^[\u0900-\u097f0-9 .\-\u200c\u200d]+$")


def ask(ids: list[str]) -> dict:
    query = urllib.parse.urlencode({"action": "wbgetentities", "ids": "|".join(ids), "props": "labels|aliases", "languages": "hi", "format": "json", "maxlag": 5})
    try:
        with urllib.request.urlopen(urllib.request.Request(f"{API}?{query}", headers=AGENT), timeout=60) as reply:
            return json.loads(reply.read())
    except urllib.error.HTTPError as e:
        if e.code not in (429, 503):
            raise
        said = e.headers.get("Retry-After", "")
        return {"wait": int(said) if said.isdigit() else 30}


def sounds(name: str, hindi: str) -> bool:
    return SequenceMatcher(None, fold(name), fold(hindi)).ratio() >= LIKE


def spelled(entity: dict, name: str) -> list[str]:
    """The label, then other names, without "(1975 film)" and the like, and only what sounds like our name."""
    said = [entity.get("labels", {}).get("hi", {}).get("value", ""), *(a["value"] for a in entity.get("aliases", {}).get("hi", []))]
    clean = [" ".join(re.sub(r"[(（].*?[)）]", " ", s).replace("\u0970", ".").split()).strip(" .") for s in said]
    return list(dict.fromkeys(s for s in clean if s and HINDI.match(s) and sounds(name, s)))[:3]


def fetch(names: dict[str, str], ask: Callable[[list[str]], dict] = ask, rest: Callable[[float], None] = time.sleep, log=print) -> dict[str, list[str]]:
    """names: item number -> our name. Gives our name -> how it is written in Hindi."""
    out: dict[str, list[str]] = {}
    ids = sorted(names, key=lambda i: int(i[1:]))
    for at in range(0, len(ids), AT_ONCE):
        some = ids[at : at + AT_ONCE]
        for attempt in range(8):
            got = ask(some)
            if "entities" in got:
                break
            wait = got.get("wait", 5) * (attempt + 1)  # "maxlag" or "too many": their servers are busy, and they say for how long
            if wait > MOST_WAIT:
                raise RuntimeError(f"Wikidata asks for {wait} seconds of rest: come back later")
            rest(wait)
        else:
            raise RuntimeError("Wikidata gave no answer")
        for item, entity in got["entities"].items():
            if item in names and (how := spelled(entity, names[item])):
                out.setdefault(names[item], how)
        rest(PAUSE)
    log(f"{len(out)} of {len(names)} names have a Hindi label that sounds like them")
    return dict(sorted(out.items()))


def wanted(graph: dict, numbers: dict) -> dict[str, dict[str, str]]:
    def some(rows: Iterable, items: Iterable) -> dict[str, str]:
        return {n[0]: row[0] for row, n in zip(rows, items, strict=True) if re.fullmatch(r"Q\d+", n[0])}

    return {"people": some(graph["people"], numbers["people"]), "films": some(graph["films"], numbers["films"])}


def write(folder: Path) -> None:
    graph, numbers = (json.loads((folder / f).read_text(encoding="utf-8")) for f in ("graph.json", "graph-numbers.json"))
    body = {kind: fetch(names) for kind, names in wanted(graph, numbers).items()}
    FILE.write_text(json.dumps({"source": "Wikidata, CC0", "read": time.strftime("%Y-%m-%d", time.gmtime()), **body}, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
