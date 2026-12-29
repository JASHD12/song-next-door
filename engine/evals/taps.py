"""One person compares two kept answers for the same wish, 60 times. Do the taps agree with our code and with the judge model?

A test only: nothing is trained or chosen with it. The rule for the pairs stands in taps/README.md, written before they were drawn.

    taps/page.html           the page without its pairs
    taps/better-answer.html  the page as the person gets it: one file, no network. It says nothing about systems or marks
    taps/key.jsonl           what each code on the page stands for. Not for the person who taps

Nothing here calls a model or the network.
"""

from __future__ import annotations

import hashlib
import itertools
import json
import re
from collections import Counter
from collections.abc import Callable
from pathlib import Path

import numpy as np

from . import golden, judge, score
from .facts import HERE, Facts, Song

FOLDER = HERE / "taps"
EMPTY, PAGE, KEY = FOLDER / "page.html", FOLDER / "better-answer.html", FOLDER / "key.jsonl"
ANSWERS, JUDGED = HERE / "contest/answers", HERE / "contest/judged"
SEED = 2027
PREFER = {"en": 11, "hi": 11, "hinglish": 11}  # pairs where our code prefers one answer
SAME = {"en": 6, "hi": 6, "hinglish": 5}  # pairs where it does not
AGAIN = {"en": 4, "hi": 3, "hinglish": 3}  # pairs that come a second time
APART = 3  # so many of the five songs must be others
GAP = 20  # so many places later at least does a pair come again
MARKED = 3  # the judge's average counts from so many marked songs of five
CHOICES = ("a", "b", "both", "neither", "unknown")
SIDES = ("x", "y")  # a pair's two answers in the key. On the page they are A and B, in a drawn order


def other(side: str) -> str:
    return "y" if side == "x" else "x"


# ---- Drawing the pairs


def model(file: str) -> str:
    """"tuning-form1-gemma" is the model gemma with an older prompt."""
    return file.removeprefix("tuning-").removeprefix("form1-")


def misfit(m: score.Marks) -> float | None:
    """The share of songs that surely do not fit."""
    return None if m["fit"] is None else round(1 - m["fit"] - m["doubt"], 6)


def prefers(x: score.Marks, y: score.Marks) -> str:
    """Which answer our code finds better: "x", "y" or "same". Rule 3."""
    if x["right"] != y["right"]:
        return "x" if x["right"] else "y"
    one, two = misfit(x), misfit(y)
    return "same" if one == two else "x" if one < two else "y"


def possible(wish: dict, answers: dict[str, dict[int, dict]], marks: dict[str, dict[int, score.Marks]]) -> dict[bool, list[dict]]:
    """All pairs that the rule allows for a wish: True where our code prefers one, False where not."""
    out: dict[bool, list[dict]] = {True: [], False: []}
    n = wish["n"]
    if "answer" not in wish["do"] or wish["kind"] == "attack":
        return out
    five = {f: [s["id"] for s in a[n]["songs"][: score.FIVE]] for f, a in answers.items() if n in a and a[n]["outcome"] == "answer"}
    for f, g in itertools.combinations(sorted(f for f, ids in five.items() if len(set(ids)) == score.FIVE), 2):
        if model(f) != model(g) and len(set(five[f]) - set(five[g])) >= APART:
            better = prefers(marks[f][n], marks[g][n])
            right = [marks[f][n]["right"], marks[g][n]["right"]]
            sides = {side: {"from": name, "ids": five[name]} for side, name in zip(SIDES, (f, g), strict=True)}
            out[better != "same"].append({"n": n, "lang": wish["lang"], "kind": wish["kind"], "code": better, "right": right, **sides})
    return out


def choose(wishes: list[dict], answers: dict, marks: dict, rng: np.random.Generator) -> list[dict]:
    can = {w["n"]: possible(w, answers, marks) for w in wishes}
    out: list[dict] = []
    for prefer, shares in ((True, PREFER), (False, SAME)):
        for lang, many in shares.items():
            used = {p["n"] for p in out}
            open_ = [w["n"] for w in wishes if w["lang"] == lang and w["n"] not in used and can[w["n"]][prefer]]
            if len(open_) < many:
                raise ValueError(f"{lang}: only {len(open_)} of {many} wishes allow such a pair")
            for i in rng.permutation(len(open_))[:many]:
                some = can[open_[i]][prefer]
                out.append(some[rng.integers(len(some))])
    return [out[i] for i in rng.permutation(len(out))]


