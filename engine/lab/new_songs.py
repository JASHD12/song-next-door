"""Vectors for songs that nobody has played: from text, facts and sound, trained by contrast to lie near what listeners play
around such a song. The experiment is experiments/newborn.py.

Two questions. In both only the newest song of the visit counts, and it has no plays; five picks, strangers.

    hidden  a fifth of the songs of the page is taken away with all plays, always whole films and albums, as if they came out
            tomorrow. The picks come from the other four fifths. Five times, so that each song is hidden once
    real    songs that really were new: no learner had played them before the months of the test

Rival: today's rule for chart songs (rank.from_clues with the learned factors of chart_clues.json). These factors were learned
from August 2025 to July 2026, also from the strangers of the tuning months. It is four numbers, and it helps the rival, not us.

How a song gets its vector: x (text, singers, language, year, sound) goes through a small net, g(x). Every played song b has
a vector p(b) from the plays alone, the singular vectors of the table "played together". Then

    chance(b | x) = softmax over all songs b of (g(x) . A p(b) + how well known b is)

is pulled towards what the learners played around the song: these songs near, all others away. So no pair is drawn by chance.

What goes in: texts of the open facts without moods, because the moods were chosen with lists from all months; a language
model (EmbeddingGemma 2) made vectors of them, and it may have read about later hits. Sound: only the three values that
passed in experiments/sound.py. Nothing from Apple.
"""

from __future__ import annotations

import json
import os
from collections import Counter
from dataclasses import asdict, dataclass
from pathlib import Path

import numpy as np
from scipy import sparse

from assistant.vectors import EMBEDDERS, Kept
from nextsong import chart, evaluate
from nextsong.films import film_groups
from nextsong.lines import json_lines
from nextsong.rank import PLAYED, Shop, from_clues, may_follow, picks
from nextsong.ruler import Room
from nextsong.score import Plays, listeners_per_song

from . import data
from .seq_exam import SHARES, Turn, line, mixed, shares_of
from .sound import by_recording, for_songs
from .sound_fetch import SOUND, recordings

FOLDS = 5
SOUNDS = ("onset_rate", "average_loudness", "danceability")  # those that passed
INPUTS = ("text", "facts", "sound")
RULE = "rule of today"


@dataclass(frozen=True)
class Net:
    size: int = 128
    inner: int = 512
    dropout: float = 0.4
    rate: float = 2e-3
    rounds: int = 12
    batch: int = 512
    decay: float = 1e-2
    enough: float = 20.0  # more play evidence than this does not make a song count more
    popular: float = 1.0  # how much "well known" counts at the start; learned further
    seed: int = 1


def texts() -> tuple[list[str], Path]:
    """The texts without moods, and the folder of their vectors (assistant/vectors.py). Both lie outside git."""
    home = Path(os.environ.get("LAB_TEXTS", data.HOME.parent / "song-vectors"))
    return json.loads((home / "texts-without.json").read_text(encoding="utf8")), Path(os.environ.get("LAB_VECTORS", home))


def text_vectors() -> np.ndarray:
    some, folder = texts()
    return Kept(folder, EMBEDDERS["gemma"], False).of(some)


def sounds(songs: int) -> np.ndarray:
    """Three values for each song, 0 on average, and if they are known."""
    rows, low = recordings(), by_recording(json_lines(SOUND / "low.jsonl"), SOUNDS)
    out = np.zeros((songs, len(SOUNDS) + 1), np.float32)
    for k, name in enumerate(SOUNDS):
        found = for_songs(rows, low, name)
        at, value = np.array(list(found)), np.array(list(found.values()))
        out[at, k] = np.clip((value - value.mean()) / value.std(), -3, 3)
        out[at, -1] = 1
    return out


