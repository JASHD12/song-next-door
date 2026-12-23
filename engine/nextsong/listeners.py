"""Reads every member's top artists once, from the public statistics file."""

from __future__ import annotations

import json
import tarfile
import urllib.request
from pathlib import Path

import numpy as np
import pyarrow as pa

from .source import AGENT

STATS = r"listenbrainz-statistics-dump-\d+-\d+\.tar\.zst"


def read_top_artists(url: str, out: Path, log=print) -> None:
    """Streams only the first file of the statistics dump and stops. Saves listener -> (artist, plays)."""
    ids: dict[tuple[str, str], int] = {}
    users, starts, artists, plays = [], [0], [], []
    with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=120) as reply:
        stream = pa.CompressedInputStream(pa.PythonFile(reply, mode="r"), "zstd")
        # Not closed on purpose: closing would first read the other 19 GB of the file.
        tar = tarfile.open(fileobj=stream, mode="r|")  # noqa: SIM115
        member = next((m for m in tar if m.name.endswith("artists_all_time.jsonl")), None)
        if member is None:
            raise OSError("artists_all_time.jsonl is not in the statistics dump")
        for line in tar.extractfile(member):
            row = json.loads(line[line.index(b"{") :])
            users.append(row["user_id"])
            for a in row.get("data") or []:
                key = (a.get("artist_name") or "", a.get("artist_mbid") or "")
                artists.append(ids.setdefault(key, len(ids)))
                plays.append(a["listen_count"])
            starts.append(len(artists))
            if len(users) % 20_000 == 0:
                log(f"listeners read {len(users):,}, different artists {len(ids):,}")
    np.savez(
        out / "top_artists.npz",
        users=np.array(users, dtype=np.int64),
        starts=np.array(starts, dtype=np.int64),
        artists=np.array(artists, dtype=np.int32),
        plays=np.array(plays, dtype=np.int64),
    )
    (out / "artist_names.json").write_text(json.dumps(list(ids), ensure_ascii=False), encoding="utf8")
    log(f"done: listeners {len(users):,}, artists {len(ids):,}, rows {len(artists):,}")
