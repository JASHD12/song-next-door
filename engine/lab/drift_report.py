"""Is the site's list of songs getting old? One report from public data alone. It changes nothing.

    lab/.venv/bin/python -m lab.drift_report            in the engine folder; prints the report
    ... --out report.md                                 writes it into a file, and "old=yes" or "old=no" to $GITHUB_OUTPUT
    ... --new-base                                      also writes drift_base.json: what the list was like when it was new
    ... --since 2026-07-01 --until 2026-08-01           other days, to try the reader out

ListenBrainz publishes every day's new listens (CC0) and keeps the files for about two weeks. This reads the newest seven that
hold anything, 4 to 5 GB, and counts for each listener how many plays by singers of the list are songs that the
list does not know (listed.py). Listeners' numbers are only used to count people, in memory. The report has averages alone.

It says nothing about how good the picks are. That needs strangers, and the months after December 2026 are kept for the last
test of the engine (docs/ML-PLAN.md), so a monthly look at them would spoil it.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

import numpy as np
import pyarrow.compute as pc

from nextsong import source
from nextsong.pull import _runs, _span
from nextsong.rank import WORLD, base_title
from nextsong.titles import singers

from . import listed

HERE = Path(__file__).resolve().parent
DATA = HERE.parent.parent / "site/public/data"
BASE, TESTED = HERE / "drift_base.json", HERE / "results/drift-tune.json"  # the limits come from the lab's test
DAILY = "https://data.metabrainz.org/pub/musicbrainz/listenbrainz/incremental/"
COLUMNS = ["listened_at", "user_id", "artist_name", "recording_name"]
DAYS = 7
FEW = 250  # with fewer listeners luck alone reaches the limit more often than about 1 time in 50 (from the halves in experiments/drift.py)


class Counts:
    """Adds up plays, block by block. Titles are only cleaned for singers that the list knows."""

    def __init__(self, songs: listed.List, start: datetime, end: datetime) -> None:
        self.songs, self.start, self.end = songs, start.replace(tzinfo=None), end.replace(tzinfo=None)
        self.names: dict[str, tuple[str, ...]] = {}
        self.found: dict[tuple[str, str], tuple[int, int]] = {}
        self.listener: list[np.ndarray] = []
        self.what: list[np.ndarray] = []
        self.language: list[np.ndarray] = []
        self.read = 0

    def _singers(self, credit: str) -> tuple[str, ...]:
        if credit not in self.names:
            names = singers(credit)
            self.names[credit] = names if self.songs.singers.intersection(names) else ()
        return self.names[credit]

    def add(self, table) -> None:
        self.read += table.num_rows
        time = np.asarray(table["listened_at"]).astype("datetime64[ns]")
        table = table.filter((time >= np.datetime64(self.start)) & (time < np.datetime64(self.end)))
        credit = pc.fill_null(table["artist_name"].combine_chunks(), "").dictionary_encode()
        known = np.array([bool(self._singers(c)) for c in credit.dictionary.to_pylist()], bool)
        keep = known[np.asarray(credit.indices)] if len(known) else np.empty(0, bool)
        table = table.filter(keep)
        if not table.num_rows:
            return
        what = np.empty((table.num_rows, 2), np.int64)
        for i, song in enumerate(zip(table["artist_name"].to_pylist(), table["recording_name"].to_pylist(), strict=True)):
            if song not in self.found:
                self.found[song] = self.songs.ask(base_title(song[1] or ""), self._singers(song[0]))
            what[i] = self.found[song]
        self.listener.append(np.asarray(table["user_id"]))
        self.what.append(what[:, 0])
        self.language.append(what[:, 1])

    def numbers(self, codes: list[str]) -> dict:
        if not self.listener:
            return {"listeners": 0, "plays": 0}
        parts = (np.concatenate(x) for x in (self.listener, self.what, self.language))
        who, unknown, talk = listed.per_listener(*parts, len(codes))
        mix = listed.mix(talk)
        shares = {c: round(float(mix[i]), 4) for i, c in enumerate(codes) if mix[i] > 0}
        return {"listeners": len(who), "plays": sum(map(len, self.what)), "unknown": round(float(unknown.mean()), 4) if len(who) else 0.0, "languages": shares}


def the_list(folder: Path) -> tuple[str, listed.List, list[str], dict[str, str]]:
    """The site's Indian songs. The international ones are a small choice among millions, so nearly all songs of their artists are unknown."""
    version = json.loads((folder / "version.json").read_text(encoding="utf8"))["version"]
    body = json.loads((folder / version / "songs.json").read_text(encoding="utf8"))
    codes = [c for c in body["languages"] if c != WORLD]
    names = [singers(n) for n in body["singers"]]
    songs = ((base_title(r[1]), {n for k in r[3] for n in names[k]}, codes.index(r[5])) for r in body["songs"] if r[5] != WORLD)
    return version, listed.List(songs), codes, body["languages"]


def newest(count: int) -> list[tuple[str, source.Member]]:
    """The newest daily files that hold anything. ListenBrainz also writes empty ones."""
    folders = re.findall(r'href="(listenbrainz-dump-(\d+)-\d{8}-\d{6}-incremental)/"', source.fetch(DAILY).decode())
    out = []
    for name, _ in sorted(set(folders), key=lambda f: -int(f[1])):
        url = source.dump_file(f"{DAILY}{name}/", r"listenbrainz-spark-dump-[\d-]+-incremental\.tar")
        found = [m for m in source.members(url) if m.size > 5_000_000]
        out += [(url, m) for m in found]
        if len(out) >= count:
            break
    return out


