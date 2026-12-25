"""Asks the services, politely, and keeps their answers in data/doctor. A stopped run goes on where it was."""

from __future__ import annotations

import fcntl
import json
import time
import urllib.error
import urllib.parse
import urllib.request
from collections.abc import Iterable
from pathlib import Path
from typing import TextIO

from nextsong.apple import PAUSE, Apple
from nextsong.corrections import OWN
from nextsong.lines import json_lines
from nextsong.source import AGENT

BATCH = 200  # songs in one call to Apple
RECORDINGS = 100  # recordings in one call to ListenBrainz
REST = 1.5  # seconds between two calls to the services that live from donations
APPLE = ("trackId", "trackName", "artistName", "collectionName", "releaseDate", "trackTimeMillis", "trackExplicitness", "isStreamable", "primaryGenreName")


def alone(folder: Path) -> TextIO:
    """Holds the lock of the folder: two runs at once would ask Apple more often than it allows. Keep what it returns."""
    folder.mkdir(parents=True, exist_ok=True)
    lock = (folder / "lock").open("w")
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        lock.close()
        raise SystemExit("another run of the doctor is asking already") from None
    return lock


class Search(Apple):
    """Apple's search from a machine that shares its address with others: Apple refuses about every fourth call, whatever our
    pace is. So the first waits are short. Never more than 15 calls a minute, as everywhere."""

    def ask(self, kind: str, **values) -> list[dict]:
        url = f"https://itunes.apple.com/{kind}?" + urllib.parse.urlencode(values | {"country": "IN"})
        for wait in (8, 20, 60, 120, 0):
            time.sleep(max(0.0, self.last + PAUSE - time.time()))
            self.last, self.calls = time.time(), self.calls + 1
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=60) as reply:
                    return json.loads(reply.read())["results"]
            except urllib.error.HTTPError as e:
                if e.code not in (403, 429, 500, 502, 503, 504):
                    raise
            except (OSError, ValueError):
                pass
            time.sleep(wait)
        raise OSError("no answer from Apple after five calls")


class Open:
    """MusicBrainz, ListenBrainz and Wikidata: one call at a time, and a wait after each refusal."""

    def __init__(self, log=print, tries: int = 5) -> None:
        self.last, self.log, self.tries = 0.0, log, tries

    def ask(self, url: str, body: object = None, **values: str | int) -> dict:
        """body: sent as JSON. values: a question in the address."""
        if values:
            url += "?" + urllib.parse.urlencode(values)
        data = None if body is None else json.dumps(body).encode()
        headers = AGENT | {"Accept": "application/json"} | ({"Content-Type": "application/json"} if data else {})
        for attempt in range(self.tries):
            time.sleep(max(0.0, self.last + REST - time.time()))
            self.last = time.time()
            try:
                with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=headers), timeout=40) as reply:
                    return json.loads(reply.read())
            except urllib.error.HTTPError as e:
                if e.code not in (429, 500, 502, 503, 504):
                    raise
                wait = max(int(e.headers.get("Retry-After") or 0), 3 * (attempt + 1))
            except (OSError, ValueError):
                wait = 5 * (attempt + 1)
            if attempt + 1 < self.tries:
                time.sleep(min(wait, 120))
        raise OSError(f"no answer from {urllib.parse.urlsplit(url).netloc}")

    def table(self, query: str) -> list[dict[str, str]]:
        """Rows of an answer of Wikidata's query service."""
        got = self.ask("https://query.wikidata.org/sparql", query=query, format="json")
        return [{k: v["value"] for k, v in row.items()} for row in got["results"]["bindings"]]


def _add(file: Path, lines: Iterable[dict]) -> None:
    file.parent.mkdir(parents=True, exist_ok=True)
    with file.open("a", encoding="utf8") as f:
        f.writelines(json.dumps(x, ensure_ascii=False) + "\n" for x in lines)


def apple_records(numbers: Iterable[int], file: Path, log=print) -> None:
    """Apple's record of every number, for plain comparing. A number without an answer is kept as {"none": number}."""
    seen = {a.get("trackId", a.get("none")) for a in json_lines(file)} if file.exists() else set()
    todo = [n for n in dict.fromkeys(numbers) if n not in seen and n not in OWN]
    apple = Apple(log)
    for i in range(0, len(todo), BATCH):
        some = todo[i : i + BATCH]
        found = [{k: a.get(k) for k in APPLE} for a in apple.ask("lookup", id=",".join(map(str, some))) if a.get("trackId")]
        _add(file, found + [{"none": n} for n in some if n not in {a["trackId"] for a in found}])
        log(f"Apple: {min(i + BATCH, len(todo)):,} of {len(todo):,}")


def recordings(ids: Iterable[str], file: Path, log=print, service: Open | None = None) -> None:
    """Title, artists, length, first year and links of recordings: MusicBrainz' facts as ListenBrainz hands them out, 100 at once."""
    seen = {a["id"] for a in json_lines(file)} if file.exists() else set()
    todo = [m for m in dict.fromkeys(ids) if m not in seen]
    service = service or Open(log)
    for i in range(0, len(todo), RECORDINGS):
        some = todo[i : i + RECORDINGS]
        found = service.ask("https://api.listenbrainz.org/1/metadata/recording/", {"recording_mbids": some, "inc": "artist release"})
        _add(file, ({"id": m, "answer": _less(found.get(m) or {})} for m in some))
        if i // RECORDINGS % 20 == 0:
            log(f"recordings: {min(i + RECORDINGS, len(todo)):,} of {len(todo):,}")


def _less(answer: dict) -> dict:
    """Only what facts.played_of reads."""
    r, release = answer.get("recording") or {}, answer.get("release") or {}
    links = [{"url": x["url"]} for x in r.get("url_rels") or () if "apple.com" in x.get("url", "")]
    return {
        "recording": {k: r[k] for k in ("name", "length", "first_release_date", "isrcs") if r.get(k)} | ({"url_rels": links} if links else {}),
        "artist": {"artists": [{"name": a.get("name", "")} for a in (answer.get("artist") or {}).get("artists", ())]},
        "release": {k: release[k] for k in ("name", "year") if release.get(k)},
    }
