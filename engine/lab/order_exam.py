"""Do songs that real listeners play one after the other stand closer together in the order of order.py than in today's?

python -m lab.order_exam tune      May to July 2026, as often as you like
python -m lab.order_exam check "lists"     August to December 2026: once, one way, and only if it passed before

Both write docs/lab-order.json.

Two questions, both about people whose plays nobody learned from:

    visit   The songs of a real visit (6 to 30 different ones), as if they were a playlist. The first song stays first.
            Today's order is the one that the site gives a mix: best fit to the first song first.
    mix     The 30 songs that today's engine gives after the first song of a real visit, at most two of one singer or film.
            Of the songs that the visit really had next to each other, those pairs count that are both in the mix.

A pair is as far apart as the number of places between its songs, divided by what chance would give. 100 is chance, less
is closer. The lead is today's (or chance's) distance minus the new one, averaged for each listener, with the range of
trial.spread. All orders are given the songs in today's order, so none of them can see what the listener did.

Nothing here comes from Apple: years, languages, films and singers are the open facts of order_data.py.
"""

from __future__ import annotations

import gc
import itertools
import json
import sys
from dataclasses import dataclass, field

import numpy as np
from scipy import sparse

from nextsong import choose, songs
from nextsong import language as lang
from nextsong.engine import Clues, Engine
from nextsong.evaluate import TUNE, Lesson, Split, check_splits, tuning_splits
from nextsong.score import Plays, Settings
from nextsong.titles import roles
from nextsong.trial import per_listener, spread

from . import order_learn
from .order import Facts, Way, arrange, tables
from .order_data import OUT
from .sound_fetch import HOME

RESULT = HOME / "lab-sound" / "docs" / "lab-order.json"
LEAST, MOST, EACH = 6, 30, 40
LEARN = 8  # months of visits before May that teach the prices. The lists for that lesson end where these months begin
VISITS = 12  # visits of one listener that teach
LISTED = 100  # songs in a list of next songs, as on the site
PLAIN = ("years", "language", "film", "singer")
LISTS = (*PLAIN, "lists")
LISTS = (*PLAIN, "lists")
WAYS = {
    "facts": Way(PLAIN, 0, 0.3),
    "facts, smooth": Way(PLAIN, 0.5, 0.5),
    "lists": Way(LISTS, 0, 0.3),
    "lists, smooth": Way(LISTS, 0.5, 0.5),
    # Only to understand the result. They cannot pass: the first one hardly changes today's order, it moves only songs whose
    # singer would come twice in a row. The others break the owner's rule about that.
    "today, singers apart": Way(PLAIN, 0, 100),
    "facts, singers free": Way(PLAIN, 0, 0.3, ban=0),
    "lists, singers free": Way(LISTS, 0, 0.3, ban=0),
}
NOT_FOR_USE = ("today, singers apart", "facts, singers free", "lists, singers free")


def facts_of(facts: list[dict], language: np.ndarray, film: np.ndarray, sound: dict[int, tuple[float, int]] | None = None) -> Facts:
    crew, names = roles(), {}
    at, who = [], []
    for i, f in enumerate(facts):
        voices = [n for n in f["singers"] if n not in crew] or f["singers"][:1]
        for n in voices:
            at.append(i)
            who.append(names.setdefault(n, len(names)))
    singers = sparse.csr_array((np.ones(len(at), np.int32), (at, who)), shape=(len(facts), len(names)))
    talk = np.where(language == lang.CODES.index(""), -1, language)
    tempo, key = np.zeros(len(facts)), np.full(len(facts), -1)
    for i, (beats, k) in (sound or {}).items():
        tempo[i], key[i] = beats, k
    return Facts(talk, np.array([f.get("year", 0) for f in facts]), singers, film, tempo, key)


def next_songs(engine: Engine, asked: list[int], most: int) -> dict[int, tuple[np.ndarray, np.ndarray]]:
    """song -> (its next songs, best first, their points), by today's engine."""
    out = {}
    for i in range(0, len(asked), 1000):
        some = asked[i : i + 1000]
        found = engine.visit([[a] for a in some], Settings(), Clues())
        for r, a in enumerate(some):
            s = slice(found.indptr[r], found.indptr[r + 1])
            to, points = found.indices[s], found.data[s]
            keep = to != a
            to, points = to[keep], points[keep]
            top = np.lexsort((to, -points))[:most]
            out[a] = to[top], points[top]
    return out


def places(engine: Engine, asked: list[int]) -> sparse.csr_array:
    lists = next_songs(engine, asked, LISTED)
    row = np.concatenate([np.full(len(to), a) for a, (to, _) in lists.items()])
    col = np.concatenate([to for to, _ in lists.values()])
    data = np.concatenate([np.arange(1, len(to) + 1) for to, _ in lists.values()])
    return sparse.csr_array((data, (row, col)), shape=(engine.songs, engine.songs))


