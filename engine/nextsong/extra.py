"""Numbers in docs/RESULTS.md that the final comparison does not need. Nothing here touches the final test group."""

from __future__ import annotations

from pathlib import Path

import numpy as np
from scipy import sparse

from . import choose, evaluate, examples, songs
from . import rivals as simple
from .engine import Clues
from .match import sure_languages
from .score import Settings
from .search import fold
from .trial import best, judge


def others(data: Path, log=print, known: int = 8000) -> None:
    """Published simple methods against the engine, on the tuning people and months. The linear model learns `known` songs."""
    plays, facts = songs.read(data)
    s, sure, parts = Settings(), sure_languages(facts), []
    for turn, split in enumerate(evaluate.tuning_splits(int(plays.listener.max()) + 1), 1):
        lesson = evaluate.Lesson(plays, facts, choose.known(), split, s, sure)
        g = lesson.exam(plays)
        spare = lesson.spare(g)
        out = evaluate.rivals(lesson, g)
        out.append(evaluate.from_matrix("played together, no clues", lesson.near, g, s, spare))
        out.append(evaluate.from_engine("Song Next Door", lesson.engine(), g, s, Clues()))
        near = simple.nearest_visits(lesson.plays, g.visits, s, plays.songs)
        out.append(judge("nearest visits", evaluate.fill(best(near, g.visits, evaluate.PLACES), g.visits, spare), g))
        for ridge in (30.0, 100.0, 300.0):
            matrix = sparse.csr_array(simple.cut(simple.linear(lesson.plays, s, known, ridge), 200))
            matrix.resize((plays.songs, plays.songs))
            out.append(evaluate.from_matrix(f"linear model, ridge {ridge:.0f}", matrix, g, s, spare))
        parts.append((g, out))
        log(f"turn {turn} of 5: {len(g.visits):,} guesses")
    g, out = evaluate.together(parts)
    evaluate.report(out, g, evaluate.strongest(out[:5], g), log)


def spellings(folder: Path, log=print) -> None:
    """How often search finds the song that somebody means by a hand-typed spelling (typed.tsv)."""
    shop, index, _ = examples.load(folder)

    def same(row: int, title: str) -> bool:
        a, b = fold(shop.songs[row].title), fold(title)
        return a.startswith(b) or b.startswith(a)

    first = five = asked = 0
    for text, title in examples.typed():
        if not any(same(r, title) for r in range(len(shop.songs))):
            continue  # the site does not have this song
        found = [same(r, title) for r in index.find(text)]
        asked, first, five = asked + 1, first + bool(found and found[0]), five + any(found)
        if not (found and found[0]):
            log(f"  not first: {text} ({title})")
    log(f"{asked} spellings: right song first {first} times, among the first five {five} times")


def ratings(log=print, trials: int = 300, per_visitor: int = 5) -> None:
    """How many likes and skips are needed to see a real difference? Half of cards 2 to 5 are the engine's, a quarter are popular songs.

    A visitor's mood moves all their answers up or down together, so the range comes from drawing whole visitors again.
    """
    rng = np.random.default_rng(3)

    def chance(p: float, mood: np.ndarray) -> np.ndarray:
        return (1 / (1 + np.exp(-(np.log(p / (1 - p)) + mood))))[:, None]

    def found(visitors: int, engine: float, popular: float) -> bool:
        mood, rated = rng.normal(0, 0.6, visitors), 1 + rng.poisson(per_visitor - 1, visitors)
        card, use = rng.random((visitors, 40)), np.arange(40) < rated[:, None]
        mine, theirs = (card < 0.5) & use, (card >= 0.75) & use
        like = rng.random((visitors, 40)) < np.where(card < 0.5, chance(engine, mood), chance(popular, mood))
        again = rng.integers(0, visitors, (400, visitors))
        a, b = ((like & side).sum(1)[again].sum(1) / np.maximum(1, side.sum(1)[again].sum(1)) for side in (mine, theirs))
        return bool(np.quantile(a - b, 0.025) > 0)

    for wanted in (600, 900, 1800):
        visitors = round(wanted / 0.75 / per_visitor)
        for a, b in ((0.60, 0.45), (0.60, 0.50), (0.50, 0.50)):
            seen = np.mean([found(visitors, a, b) for _ in range(trials)])
            log(f"{wanted} ratings from {visitors} visitors, likes {a:.0%} against {b:.0%}: engine found better in {seen:.0%} of trials")
