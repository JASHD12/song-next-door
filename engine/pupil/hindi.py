"""How names of people and films are written in Hindi: labels of Wikidata (CC0), for the ones in ask/<version>/graph.json.

    python -m pupil hindi          asks Wikidata again and writes hindi.json. Only its own item numbers leave this machine

A label counts only if it sounds like the name in our list. Some are translations of a title: they would teach nonsense.
"""

from __future__ import annotations

import json
import math
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from collections.abc import Callable
from difflib import SequenceMatcher
from pathlib import Path

from nextsong.search import fold

HERE = Path(__file__).parent
FILE = HERE / "hindi.json"
KEPT = HERE / "out" / "hindi-kept.json"
API = "https://www.wikidata.org/w/api.php"
AGENT = {"User-Agent": "song-graph/0.1"}  # no name and no address of anybody
AT_ONCE = 50
PAUSE = 7.0  # seconds between two questions: without an address of ours in the header, Wikimedia allows 10 a minute (mediawiki.org, "Rate limits")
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
    ours, theirs = fold(name), fold(hindi)
    # Sholay is written शोले, but Uday is उदय: "ay" may stand for both
    return max(SequenceMatcher(None, x, theirs).ratio() for x in (ours, ours.replace("ay", "e"))) >= LIKE


def spelled(entity: dict, name: str) -> list[str]:
    """The label, then other names, without "(1975 film)" and the like, and only what sounds like our name."""
    said = [entity.get("labels", {}).get("hi", {}).get("value", ""), *(a["value"] for a in entity.get("aliases", {}).get("hi", []))]
    clean = [" ".join(re.sub(r"[(（].*?[)）]", " ", s).replace("\u0970", ".").split()).strip(" .") for s in said]
    return list(dict.fromkeys(s for s in clean if s and HINDI.match(s) and sounds(name, s)))[:3]


def fetch(
    names: dict[str, str],
    have: dict[str, list],
    ask: Callable[[list[str]], dict] = ask,
    rest: Callable[[float], None] = time.sleep,
    until: float = math.inf,
    save: Callable[[], None] = lambda: None,
    log=print,
) -> bool:
    """names: item number -> our name. Writes into `have` how each is written, [] if nothing fits, and saves after each answer. False: the time is over."""
    ids = [i for i in names if i not in have]
    for at in range(0, len(ids), AT_ONCE):
        some = ids[at : at + AT_ONCE]
        while "entities" not in (got := ask(some)):
            wait = max(PAUSE, got.get("wait", 5))  # "maxlag" or "too many": their servers are busy, and they say for how long
            log(f"asked to wait {wait:.0f} s, {len(have)} known")
            if time.monotonic() + wait > until:
                return False
            rest(wait)
        have.update({i: spelled(got["entities"].get(i, {}), names[i]) for i in some})
        save()
        if time.monotonic() + PAUSE > until:
            return False
        rest(PAUSE)
    return True


def wanted(graph: dict, numbers: dict) -> dict[str, tuple[str, str]]:
    """Item number -> kind and our name. Who has the most songs comes first: the time may not be enough for all."""
    count: Counter[tuple[str, int]] = Counter()
    for song in graph["songs"]:
        count.update([("films", song[0]), *(("people", i) for i in {*song[2], *song[4]})])
    # One person, one film, in turn: people have more songs, so the films would never be reached
    order = []
    for k in ("people", "films"):
        most = sorted((-n, i) for (kind, i), n in count.items() if kind == k and i >= 0)
        order += [(place, k, i) for place, (_, i) in enumerate(most)]
    return {number: (kind, graph[kind][i][0]) for _, kind, i in sorted(order) if re.fullmatch(r"Q\d+", number := numbers[kind][i][0])}


def write(folder: Path, minutes: float = 40) -> bool:
    """Goes on where the last one stopped: `kept` holds the answers by item number, hindi.json only the names that got one."""
    KEPT.parent.mkdir(exist_ok=True)
    graph, numbers = (json.loads((folder / f).read_text(encoding="utf-8")) for f in ("graph.json", "graph-numbers.json"))
    kept, all_ = json.loads(KEPT.read_text(encoding="utf-8")) if KEPT.exists() else {}, wanted(graph, numbers)
    whole = fetch(
        {i: name for i, (_, name) in all_.items()},
        kept,
        until=time.monotonic() + 60 * minutes,
        save=lambda: KEPT.write_text(json.dumps(kept, ensure_ascii=False), encoding="utf-8"),
    )
    body: dict[str, dict] = {"people": {}, "films": {}}
    for i, (kind, name) in all_.items():
        if kept.get(i):
            body[kind].setdefault(name, kept[i])
    print(f"{len(kept)} of {len(all_)} asked, with a Hindi label that sounds like them: { ({k: len(v) for k, v in body.items()}) }")
    head = {"source": "Wikidata, CC0", "read": time.strftime("%Y-%m-%d", time.gmtime()), "asked": len(kept), "of": len(all_)}
    FILE.write_text(json.dumps({**head, **body}, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
    return whole