def capped(found: np.ndarray, first: int, facts: Facts, main: np.ndarray, count: int = MOST) -> list[int]:
    """The first `count` songs, at most two of one main singer or film, then four, as in "Mix songs" (blend.ts)."""
    out, singers, films = [first], {int(main[first]): 1}, {int(facts.film[first]): 1}
    for each in (2, 4, count):
        for s in found.tolist():
            if len(out) >= count:
                return out
            m, f = int(main[s]), int(facts.film[s])
            if s not in out and singers.get(m, 0) < each and (f < 0 or films.get(f, 0) < each):
                out.append(s)
                singers[m] = singers.get(m, 0) + 1
                films[f] = films.get(f, 0) + 1
    return out


def apart(order: list[int], pairs: list[tuple[int, int]], n: int) -> tuple[float, float]:
    """(how far the pairs are apart, 100 = as by chance with the first song fixed; share that stands side by side)."""
    at = {s: i for i, s in enumerate(order)}
    far = [abs(at[a] - at[b]) for a, b in pairs]
    chance = [n / 2 if order[0] in p else n / 3 for p in pairs]
    return 100 * sum(far) / sum(chance), 100 * float(np.mean([d == 1 for d in far]))


@dataclass
class Sheet:
    listener: list[int] = field(default_factory=list)
    rows: dict[str, dict[str, list[float]]] = field(default_factory=dict)  # way -> measure -> one value for each visit

    def add(self, way: str, **values: float) -> None:
        for k, v in values.items():
            self.rows.setdefault(way, {}).setdefault(k, []).append(v)


def look(order: list[int], f: Facts) -> dict[str, float]:
    """What a visitor would see: how often a singer comes twice in a row, jumps in language and years."""
    a, b = np.array(order[:-1]), np.array(order[1:])
    year = (f.year[a] > 0) & (f.year[b] > 0)
    out = {"singer twice": 100 * float(f.same_singer(a, b).mean()), "language changes": 100 * float(np.mean(f.language[a] != f.language[b]))}
    return out | ({"years": float(np.abs(f.year[a] - f.year[b])[year].mean())} if year.any() else {"years": np.nan})


def turn(plays: Plays, facts: list[dict], split: Split, sound: dict | None, ways: dict[str, Way], log=print) -> tuple[dict[str, Sheet], dict]:
    sure = {i: f["sure_language"] for i, f in enumerate(facts) if "sure_language" in f}
    # 1. The prices: lists from before, choices of the last months before May. Always the same months, also for the check.
    before = Split(split.learners, split.strangers, TUNE - LEARN, TUNE)
    lesson = Lesson(plays, facts, choose.known(), before, Settings(), sure)
    f = facts_of(facts, lesson.language, lesson.engine().film, sound)
    taught = order_learn.visits(plays.where(split.learners[plays.listener]), TUNE - LEARN, TUNE, LEAST, MOST, VISITS)
    f.place = places(lesson.engine(), sorted({s for _, v in taught for s in v}))
    learned = {use: order_learn.learn(f, taught, use) for use in {w.use for w in ways.values()}}
    del lesson, f
    gc.collect()
    # 2. Today's engine, as it stands when the months to guess begin
    lesson = Lesson(plays, facts, choose.known(), split, Settings(), sure)
    engine = lesson.engine()
    f = facts_of(facts, lesson.language, engine.film, sound)
    del lesson
    gc.collect()
    asked = order_learn.visits(plays.where(split.strangers[plays.listener]), split.until, split.end, LEAST, 1000, EACH)
    after = next_songs(engine, sorted({v[0] for _, v in asked}), 1000)
    known = engine.pop
    main = np.array([engine.names[x["singers"][0]] if x["singers"] else -1 - i for i, x in enumerate(facts)])
    rng = np.random.default_rng(3)
    lists: list[tuple[str, int, list[int], list[tuple[int, int]]]] = []
    for who, v in asked:
        some = v[:MOST]
        to, points = after[v[0]]
        fit = dict(zip(to.tolist(), points.tolist(), strict=True))
        today = [some[0], *sorted(some[1:], key=lambda s: (-fit.get(s, 0.0), -known[s], s))]
        lists.append(("visit", who, today, list(itertools.pairwise(some))))
        mix = capped(to, v[0], f, main)
        there = set(mix)
        pairs = [p for p in itertools.pairwise(v) if p[0] in there and p[1] in there]
        if pairs and len(mix) == MOST:
            lists.append(("mix", who, mix, pairs))
    f.place = places(engine, sorted({s for _, _, some, _ in lists for s in some}))
    del engine
    gc.collect()
    sheets = {"visit": Sheet(), "mix": Sheet()}
    all_today = [some for _, _, some, _ in lists]
    found = {name: arrange(tables(f, all_today, learned[w.use], w.smooth, w.front, w.ban)) for name, w in ways.items()}
    for i, (kind, who, today, pairs) in enumerate(lists):
        sheet, n = sheets[kind], len(today)
        sheet.listener.append(who)
        orders = {"today": today, "one by chance": [today[0], *rng.permutation(today[1:]).tolist()]}
        orders |= {name: [today[k] for k in found[name][i]] for name in ways}
        for name, order in orders.items():
            far, side = apart(order, pairs, n)
            second = order.index(pairs[0][1]) / (n / 2) * 100 if kind == "visit" else np.nan
            sheet.add(name, far=far, side=side, second=second, **look(order, f))
    log(f"  {len(lists):,} lists, prices {learned}")
    return sheets, {" ".join(use): p for use, p in learned.items()}


