"""python -m evals <command>, in engine/. Nothing here calls a model or the network.

    check                        is the exam itself sound? Counts, and what our facts cannot tell
    draw                         gives a half to new wishes
    wishes  [--half]             the wishes for a system: number and text, nothing else
    score   FILE [FILE] [--half] marks one system, or two and what lies between them
    rivals  [--out FOLDER]       answer files of the three simple rivals, tuning half
    report                       writes docs/ask-exam.json: the exam in numbers, the rivals on the tuning half
    requests FILE [--half]       what a judge model has to be asked about a system's songs
    suits   FILE [--half]        the judge's marks for one system: lines of {n, id, mark}
    sheet                        draws the 50 cases for the judge, once
    agree   FILE [FILE]          a judge's marks {case, mark} against sheet-ai.jsonl, or another file
    pairs                        draws the page "Which answer is better?" and its key, once (taps/README.md)
    taps    FILE                 the page's file: how steady the person is, and if the taps agree with our code and the judge

--half check is for the end of a step. It needs --why, is written into looks.tsv, and shows no single wish.
"""

from __future__ import annotations

import argparse
import json
import sys
from collections import Counter
from pathlib import Path

from . import golden, judge, rivals, score, taps
from .facts import REPO, Facts, load

REPORT = REPO / "docs/ask-exam.json"


def table(wishes: list[dict]) -> dict[str, dict[str, int]]:
    many = Counter((w["kind"], w["lang"]) for w in wishes)
    return {kind: {lang: many[(kind, lang)] for lang in golden.LANGS} for kind in golden.KINDS}


def thin(wishes: list[dict], facts: Facts) -> list[dict]:
    """Wishes where for more songs than surely fit our facts cannot tell. Without texts: half of them are in the check half."""
    out = []
    for w in wishes:
        if w["want"] and "answer" in w["do"]:
            sure, maybe = facts.right(w["want"])
            if len(maybe) > len(sure):
                asked = sorted((w["want"].keys() | w["want"].get("not", {}).keys()) - {"not", "start"})
                out.append({"n": w["n"], "asks": asked, "fit": len(sure), "cannot_tell": len(maybe)})
    return out


def open_years(facts: Facts, file: Path) -> dict | None:
    """The year on the page against the years that we have from open data alone."""
    if not file.exists():
        return None
    known = {x["id"]: x.get("year", 0) for x in golden.read(file)}
    gaps = Counter(abs(s.year - known[s.id]) for s in facts.songs if known.get(s.id) and s.year)
    return {
        "songs": len(facts.songs),
        "with_year_on_page": sum(bool(s.year) for s in facts.songs),
        "with_open_year": sum(map(bool, known.values())),
        "same": gaps[0],
        "one_apart": gaps[1],
        "more": sum(n for g, n in gaps.items() if g > 1),
    }


def counts(wishes: list[dict], facts: Facts) -> dict:
    named = [w for w in wishes if golden.known(w, facts)]
    return {
        "wishes": len(wishes),
        "by_kind": table(wishes),
        "by_half": {h: len(golden.half(wishes, h)) for h in golden.HALVES},
        "songs_checked_by_facts": sum(bool(w["want"]) and "answer" in w["do"] for w in wishes),
        "right_songs_known": len(named),
        "need_a_judge": sum(bool(w.get("judge")) for w in wishes),
        "only_a_judge_can_check_the_songs": sum(not w["want"] and "answer" in w["do"] for w in wishes),
        "behaviour": dict(Counter(" or ".join(w["do"]) for w in wishes)),
    }


def report(facts: Facts, wishes: list[dict]) -> dict:
    """The exam in numbers. Time is left out: it differs from run to run, and says nothing about systems that ask nobody."""
    tuning = golden.half(wishes, "tuning")
    sheets = {name: score.judge(name, a, tuning, facts) for name, a in rivals.answers(facts, tuning).items()}
    numbers = {name: score.summary(s) for name, s in sheets.items()}
    gaps = [score.compare(sheets["both"], sheets[x]) for x in ("words", "best known")]
    for one in (*numbers.values(), *gaps):
        for part in one["parts"].values():
            part.pop("ms", None)
    return {"data": facts.version, "exam": counts(wishes, facts), "facts_cannot_tell": thin(wishes, facts), "rivals_on_tuning_half": numbers, "between_rivals": gaps}


def mine(wishes: list[dict], args, command: str, system: str) -> list[dict]:
    if args.half == "check":
        print(f"Look number {golden.look(command, system, args.why)} at the check half.", file=sys.stderr)
    return golden.half(wishes, args.half)