def facts_table(facts: list[dict], language: np.ndarray, known: np.ndarray) -> sparse.csr_array:
    """Singers that at least two of the known songs have, languages, and years in steps of five."""
    count = Counter(n for i in np.flatnonzero(known) for n in facts[i]["singers"])
    names = {n: k for k, n in enumerate(sorted(n for n, c in count.items() if c > 1))}
    at, to = [], []
    base = len(names)
    talk = len(evaluate.lang.CODES)
    for i, f in enumerate(facts):
        some = [names[n] for n in f["singers"] if n in names]
        year = f.get("year", 0)
        some += [base + int(language[i]), base + talk + (min(max(year - 1950, 0) // 5, 15) + 1 if year else 0)]
        at += [i] * len(some)
        to += some
    out = sparse.csr_array((np.ones(len(at), np.float32), (at, to)), shape=(len(facts), base + talk + 17))
    out.data[:] = 1
    return out


def even(table: np.ndarray) -> np.ndarray:
    """The same table, so that its numbers have the size 1 on average."""
    return table / max(float(np.sqrt((table * table).mean())), 1e-9)


def learned(x: list, together: sparse.csr_array, known: np.ndarray, pop: np.ndarray, asked: np.ndarray, how: Net, threads: int = 2) -> np.ndarray:
    """x: tables of inputs, one row per song. known: songs with plays. Gives for each asked song the points of all known ones."""
    import torch
    from torch import nn
    from torch.nn import functional as F

    from .seq_model import play_vectors

    torch.set_num_threads(threads)
    torch.manual_seed(how.seed)
    # Each kind of input is brought to the same size, or four sound values would drown a text of 768 numbers.
    whole = [torch.from_numpy(even(np.asarray(t.toarray() if sparse.issparse(t) else t, np.float32))) for t in x]
    to = torch.from_numpy(play_vectors(together[known][:, known].tocsr(), how.size))
    right = sparse.csr_array(together[known][:, known]).astype(np.float32)
    said = np.asarray(right.sum(axis=1)).ravel()
    teach = np.flatnonzero(said > 0)
    worth = torch.from_numpy(np.minimum(said, how.enough) / how.enough)

    class Tower(nn.Module):
        def __init__(self) -> None:
            super().__init__()
            self.parts = nn.ModuleList(nn.Linear(t.shape[1], how.inner) for t in whole)
            self.end = nn.Sequential(nn.LayerNorm(how.inner), nn.GELU(), nn.Dropout(how.dropout), nn.Linear(how.inner, how.size))
            self.turn = nn.Linear(how.size, how.size, bias=False)
            nn.init.eye_(self.turn.weight)
            self.sharp = nn.Parameter(torch.tensor(2.0))
            self.known = nn.Parameter(how.popular * torch.from_numpy(np.log(pop[known] + 1).astype(np.float32)))

        def forward(self, rows: torch.Tensor) -> torch.Tensor:
            inner = sum(p(F.dropout(t[rows], 0.2, self.training)) for p, t in zip(self.parts, whole, strict=True))
            g = F.normalize(self.end(inner), dim=1)
            return self.sharp.exp() * g @ F.normalize(self.turn(to), dim=1).T + self.known

    net = Tower()
    best = torch.optim.AdamW(net.parameters(), lr=how.rate, weight_decay=how.decay)
    rng, songs = np.random.default_rng(how.seed), torch.from_numpy(known)
    steps, done = how.rounds * -(-len(teach) // how.batch), 0
    for _ in range(how.rounds):
        for some in np.array_split(rng.permutation(teach), -(-len(teach) // how.batch)):
            for g in best.param_groups:
                g["lr"] = how.rate * (1 - done / steps)
            points = net(songs[some])
            points[torch.arange(len(some)), torch.from_numpy(some)] = float("-inf")  # a song never follows itself
            share = torch.from_numpy(right[some].toarray())
            share /= share.sum(1, keepdim=True)
            each = -(share * torch.log_softmax(points, 1).masked_fill(share == 0, 0)).sum(1)
            loss = (each * worth[some]).sum() / worth[some].sum()
            best.zero_grad()
            loss.backward()
            best.step()
            done += 1
    net.eval()
    with torch.no_grad():
        return torch.cat([net(torch.from_numpy(part)) for part in np.array_split(asked, -(-len(asked) // 1000))]).numpy() if len(asked) else np.zeros((0, len(known)))


def as_shares(points: np.ndarray, ok: np.ndarray, most: int = 100) -> dict[int, float]:
    """The best songs of one row of points as chances. ok: which songs may follow."""
    p = np.where(ok, points, -np.inf)
    p = np.exp(p - p.max())
    top = np.argpartition(-p, min(most, len(p) - 1))[:most]
    return shares_of({int(r): float(p[r]) for r in top if p[r] > 0})


def five(shop: Shop, song, points: dict[int, float]) -> list[int]:
    n = len(shop.songs)
    page = Shop([*shop.songs, song], {n: [(r, p, PLAYED) for r, p in points.items()]}, shipped=n, bases=shop.bases)
    out = [p.row for p in picks(page, [n])]
    shop.bases.pop(n, None)  # the place of the new song belongs to the next one
    return out


def turn(plays: Plays, facts: list[dict], split: evaluate.Split, inputs: dict[str, np.ndarray], ways: dict[str, tuple[str, ...]], how: Net, log=print) -> dict[str, Turn]:
    """Both questions for one turn. ways: name -> what goes into the vectors."""
    reach = listeners_per_song(plays.where(split.learners[plays.listener] & (plays.month < split.until)))
    facts = [f | {"listeners": int(n), "apple": i + 1} for i, (f, n) in enumerate(zip(facts, reach, strict=True))]  # any number will do, as in world_gate
    sure = {i: f["sure_language"] for i, f in enumerate(facts) if "sure_language" in f}
    room = Room(plays, facts, split, len(facts), sure)
    lesson, site, g, row = room.lesson, room.site, room.g, room.row
    last, target = np.array([v[-1] for v in g.visits]), g.answer
    group = film_groups(facts)
    alone = np.arange(len(facts)) + len(facts)
    box = np.random.default_rng(31).integers(0, FOLDS, 2 * len(facts))[np.where(group >= 0, group, alone)]
    pop = lesson.recent + 0.2 * lesson.reach
    codes = np.array(evaluate.lang.CODES)[lesson.language]
    clues = chart.load()
    parts: dict[str, list] = {"hidden": [], "real": []}
    jobs = [("hidden", k) for k in range(FOLDS)] + [("real", -1)]
    for kind, k in jobs:
        away = box == k
        known = np.sort(site.at[~away[site.at]])
        page = np.array([i for i in site.at.tolist() if not away[i]])  # the order of the page, best known first
        place = np.full(len(facts), -1)
        place[page] = np.arange(len(page))
        new = (row[last] >= 0) & away[last] if kind == "hidden" else lesson.reach[last] == 0
        at = np.flatnonzero(new & (place[target] >= 0))
        asked = np.unique(last[at])
        shop = Shop([site.rows[row[i]] for i in page.tolist()], {}, clues=clues)
        songs = {i: room.as_chart_song(i) for i in asked.tolist()}
        rule = {i: shares_of({b: p for b, p, _ in from_clues(shop, s)}) for i, s in songs.items()}
        ok = {c: np.array([may_follow(next(s for s in songs.values() if s.language == c), b) for b in shop.songs]) for c in {s.language for s in songs.values()}}
        found = {RULE: {i: [five(shop, songs[i], rule[i])] for i in songs}}
        table = facts_table(facts, lesson.language, np.isin(np.arange(len(facts)), known))
        order = np.searchsorted(known, page)
        for name, use in ways.items():
            points = learned([table if u == "facts" else inputs[u] for u in use], lesson.weight, known, pop, asked, how)[:, order]
            found[name] = {}
            for r, i in enumerate(asked.tolist()):
                mine = as_shares(points[r], ok[str(codes[i])])
                found[name][i] = [five(shop, songs[i], mixed(rule[i], mine, share)) for share in SHARES]
        answer = place[target[at]].tolist()
        hits = {}
        for name, some in found.items():
            hit = np.array([[a in picked for picked in some[i]] for i, a in zip(last[at].tolist(), answer, strict=True)], bool).reshape(len(at), -1).T
            hits[name] = hit[0] if name == RULE else hit
        parts[kind].append(Turn(g.listener[at], codes[last[at]] == "wo", g.same_film[at], hits))
        log(f"  {kind} {k + 1}: {len(asked):,} songs, {len(at):,} moments")
    return {kind: joined(some) for kind, some in parts.items()}


def joined(some: list[Turn]) -> Turn:
    """The five parts of one turn."""
    return Turn(
        *(np.concatenate([getattr(t, f) for t in some]) for f in ("listener", "foreign", "same_film")),
        {name: np.concatenate([t.hits[name] for t in some], axis=-1) for name in some[0].hits},
    )


def main(*words: str) -> None:
    """The practice: settings are tried here, with "rounds=20 size=64", and never on the tuning months."""
    from . import limits
    from .experiments import newborn
    from .seq_data import practice_split
    from .seq_run import keep

    limits.guard()
    heard = data.load("order")
    facts = json_lines(data.folder("order") / "songs.jsonl")
    how = asdict(Net()) | {k: type(asdict(Net())[k])(float(v)) for k, _, v in (w.partition("=") for w in words)}
    split = practice_split(evaluate.tuning_splits(heard.listeners)[0])
    found = newborn.outcome(
        [turn(heard.plays, facts, split, {"text": text_vectors(), "sound": sounds(len(facts))}, newborn.WAYS, Net(**how), lambda x: print(x, flush=True))], list(newborn.WAYS)
    )
    keep("new songs" + "".join(f" {w}" for w in words), {"net": how, **found.numbers})
    print(how)
    for kind, one in found.numbers.items():
        print(kind, {k: v for k, v in one.items() if not isinstance(v, dict)}, one["share of the vectors"])
        for name, parts in one.items():
            if name != "share of the vectors" and isinstance(parts, dict):
                print(line(name, parts))


if __name__ == "__main__":
    import sys

    from . import limits

    limits.small("lab.new_songs")
    main(*sys.argv[1:])