def blocks(url: str, member: source.Member) -> Iterator:
    """The four columns of a file, 100,000 rows at a time, with requests of 16 MB as in nextsong/pull.py."""
    remote, file = source.open_parquet(url, member)
    spans = [(g, *_span(file.metadata.row_group(g))) for g in range(file.metadata.num_row_groups)]
    for start, end, some in _runs(spans):
        remote.load(start, end - start)
        for g in some:
            yield file.read_row_group(g, columns=COLUMNS, use_threads=False)
        remote.drop()


def verdict(now: dict, base: dict | None, limits: dict, version: str, today: date) -> tuple[bool, list[str]]:
    """(is the list old, why)"""
    if now["listeners"] < FEW:
        return False, [f"Only {now['listeners']} listeners had enough plays, {FEW} are needed. This run says nothing."]
    if base is None or base["version"] != version:
        return False, [
            "There is no base for this version of the lists yet. Run this once with `--new-base` soon after new lists are online, and commit `engine/lab/drift_base.json`."
        ]
    why = []
    months = (today - date.fromisoformat(base["until"])).days / 30.4
    if months >= limits["months"]:
        why.append(f"The base is {months:.0f} months old. In the lab lists of {limits['months']} months were clearly worse than new ones.")
    rise = 100 * (now["unknown"] - base["unknown"])
    if rise >= limits["unknown"]:
        why.append(f"Songs that the list does not know: {rise:+.1f} points since the base, the limit is {limits['unknown']:+.1f}.")
    codes = sorted(now["languages"].keys() | base["languages"].keys())
    moved = 100 * listed.distance(*(np.array([x["languages"].get(c, 0.0) for c in codes]) for x in (now, base)))
    # The languages are only shown. In the lab they found none of the old lists, see docs/RESULTS.md.
    return bool(why), why or [f"Nothing reached its limit: unknown songs {rise:+.1f} points, languages {moved:.1f} of 100 plays, base {months:.1f} months old."]


def page(now: dict, base: dict | None, old: bool, why: list[str], version: str, names: dict[str, str]) -> str:
    base = base if base and base["version"] == version else None
    rows = [("Listeners who count", f"{now['listeners']:,}", f"{base['listeners']:,}" if base else "-")]
    if now["listeners"]:
        rows.append(("Plays of songs that the list does not know", f"{100 * now['unknown']:.1f}%", f"{100 * base['unknown']:.1f}%" if base else "-"))
        for c, share in sorted(now["languages"].items(), key=lambda x: -x[1])[:8]:
            rows.append((f"Language: {names[c]}", f"{100 * share:.1f}%", f"{100 * base['languages'].get(c, 0):.1f}%" if base else "-"))
    lines = [
        f"**{'The lists should be made again.' if old else 'No sign that the lists are too old.'}**",
        "",
        *(f"- {w}" for w in why),
        "",
        f"| Lists {version} | {now['since']} to {now['until']} | Base{', ' + base['since'] + ' to ' + base['until'] if base else ''} |",
        "|---|---|---|",
        *(f"| {a} | {b} | {c} |" for a, b, c in rows),
        "",
        f"From the public daily files of ListenBrainz (CC0). Only plays by Indian singers with {listed.KNOWN} or more songs on the list count,",
        f"for listeners with {listed.LEAST} or more such plays. All members of ListenBrainz are in it, not only the 2,382 from whom the engine learned.",
        "It does not say how good the picks are. Nothing was changed.",
    ]
    return "\n".join(lines) + "\n"


def main() -> int:
    p = argparse.ArgumentParser(prog="python -m lab.drift_report", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--out", type=Path)
    p.add_argument("--new-base", action="store_true")
    p.add_argument("--files", type=int, default=DAYS)
    p.add_argument("--since", type=date.fromisoformat)
    p.add_argument("--until", type=date.fromisoformat)
    a = p.parse_args()
    today = datetime.now(UTC).date()
    until = a.until or today
    since = a.since or until - timedelta(days=DAYS)
    version, songs, codes, names = the_list(DATA)
    counts = Counts(songs, *(datetime(d.year, d.month, d.day, tzinfo=UTC) for d in (since, until)))
    files = newest(a.files)
    for url, member in files:
        for table in blocks(url, member):
            counts.add(table)
        print(f"{url.rsplit('/', 1)[-1]}: {counts.read:,} listens read, {sum(map(len, counts.what)):,} count", file=sys.stderr, flush=True)
    now = counts.numbers(codes) | {"version": version, "since": since.isoformat(), "until": until.isoformat()}
    if a.new_base and now["listeners"] >= FEW:
        BASE.write_text(json.dumps(now, indent=1) + "\n", encoding="utf8")
    base = json.loads(BASE.read_text(encoding="utf8")) if BASE.exists() else None
    old, why = verdict(now, base, json.loads(TESTED.read_text(encoding="utf8"))["numbers"]["limits"], version, until)
    text = page(now, base, old, why, version, names)
    print(text)
    if a.out:
        a.out.write_text(text, encoding="utf8")
    if where := os.environ.get("GITHUB_OUTPUT"):
        with open(where, "a", encoding="utf8") as f:
            f.write(f"old={'yes' if old else 'no'}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