def main() -> None:
    p = argparse.ArgumentParser(prog="python -m evals", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("command", choices=("check", "draw", "wishes", "score", "rivals", "report", "requests", "suits", "sheet", "agree", "pairs", "taps"))
    p.add_argument("files", nargs="*", type=Path)
    p.add_argument("--half", choices=golden.HALVES, default="tuning")
    p.add_argument("--why", default="")
    p.add_argument("--out", type=Path)
    p.add_argument("--asked", action="store_true", help="score: only the wishes that the first file has, tuning half only")
    p.add_argument("--each", action="store_true", help="also show each wish that went wrong, tuning half only")
    args = p.parse_args()
    need = {"score": (1, 2), "requests": (1, 1), "suits": (1, 1), "agree": (1, 2), "taps": (1, 1)}.get(args.command, (0, 0))
    if not need[0] <= len(args.files) <= need[1]:
        p.error(f"{args.command} takes {need[0]} to {need[1]} files")
    if args.asked and (args.command != "score" or args.half != "tuning"):
        p.error("--asked is for score, and only on the tuning half")
    if args.command == "taps":
        key = taps.read_key()
        try:
            numbers = taps.count(taps.read(args.files[0], key), key, taps.judge_marks())
        except ValueError as e:
            sys.exit(f"{args.files[0].name}: {e}.")
        taps.show(numbers)
        if args.out:
            args.out.write_text(json.dumps(numbers, indent=1) + "\n", encoding="utf-8")
        return
    wishes = golden.read()
    if args.command == "wishes":
        for w in mine(wishes, args, "wishes", "-"):
            print(json.dumps({"n": w["n"], "text": w["text"]}, ensure_ascii=False))
        return
    if args.command == "agree":
        first = {x["case"]: x["mark"] for x in judge.lines(args.files[0])}
        second = {x["case"]: x["mark"] for x in judge.lines(args.files[1] if len(args.files) > 1 else judge.SHEET_AI)}
        print(json.dumps(judge.agree(first, second), indent=1))
        return
    facts = load()
    if args.command == "draw":
        golden.draw(wishes)
        golden.write(wishes)
    if args.command in ("draw", "check"):
        wrong = golden.problems(wishes, facts)
        print(json.dumps(counts(wishes, facts), indent=1))
        for x in thin(wishes, facts):
            print(f"wish {x['n']}: {x['fit']} songs fit, for {x['cannot_tell']} our facts cannot tell ({', '.join(x['asks'])})")
        print("\n".join(wrong) or "The exam is sound.")
        sys.exit(bool(wrong))
    elif args.command == "score":
        read = [score.read(f, facts.version) for f in args.files]
        chosen = mine(wishes, args, "score", " / ".join(name for name, _ in read))
        if args.asked:
            first = read[0][1].keys()
            chosen = [w for w in chosen if w["n"] in first]
            read = [read[0], *((name, {n: a for n, a in answers.items() if n in first}) for name, answers in read[1:])]
        sheets = [score.judge(name, answers, chosen, facts) for name, answers in read]
        both = score.compare(*sheets) if len(sheets) == 2 else None
        numbers = {"data": facts.version, "half": args.half, "systems": [score.summary(s) for s in sheets], "between": both}
        for one in numbers["systems"]:
            score.show(one)
        if both:
            score.show_gap(both)
        if args.each and args.half == "tuning":
            for s in sheets:
                for w, m in zip(s.wishes, s.marks, strict=True):
                    if not m["right"]:
                        print(f"{s.system}: wish {w['n']} ({w['kind']}, {w['lang']}): {w['text']}  { ({k: v for k, v in m.items() if v is not None}) }")
        if args.out:
            args.out.write_text(json.dumps(numbers, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    elif args.command == "rivals":
        folder = args.out or Path(".")
        folder.mkdir(parents=True, exist_ok=True)
        for name, answers in rivals.answers(facts, golden.half(wishes, "tuning")).items():
            judge.save([{"system": name, "data": facts.version}, *answers.values()], folder / f"{name.replace(' ', '-')}.jsonl")
    elif args.command == "report":
        body = report(facts, wishes)
        for one in body["rivals_on_tuning_half"].values():
            score.show({**one, "parts": {k: {**v, "ms": None} for k, v in one["parts"].items()}})
        old = json.loads(REPORT.read_text(encoding="utf-8")) if REPORT.exists() else {}
        body["years"] = open_years(facts, REPO.parent / "song-labels" / f"facts-{facts.version}.jsonl") or old.get("years")
        REPORT.write_text(json.dumps(body, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    elif args.command == "requests":
        name, answers = score.read(args.files[0], facts.version)
        for x in judge.requests(answers, mine(wishes, args, "requests", name), facts):
            print(json.dumps(x, ensure_ascii=False))
    elif args.command == "suits":
        print(json.dumps(judge.suits(judge.lines(args.files[0]), mine(wishes, args, "suits", args.files[0].stem)), indent=1))
    elif args.command == "sheet":
        if judge.SHEET.exists():
            sys.exit("The sheet is there. Marks belong to it, so it is not drawn again.")
        cases, key = judge.draw(facts, wishes)
        judge.save(cases, judge.SHEET)
        judge.save(key, judge.KEY)
    elif args.command == "pairs":
        if taps.KEY.exists():
            sys.exit("The pairs are there. Taps belong to them, so they are not drawn again.")
        page, key = taps.make(facts, wishes, taps.kept(facts.version))
        judge.save(key, taps.KEY)
        taps.PAGE.write_text(taps.html(page), encoding="utf-8")


if __name__ == "__main__":
    main()