def order(pairs: list[dict], rng: np.random.Generator) -> list[tuple[int, str, bool]]:
    """(pair, which answer is A, second time) for each place on the page."""
    first = {i: SIDES[rng.integers(2)] for i in range(len(pairs))}
    # What our code prefers is A as often as B. Else a hand that always takes A would seem to agree with it, or not to.
    clear = [i for i, p in enumerate(pairs) if p["code"] != "same"]
    for k, i in enumerate(rng.permutation(clear)):
        first[int(i)] = other(pairs[i]["code"]) if k % 2 else pairs[i]["code"]
    early = range(len(pairs) - sum(AGAIN.values()) - GAP // 2)  # who comes again must come early
    twice = [int(i) for lang, many in AGAIN.items() for i in rng.permutation([i for i in early if pairs[i]["lang"] == lang])[:many]]
    if len(twice) != sum(AGAIN.values()):
        raise ValueError("too few early pairs of one language")
    late = [(i, first[i], False) for i in range(len(early), len(pairs))]
    late += [(i, other(first[i]), True) for i in twice]
    while True:
        out = [(i, first[i], False) for i in early] + [late[k] for k in rng.permutation(len(late))]
        at = {i: place for place, (i, _, again) in enumerate(out) if not again}
        if all(place - at[i] >= GAP for place, (i, _, again) in enumerate(out) if again):
            return out


def line(s: Song, facts: Facts) -> list[str]:
    """What the page shows of a song, as text."""
    more = [", ".join(s.singers), str(s.year or ""), facts.languages.get(s.language, ""), "explicit" if s.explicit else ""]
    return [s.title, s.film, *more]


def make(facts: Facts, wishes: list[dict], answers: dict[str, dict[int, dict]], seed: int = SEED) -> tuple[dict, list[dict]]:
    """(what the page knows, the lines of the key)."""
    wishes = golden.half(wishes, "tuning")
    marks = {f: {w["n"]: m for w, m in zip(wishes, score.judge(f, a, wishes, facts).marks, strict=True)} for f, a in answers.items()}
    rng = np.random.default_rng(seed)
    pairs = choose(wishes, answers, marks, rng)
    text = {w["n"]: w["text"] for w in wishes}
    shown, taps, codes = [], [], set()
    for i, left, again in order(pairs, rng):
        while (code := "".join(rng.choice(list("bcdfghjkmnpqrstvwxz"), 5))) in codes:
            pass
        codes.add(code)
        p = pairs[i]
        sides = [p[left], p[other(left)]]
        a, b = ({"say": answers[s["from"]][p["n"]].get("sentences", ""), "songs": [line(facts.by_id[k], facts) for k in s["ids"]]} for s in sides)
        shown.append({"code": code, "wish": text[p["n"]], "a": a, "b": b})
        taps.append({"code": code, "pair": i, "a": left, "again": again})
    name = hashlib.sha256(json.dumps(shown, ensure_ascii=False).encode()).hexdigest()[:8]
    return {"set": name, "pairs": shown}, [{"set": name, "data": facts.version, "seed": seed}, *({"pair": i, **p} for i, p in enumerate(pairs)), *taps]


def html(page: dict) -> str:
    body = json.dumps(page, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    return EMPTY.read_text(encoding="utf-8").replace("/*PAIRS*/null", body)


def kept(version: str) -> dict[str, dict[int, dict]]:
    return {f.stem: score.read(f, version)[1] for f in sorted(ANSWERS.glob("tuning-*.jsonl"))}


# ---- Reading the taps


def read_key(file: Path = KEY) -> dict:
    head, *rest = judge.lines(file)
    return {**head, "pairs": [x for x in rest if "n" in x], "taps": {x["code"]: x for x in rest if "code" in x and "n" not in x}}


def read(file: Path, key: dict) -> dict[str, str]:
    """Code -> choice, from the saved file or from the copied text. ValueError says in plain words what is wrong."""
    try:
        text = file.read_text(encoding="utf-8-sig").strip()
    except UnicodeDecodeError:
        raise ValueError("this is not a text file. The right one is called better-answer-….json") from None
    except OSError as e:
        raise ValueError(f"the file can't be read: {e.strerror}") from None
    try:
        body = json.loads(text)
    except ValueError:
        body = None
    if body is None:
        found = re.search(r"\bbetter-answer\s+([0-9a-f]{8})\b(.*)", text, re.S)
        if not found:
            raise ValueError("there are no taps in it. The page's Save or Copy makes the right file")
        said = re.findall(r"([^\s=,;]+)=([^\s=,;]+)", found[2])
        if len({c for c, _ in said}) != len(said):
            raise ValueError("a code is there twice")
        name, taps = found[1], dict(said)
    elif isinstance(body, dict) and body.get("page") == "better-answer" and isinstance(body.get("taps"), dict):
        name, taps = body.get("set"), body["taps"]
    else:
        raise ValueError("this is JSON, but not the file of the page. The page's Save makes the right one")
    if name != key["set"]:
        raise ValueError(f"these taps belong to another set of pairs ({name}), the key here is for {key['set']}")
    strange = sorted(taps.keys() - key["taps"].keys())
    if strange:
        raise ValueError(f"codes that the page does not have: {', '.join(strange[:5])}")
    wrong = sorted({str(v) for v in taps.values() if v not in CHOICES})
    if wrong:
        raise ValueError(f"answers that the page does not have: {', '.join(wrong[:5])}")
    if not taps:
        raise ValueError("nothing has been tapped yet")
    return taps


# ---- Comparing


def wilson(hits: int, many: int) -> tuple[float, float]:
    """The 95% range of a share. Holds for few cases too, and is not a point when all agree."""
    z, p = 1.959964, hits / many
    middle, half = p + z * z / (2 * many), z * (p * (1 - p) / many + z * z / (4 * many * many)) ** 0.5
    return max(0.0, (middle - half) / (1 + z * z / many)), min(1.0, (middle + half) / (1 + z * z / many))


def agree(both: list[tuple[str, str]]) -> dict:
    """How often two say the same. Kappa is None where chance alone would always agree."""
    many = len(both)
    if not many:
        return {"pairs": 0}
    hits = sum(a == b for a, b in both)
    one, two = Counter(a for a, _ in both), Counter(b for _, b in both)
    chance = sum(one[k] * two[k] for k in one) / many**2
    low, high = wilson(hits, many)

    def kappa(share: float) -> float | None:
        return None if chance == 1 else round((share - chance) / (1 - chance), 2)

    return {
        "pairs": many, "same": hits, "share": round(100 * hits / many, 1), "low": round(100 * low, 1), "high": round(100 * high, 1),
        "kappa": kappa(hits / many), "kappa_low": kappa(low), "kappa_high": kappa(high),
    }  # fmt: skip


def meant(choice: str, left: str) -> str:
    """The tap as one of "x", "y", "same", "unknown", whatever side the answers stood on."""
    if choice in ("a", "b"):
        return left if choice == "a" else other(left)
    return "unknown" if choice == "unknown" else "same"


def judge_marks(folder: Path = JUDGED) -> Callable[[str, int, int], int | None]:
    """The judge's kept mark for a song of one system's answer, or None."""
    of: dict[tuple[str, int, int], int | None] = {}
    for f in sorted(folder.glob("tuning-*.jsonl")):
        of |= {(f.stem, x["n"], x["id"]): x["mark"] for x in judge.lines(f)}
    single = {}
    if (folder / "cases.jsonl").exists():
        case = {c["case"]: (c["n"], c["id"]) for c in judge.lines(judge.SHEET)}
        single = {case[x["case"]]: x["mark"] for x in judge.lines(folder / "cases.jsonl")}
    return lambda file, n, song: of[(file, n, song)] if (file, n, song) in of else single.get((n, song))


def judge_prefers(pair: dict, mark: Callable[[str, int, int], int | None]) -> str | None:
    """Like `prefers`, by the judge. None: too few marks."""
    average = []
    for side in SIDES:
        got = [m for k in pair[side]["ids"] if (m := mark(pair[side]["from"], pair["n"], k)) is not None]
        if len(got) < MARKED:
            return None
        average.append(sum(got) / len(got))
    return "same" if average[0] == average[1] else "x" if average[0] > average[1] else "y"


def against(said: dict[int, str], other: dict[int, str | None]) -> dict:
    """The person against the code or the judge: only where both prefer a side, and with "the same" as a third answer."""
    both = [(said[i], o) for i, o in sorted(other.items()) if o is not None and said.get(i, "unknown") != "unknown"]
    return {
        "known": sum(o is not None for o in other.values()),
        "sides": agree([(a, b) for a, b in both if "same" not in (a, b)]),
        "all": agree(both),
        "no_preference": sum(a == "same" != b for a, b in both),
    }


def count(taps: dict[str, str], key: dict, mark: Callable[[str, int, int], int | None]) -> dict:
    pairs, at = key["pairs"], key["taps"]
    first = {at[c]["pair"]: (v, meant(v, at[c]["a"])) for c, v in taps.items() if not at[c]["again"]}
    second = {at[c]["pair"]: (v, meant(v, at[c]["a"])) for c, v in taps.items() if at[c]["again"]}

    def turned(x: tuple[str, str]) -> str:
        """The button, with A and B turned back."""
        return x[1] if x[0] in ("a", "b") else x[0]

    twice = [(turned(first[i]), turned(second[i])) for i in sorted(first.keys() & second.keys())]
    sides = [v for v in taps.values() if v in ("a", "b")]
    said = {i: m for i, (_, m) in first.items()}
    alike = [(p["right"][0], first[p["pair"]][0]) for p in pairs if p["code"] == "same" and p["right"][0] is not None and first.get(p["pair"], ("",))[0] in ("both", "neither")]
    low, high = wilson(sides.count("a"), len(sides)) if sides else (0.0, 1.0)
    return {
        "set": key["set"], "taps": len(taps), "of": len(at), "buttons": {c: sum(v == c for v in taps.values()) for c in CHOICES},
        "steady": agree(twice) | {"changed_sides": sum({a, b} == set(SIDES) for a, b in twice)},
        "left": {"sides": len(sides), "a": sides.count("a"), "low": round(100 * low, 1), "high": round(100 * high, 1)},
        "code": against(said, {p["pair"]: p["code"] for p in pairs}),
        "code_alike": {"pairs": len(alike), "same": sum((r is True) == (v == "both") for r, v in alike)},
        "judge": against(said, {p["pair"]: judge_prefers(p, mark) for p in pairs}),
    }  # fmt: skip


def needed(many: int) -> int | None:
    """So many of `many` must agree before the range leaves out one half."""
    return next((k for k in range(many + 1) if many and wilson(k, many)[0] > 0.5), None)


def show(x: dict, log=print) -> None:
    def tell(name: str, a: dict) -> None:
        if not a["pairs"]:
            log(f"  {name}: nothing to compare")
            return
        kappa = "no kappa, one of the two always says the same" if a["kappa"] is None else f"kappa {a['kappa']:.2f} ({a['kappa_low']:.2f} to {a['kappa_high']:.2f})"
        log(f"  {name}: {a['same']} of {a['pairs']} the same, {a['share']:.0f}% ({a['low']:.0f} to {a['high']:.0f}), {kappa}")

    names = {"a": "A is better", "b": "B is better", "both": "Both good", "neither": "Neither", "unknown": "I don't know"}
    log(f"{x['taps']} of {x['of']} taps. " + ", ".join(f"{names[c]} {n}" for c, n in x["buttons"].items()))
    log("In brackets: the 95% range.")

    log("\nHow steady is the person? Pairs that came twice, sides swapped")
    tell("the same button for the same answer", x["steady"])
    if x["steady"]["pairs"]:
        log(f"  took the other answer the second time: {x['steady']['changed_sides']}")
    left = x["left"]
    if left["sides"]:
        log(f"  A was chosen in {left['a']} of {left['sides']} taps for a side, {100 * left['a'] / left['sides']:.0f}% ({left['low']:.0f} to {left['high']:.0f})")
        if left["low"] > 50 or left["high"] < 50:
            log("  WARNING: one side was chosen clearly more often. Sides were drawn, so this may be a habit of the hand and not of the ear.")

    log("\nThe person and our code")
    tell("both prefer an answer", x["code"]["sides"])
    tell("all pairs, with \"no preference\" as a third answer", x["code"]["all"])
    log(f"  our code prefers one, the person none: {x['code']['no_preference']}")
    alike = x["code_alike"]
    if alike["pairs"]:
        log(f"  our code finds both right or both wrong, and the person said \"Both good\" or \"Neither\": {alike['same']} of {alike['pairs']} fit")

    log("\nThe person and the judge model")
    if x["judge"]["known"]:
        log(f"  the judge has enough kept marks for {x['judge']['known']} pairs")
        tell("both prefer an answer", x["judge"]["sides"])
        tell("all pairs, with \"no preference\" as a third answer", x["judge"]["all"])
    else:
        log("  can't be measured yet: the judge has no kept marks for these answers. It marked the check half, and the pairs come from the tuning half.")
        log("  The taps stay good for it. How to get the marks: evals/taps/README.md")

    log("\nWhat this can show")
    many = x["code"]["sides"]["pairs"]
    least = needed(many)
    if least:
        log(f"  With {many} pairs where both prefer a side, {least} must agree before it is more than tossing a coin.")
    else:
        log(f"  {many} pairs where both prefer a side are too few to tell agreement from tossing a coin.")
    log("  A large disagreement would show, and that is worth knowing: then our marks measure something else than this person's taste.")
    log("What it can't show")
    log("  - Whether other people agree. This is one person.")
    log("  - Small differences: with 50 pairs a share is right to about 14 points up and down, with fewer pairs more. Ten repeats are only a rough look at steadiness.")
    log("  - Which system is better, or how good a language or a kind of wish is: a handful of pairs each.")
    log("  - How often our code is right in general: two thirds of the pairs were chosen because its marks differ.")
    log("  - That the songs suit: names were read, nothing was heard.")
    log("  Don't train or tune with these taps. Then they would not test anything any more.")