def together(turns: list[dict[str, Sheet]]) -> dict[str, Sheet]:
    out = {}
    for kind in turns[0]:
        some = [t[kind] for t in turns]
        out[kind] = Sheet([w for s in some for w in s.listener], {way: {m: [x for s in some for x in s.rows[way][m]] for m in some[0].rows[way]} for way in some[0].rows})
    return out


@dataclass
class Who:
    listener: np.ndarray


def lead(sheet: Sheet, way: str, against: str | None, measure: str = "far") -> tuple[float, float, float]:
    """How much closer `way` is than `against`, for chance than 100. Listeners with three lists or more, each counts once."""
    mine = np.array(sheet.rows[way][measure])
    theirs = np.full(len(mine), 100.0) if against is None else np.array(sheet.rows[against][measure])
    return spread(per_listener(theirs - mine, Who(np.array(sheet.listener)))[1])


def summary(sheets: dict[str, Sheet], ways: list[str]) -> dict:
    out: dict = {}
    for kind, sheet in sheets.items():
        who = Who(np.array(sheet.listener))
        one: dict = {"lists": len(sheet.listener), "listeners": len(per_listener(np.zeros(len(sheet.listener)), who)[0]), "ways": {}}
        for way in ("today", "one by chance", *ways):
            rows = {}
            for m, v in sheet.rows[way].items():
                value = np.array(v, float)
                if not np.isnan(value).all():
                    rows[m] = round(float(per_listener(value, who, ~np.isnan(value))[1].mean()), 2)
            rows["closer than chance"] = [round(x, 2) for x in lead(sheet, way, None)]
            if way in ways:
                rows["closer than today"] = [round(x, 2) for x in lead(sheet, way, "today")]
            one["ways"][way] = rows
        out[kind] = one
    return out


def passes(result: dict, way: str) -> bool:
    """The gate, written before the first look at any month: in both questions the whole range is above 0, against today's order and against chance."""
    return all(result[k]["ways"][way][x][1] > 0 for k in ("visit", "mix") for x in ("closer than today", "closer than chance"))


def show(result: dict, log=print) -> None:
    for kind, one in result.items():
        log(f"{kind}: {one['lists']:,} lists of {one['listeners']:,} listeners")
        for way, rows in one["ways"].items():
            log(f"  {way:18s} " + "  ".join(f"{k} {v}" for k, v in rows.items()))


def measure(months: str, ways: dict[str, Way], sound: dict | None = None, folds: int = 5, log=print) -> dict:
    plays, facts = songs.read(OUT)
    people = int(plays.listener.max()) + 1
    splits = check_splits(people) if months == "check" else tuning_splits(people)
    done = [turn(plays, facts, s, sound, ways, log) for s in splits[:folds]]
    result = summary(together([d[0] for d in done]), list(ways))
    show(result, log)
    return result | {"prices": [d[1] for d in done]}


def main(months: str, *names: str) -> None:
    ways = {n: WAYS[n] for n in names} if names else WAYS
    if months == "check":
        old = json.loads(RESULT.read_text()) if RESULT.exists() else {}
        if "check" in old:
            raise SystemExit("The check months were already looked at.")
        if len(names) != 1 or names[0] in NOT_FOR_USE or not passes(old["tune"], names[0]):
            raise SystemExit("Only one way may be checked, and only one that passed on May to July.")
    result = measure(months, ways)
    for way in ways:
        if way not in NOT_FOR_USE:
            print(f"{way}: {'passes' if passes(result, way) else 'does not pass'}")
    old = json.loads(RESULT.read_text()) if RESULT.exists() else {}
    RESULT.write_text(json.dumps(old | {months: result}, indent=1) + "\n")


if __name__ == "__main__":
    main(*sys.argv[1:])
