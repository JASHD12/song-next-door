"""Decides which artists count as Indian (or close neighbours) and which listeners are worth fetching.

An artist counts if one of these is true:
1. MusicBrainz gives a South Asian country;
2. it is on the hand-written list known_artists.tsv and MusicBrainz gives no country;
3. most of its listeners are people who play a lot of artists from 1 and 2, whatever its country. This finds
   singers without a country and singers who live abroad, and leaves out foreigners who share a singer's name.
"""

from __future__ import annotations

import json
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from .artists import SOUTH_ASIA
from .titles import plain, singers

HERE = Path(__file__).parent
LEAST_PLAYS = 100  # a listener needs this many plays of wanted artists
LEAST_SHARE = 0.01  # and this share of all their plays: it halves the download and keeps 94% of the useful plays


@dataclass(frozen=True)
class Wanted:
    ids: set[str]  # MusicBrainz artist ids
    names: set[str]  # for plays without an id
    listeners: list[int]


def known() -> dict[str, str]:
    """name -> main language, from the hand-written list."""
    out = {}
    for row in (HERE / "known_artists.tsv").read_text(encoding="utf8").splitlines():
        if row and not row.startswith("#"):
            name, _, lang = row.partition("\t")
            out[" ".join(singers(name)) or name] = lang.strip()
    return out


def left_out() -> set[str]:
    """Names that the rules would let in by mistake, checked by hand."""
    file = HERE / "not_indian.txt"
    rows = file.read_text(encoding="utf8").splitlines() if file.exists() else []
    return {plain(r) for r in rows if r and not r.startswith("#")}


def countries(raw: Path) -> dict[str, str]:
    out = {}
    with (raw / "artist_country.tsv").open(encoding="utf8") as f:
        for row in f:
            mbid, country, _ = row.rstrip("\n").split("\t", 2)
            out[mbid] = country
    return out


class Top:
    """Every listener's top artists, as arrays."""

    def __init__(self, raw: Path) -> None:
        with np.load(raw / "top_artists.npz") as z:
            self.users, self.artist, self.plays = z["users"], z["artists"], z["plays"]
            self.row = np.repeat(np.arange(len(self.users)), np.diff(z["starts"]))
        self.names = [tuple(x) for x in json.loads((raw / "artist_names.json").read_text(encoding="utf8"))]

    def reach(self) -> np.ndarray:
        """Different listeners of each artist."""
        return np.bincount(self.artist, minlength=len(self.names))


def choose(raw: Path, share: float = 0.6, least_listeners: int = 6, log=print) -> tuple[Wanted, list[dict]]:
    top, where, mine, out = Top(raw), countries(raw), known(), left_out()
    good = np.zeros(len(top.names), bool)
    foreign = np.zeros(len(top.names), bool)
    banned = np.zeros(len(top.names), bool)
    words = {w for name in mine for w in name.split()}  # quick check before the slow one
    for i, (name, mbid) in enumerate(top.names):
        country = where.get(mbid)
        low = name.lower()
        if low in out:
            banned[i] = foreign[i] = True
        elif country:
            good[i], foreign[i] = country in SOUTH_ASIA, country not in SOUTH_ASIA
        elif not words.isdisjoint(low.replace(",", " ").split()):
            good[i] = any(s in mine for s in singers(name))
    reach = top.reach()
    log(f"artists by list or country: {good.sum():,}")

    # Rule 3, twice: people who play the artists found so far, then artists that mostly such people play.
    why = {int(i): "list or country" for i in np.flatnonzero(good)}
    for _ in range(2):
        mine_plays = np.bincount(top.row, weights=top.plays * good[top.artist], minlength=len(top.users))
        all_plays = np.bincount(top.row, weights=top.plays, minlength=len(top.users))
        fan = (mine_plays >= LEAST_PLAYS) & (mine_plays >= 0.10 * all_plays)
        fans = np.bincount(top.artist[fan[top.row]], minlength=len(top.names))
        new = (~good) & (~banned) & (reach >= least_listeners) & (fans >= share * reach)
        for i in np.flatnonzero(new):
            why[int(i)] = f"{fans[i]} of {reach[i]} listeners are fans of Indian music"
        good |= new
        foreign &= ~new
        log(f"added by their listeners: {new.sum():,}")

    # A name without an id is safe only if no better known foreign artist has the same name.
    best_foreign: dict[str, int] = defaultdict(int)
    best_good: dict[str, int] = defaultdict(int)
    for i, (name, _) in enumerate(top.names):
        if good[i] or foreign[i]:
            table = best_good if good[i] else best_foreign
            low = plain(name)
            table[low] = max(table[low], int(reach[i]))
    ids = {top.names[i][1] for i in np.flatnonzero(good) if top.names[i][1]}
    names = {n for n, r in best_good.items() if n and r > best_foreign.get(n, 0)}
    names |= {n for n in mine if best_foreign.get(n, 0) <= best_good.get(n, 0)}
    plays = np.bincount(top.row, weights=top.plays * good[top.artist], minlength=len(top.users))
    everything = np.bincount(top.row, weights=top.plays, minlength=len(top.users))
    listeners = sorted(int(u) for u in top.users[(plays >= LEAST_PLAYS) & (plays >= LEAST_SHARE * everything)])
    log(f"wanted: {len(ids):,} artist ids, {len(names):,} names, {len(listeners):,} listeners")
    order = sorted(np.flatnonzero(good), key=lambda i: -reach[i])
    table = [
        {"name": top.names[i][0], "id": top.names[i][1], "country": where.get(top.names[i][1], ""), "listeners": int(reach[i]), "why": why[int(i)]}
        for i in order
    ]  # fmt: skip
    return Wanted(ids, names, listeners), table
