"""Picks the songs of the website and works out what the website ships."""

from __future__ import annotations

import json
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
from scipy import sparse

from . import display
from . import language as lang
from .engine import Clues, Engine
from .rank import FANS, FILM, GUESS, KEEP, PLAYED, POPULAR, SINGER, UNIT, Shop, Song
from .regional import LEAST, more_songs
from .score import Plays
from .titles import roles

TRUE_WITH = 3  # "often played with" needs this many different listeners
SHELVES = 256  # the next lists are cut into this many files


def merge(plays: Plays, facts: list[dict], into: np.ndarray) -> tuple[Plays, list[dict], np.ndarray]:
    """Makes songs with the same number in `into` one song. Returns the new plays, facts and old -> new numbers."""
    roots, new = np.unique(into, return_inverse=True)
    song = new[plays.song]
    people = int(plays.listener.max()) + 1
    reach = np.bincount(np.unique(song * people + plays.listener) // people, minlength=len(roots))
    order = np.argsort(-reach, kind="stable")
    rank = np.empty(len(order), np.int64)
    rank[order] = np.arange(len(order))
    new = rank[new]
    out: list[dict] = [{} for _ in roots]
    for old, f in enumerate(facts):  # best known first, so the first one leads
        lead = out[new[old]]
        if not lead:
            out[new[old]] = {**f, "singers": list(f["singers"]), "mbids": list(f["mbids"])}
        else:
            lead["singers"] += [s for s in f["singers"][:3] if s not in lead["singers"]]
            lead["mbids"] += [m for m in f["mbids"] if m not in lead["mbids"]]
            if f["film_sure"] and not lead["film_sure"]:
                lead["film"], lead["film_sure"], lead["film_shown"] = f["film"], True, f.get("film_shown", "")
    for i, r in enumerate(reach[order]):
        out[i]["listeners"] = int(r)
    song = new[plays.song]
    keep = ~np.r_[False, (song[1:] == song[:-1]) & (plays.visit[1:] == plays.visit[:-1])]
    moved = Plays(plays.listener, plays.visit, song, plays.month, plays.film, len(roots))
    return moved.where(keep), out, new


class Site:
    """Everything the website ships, before it is written to disk.

    engine and count come from the plays the site may learn from; facts need an Apple number to be shown.
    full: a regional language with fewer songs than this also gets its less known songs, after all others.
    world: the foreign songs to show, behind all others, best known first.
    """

    def __init__(
        self, engine: Engine, facts: list[dict], language: np.ndarray, count: sparse.csr_array, most: int = 8000, least: int = 10, full: int = 0, world: list[int] | None = None
    ):
        self.engine, self.language = engine, language
        known = [i for i, f in enumerate(facts) if "apple" in f and not f.get("foreign") and engine.reach[i] >= min(least, LEAST if full else least)]
        known.sort(key=lambda i: (-engine.pop[i], i))
        best = [i for i in known if engine.reach[i] >= least][:most]
        self.at = np.array([*best, *more_songs(known, set(best), language, full), *(world or [])])
        crew = roles()
        names = [[n for n in facts[i]["singers"] if crew.get(n) != "words"][:5] or facts[i]["singers"][:1] for i in self.at]
        self.singers = [n for n, _ in Counter(n for some in names for n in some).most_common()]
        place = {n: k for k, n in enumerate(self.singers)}
        self.music = frozenset(k for n, k in place.items() if crew.get(n) == "music")
        # Films: only those that two site songs share need a number, but every song shows its own.
        group = engine.film[self.at]
        self.films: list[tuple[str, int]] = []
        number: dict[int, int] = {}
        for i, g in zip(self.at, group, strict=True):
            if g >= 0:
                k = number.setdefault(int(g), len(self.films))
                if k == len(self.films):
                    self.films.append((facts[i]["film"], 0))
                if facts[i]["film_sure"]:
                    self.films[k] = (self.films[k][0], 1)
        self.rows = [
            Song(
                facts[i]["apple"],
                display.title(facts[i]["title"]),
                number.get(int(g), -1),
                tuple(place[n] for n in some),
                facts[i].get("year", 0),
                lang.CODES[language[i]],
                bool(facts[i].get("explicit")),
            )
            for i, g, some in zip(self.at, group, names, strict=True)
        ]
        self.main = np.array([engine.names.get(some[0], -1) if some else -1 for some in names])
        self.played = sparse.csr_array(count)[self.at][:, self.at].tocsr()
        self.played.data = (self.played.data >= TRUE_WITH).astype(np.float32)
        self.played.eliminate_zeros()

    def reasons(self, row: int, to: np.ndarray) -> list[int]:
        """The first true statement for each pick."""
        a = self.rows[row]
        played = set(self.played.indices[self.played.indptr[row] : self.played.indptr[row + 1]].tolist())
        far = self.engine.far
        fans = set(far.indices[far.indptr[self.main[row]] : far.indptr[self.main[row] + 1]].tolist()) if self.main[row] >= 0 else set()
        hits = set(self.hits.get(a.language, ()))
        out = []
        for r in to.tolist():
            b = self.rows[r]
            if r in played:
                out.append(PLAYED)
            elif a.film >= 0 and a.film == b.film:
                out.append(FILM)
            elif set(a.singers) & set(b.singers):
                out.append(SINGER)
            elif int(self.main[r]) in fans:
                out.append(FANS)
            else:
                out.append(POPULAR if r in hits else GUESS)
        return out

    def next_lists(self, c: Clues, k: int = KEEP) -> dict[int, list[tuple[int, int, int]]]:
        """row -> its best next songs as (row, score, reason)."""
        self.hits: dict[str, set[int]] = defaultdict(set)
        for r, s in enumerate(self.rows):
            if s.language and len(self.hits[s.language]) < 100:
                self.hits[s.language].add(r)
        out: dict[int, list[tuple[int, int, int]]] = {}
        n = len(self.at)
        for start in range(0, n, 1000):
            part = self.at[start : start + 1000]
            ask = sparse.csr_array((np.ones(len(part), np.float32), (np.arange(len(part)), part)), shape=(len(part), self.engine.songs))
            score = self.engine.score(ask, c)[:, self.at].tocsr()
            for i in range(len(part)):
                row = start + i
                a, b = score.indptr[i], score.indptr[i + 1]
                to, points = score.indices[a:b], np.floor(score.data[a:b].astype(np.float64) * UNIT + 0.5).astype(np.int64)
                keep = (to != row) & (points > 0)
                to, points = to[keep], points[keep]
                best = np.lexsort((to, -points))[:k]
                to, points = to[best], points[best]
                out[row] = list(zip(to.tolist(), points.tolist(), self.reasons(row, to), strict=True))
        return out

    def shop(self, c: Clues, k: int = KEEP) -> Shop:
        return Shop(list(self.rows), self.next_lists(c, k))

    def write(self, shop: Shop, written: dict[str, dict[str, str]], version: str, made: str, out: Path, moved: list | None = None) -> dict[str, int]:
        """songs.json, the files next/<n>.json and version.json. moved: see corrections.py. Returns their sizes in bytes."""
        folder = out / version
        (folder / "next").mkdir(parents=True, exist_ok=True)

        def dump(path: Path, value) -> int:
            text = json.dumps(value, ensure_ascii=False, separators=(",", ":"))
            path.write_text(text, encoding="utf8")
            return len(text.encode())

        used = [code for code, _ in Counter(s.language for s in self.rows).most_common() if code]
        body = {
            "version": version,
            "made": made,
            "languages": {code: lang.NAMES[code] for code in dict.fromkeys([*used, *lang.CODES])},
            "films": [[written["films"].get(n) or display.person(n, {}), sure] for n, sure in self.films],
            "singers": [display.person(n, written["people"]) for n in self.singers],
            "music": sorted(self.music),
            "songs": [[s.id, s.title, s.film, list(s.singers), s.year, s.language, int(s.explicit)] for s in self.rows],
        }
        if moved:
            body["moved"] = moved
        if shop.clues:
            body["clues"] = vars(shop.clues)
        sizes = {"songs.json": dump(folder / "songs.json", body)}
        shelves: dict[int, dict[str, list]] = defaultdict(dict)
        for row, found in shop.next.items():
            shelves[self.rows[row].id % SHELVES][str(self.rows[row].id)] = [list(x) for x in found]
        for n in range(SHELVES):
            sizes[f"next/{n}.json"] = dump(folder / "next" / f"{n}.json", shelves[n])
        sizes["version.json"] = dump(out / "version.json", {"version": version})
        return sizes
