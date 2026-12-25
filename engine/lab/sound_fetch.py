"""Sound facts of our songs from AcousticBrainz (CC0, public domain, closed for new data since 2022).

Run it in the engine folder: python -m lab.sound_fetch. It asks first how many recordings are there, then fetches a few
numbers of each. Every answer goes into a file at once, so a second run goes on where the first one stopped.
The service allows 100 questions in 10 seconds. We ask about one per second.

Files, outside the repo, in SONG_SOUND (../../song-sound): counts.jsonl, low.jsonl (measured values) and high.jsonl (what
the classifiers of 2014 to 2022 made of them).
"""

from __future__ import annotations

import json
import os
import re
import time
from collections.abc import Iterable
from pathlib import Path

import urllib3

from nextsong.lines import json_lines

HOME = Path(__file__).resolve().parents[3]
FACTS = Path(os.environ.get("SONG_LABELS", HOME / "song-labels")) / "facts-30afcf84fc.jsonl"
SOUND = Path(os.environ.get("SONG_SOUND", HOME / "song-sound"))
MORE = SOUND / "order" / "all_mbids.json"
ADDRESS = "https://acousticbrainz.org/api/v1/"
AT_ONCE = 25  # the most that the service takes in one question
TWICE = 2  # files of one recording whose moods we read
MOST = 5  # files of one recording that we read. People sent the popular ones hundreds of times
PAUSE = 0.8  # seconds
FEATURES = (
    "lowlevel.average_loudness",
    "lowlevel.dynamic_complexity",
    "metadata.audio_properties.length",
    "metadata.audio_properties.replay_gain",
    "rhythm.bpm",
    "rhythm.danceability",
    "rhythm.onset_rate",
    "tonal.key_key",
    "tonal.key_scale",
    "tonal.key_strength",
)
CLASSES = {
    "danceability": "danceable", "gender": "female", "mood_acoustic": "acoustic", "mood_aggressive": "aggressive", "mood_electronic": "electronic",
    "mood_happy": "happy", "mood_party": "party", "mood_relaxed": "relaxed", "mood_sad": "sad", "voice_instrumental": "instrumental",
}  # fmt: skip
NUMBER = re.compile(r"[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}")


def numbers(facts: Iterable[dict]) -> list[str]:
    """Every recording number once, in the order of the songs. Anything that is not such a number stays out of the address."""
    return list(dict.fromkeys(m for f in facts for m in f.get("mbids", ()) if NUMBER.fullmatch(m)))


def recordings() -> list[dict]:
    """The songs with all recording numbers that we know: up to five from the open facts, then those of other spellings in
    the listening data (order_data.py), if that step has run."""
    more = json.loads(MORE.read_text()) if MORE.exists() else {}
    return [f | {"mbids": [*f.get("mbids", ()), *(m for m in more.get(str(f["row"]), ()) if m not in f.get("mbids", ()))]} for f in json_lines(FACTS)]


def groups(items: list, size: int = AT_ONCE) -> list[list]:
    return [items[i : i + size] for i in range(0, len(items), size)]


class Service:
    def __init__(self, pause: float = PAUSE) -> None:
        self.http = urllib3.ProxyManager(p, ca_certs=ca()) if (p := os.environ.get("HTTPS_PROXY")) else urllib3.PoolManager()
        self.pause = pause

    def ask(self, what: str, ids: list[str], **more: str) -> dict:
        for turn in range(6):
            time.sleep(self.pause * 2**turn)
            try:
                r = self.http.request("GET", ADDRESS + what, fields={"recording_ids": ";".join(ids), **more}, headers={"User-Agent": "song-facts-study/1.0"}, timeout=60)
            except urllib3.exceptions.HTTPError:
                continue
            if r.status == 200:
                return json.loads(r.data)
            if r.status not in (429, 500, 502, 503, 504):
                raise SystemExit(f"AcousticBrainz answers {r.status}: {r.data[:200]!r}")
        raise SystemExit("AcousticBrainz does not answer. Run this again later, it goes on from here.")


def ca() -> str | None:
    return os.environ.get("SSL_CERT_FILE") or os.environ.get("REQUESTS_CA_BUNDLE")


def slim(body: dict) -> dict:
    """The few numbers that we keep of one file, by the last part of their names."""
    out: dict = {}
    for name in FEATURES:
        value = body
        for part in name.split("."):
            value = value.get(part) if isinstance(value, dict) else None
        if isinstance(value, float | int | str):
            out[name.rsplit(".", 1)[-1]] = value
    return out


def classes(body: dict) -> dict:
    """Classifier -> the chance of its first class, from 0 to 1."""
    high = body.get("highlevel", {})
    return {name: high[name]["all"][one] for name, one in CLASSES.items() if one in high.get(name, {}).get("all", {})}


def done(file: Path) -> dict[str, dict]:
    return {x["id"]: x for x in json_lines(file)} if file.exists() else {}


def main(log=print) -> None:
    SOUND.mkdir(exist_ok=True)
    service = Service()
    ids = numbers(recordings())
    counts = SOUND / "counts.jsonl"
    known = done(counts)
    open_ = [i for i in ids if i not in known]
    log(f"{len(ids):,} recordings, {len(open_):,} not asked yet")
    with counts.open("a", encoding="utf8") as f:
        for some in groups(open_):
            found = service.ask("count", some)
            for i in some:
                f.write(json.dumps({"id": i, "count": int(found.get(i, {}).get("count", 0))}) + "\n")
            f.flush()
    known = done(counts)
    there = [i for i in ids if known[i]["count"]]
    log(f"{len(there):,} recordings are there")
    for what, file, most, keep, more in (("low-level", "low.jsonl", MOST, slim, {"features": ";".join(FEATURES)}), ("high-level", "high.jsonl", TWICE, classes, {})):
        path = SOUND / file
        have = {(x["id"], x["n"]) for x in json_lines(path)} if path.exists() else set()
        wanted = [(i, n) for i in there for n in range(min(most, known[i]["count"])) if (i, n) not in have]
        log(f"{what}: {len(wanted):,} files to read")
        with path.open("a", encoding="utf8") as f:
            for some in groups(wanted):
                found = service.ask(what, [f"{i}:{n}" for i, n in some], **more)
                for i, n in some:
                    f.write(json.dumps({"id": i, "n": n} | keep(found.get(i, {}).get(str(n), {}))) + "\n")
                f.flush()
    log("done")


if __name__ == "__main__":
    main()
