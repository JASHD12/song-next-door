"""The lab. Run it in the engine folder: lab/.venv/bin/python -m lab <command>   (or "make" in engine/lab)

  list                      the experiments and where they stand
  run <name>                one experiment on the tuning months; its result goes into results/
  run <name> --check "why"  its one look at August to December, only after it passed on the tuning months. --again repeats a known look
  all                       makes every stored number again and compares; --check repeats the check months too
  gates                     what the gates say about every stored result, from the files alone. Ends with 1 if something must not be
  looks                     every look at the check months, and how many ideas count on the tuning months
  runs                      the last runs that MLflow kept on this disk
  data                      are the files of every data set the right ones? "data --add <name> <source> <licence>" writes a new one down
  models                    writes docs/MODELS.md; "models --check" only compares; "models add ..." and "models use ..." change models.json

Listening data: LAB_DATA names the folder with the data sets. More memory than 3 GB: LAB_MOST_GB. The runs of MLflow: LAB_RUNS.
"""

from __future__ import annotations

import argparse
import sys
import time
from collections import Counter
from pathlib import Path

from . import limits

_START = time.time()


def log(text: str) -> None:
    print(f"[{time.time() - _START:.0f}s] {text}", flush=True)


def _say(result: dict) -> None:
    from . import gates, looks

    for name, x in result["numbers"].items():
        print(f"  {name:44s} " + (", ".join(f"{k} {v}" for k, v in x.items()) if isinstance(x, dict) else f"{x:,}"))
    for k in result["known"]:
        print(f"  document {k['document']:6.2f}, here {k['here']:6.2f}, difference {k['difference']:+.2f}  {'fits' if k['fits'] else 'DOES NOT FIT'}  {k['number']}")
    print("  " + _verdict(gates.judge(result, looks.read())))


def _verdict(gate: dict) -> str:
    leads = "; ".join(f"{k} {a:+.2f} ({b:+.2f} to {c:+.2f})" for k, (a, b, c) in gate["leads"].items())
    return f"gate {'PASSED' if gate['passed'] else 'NOT PASSED'}, ranges for {gate['ideas']} ideas: {leads}" + (f" | {gate['why']}" if gate["why"] else "")


def list_(_: argparse.Namespace) -> int:
    from . import experiments, gates, looks

    for e in experiments.every().values():
        print(f"{e.name}: {e.question}")
        for months in e.months:
            result = gates.read(e.name, months)
            print(f"  {months:5s} " + (_verdict(gates.judge(result, looks.read())) if result else "not run yet"))
    return 0


def run(a: argparse.Namespace) -> int:
    from . import experiments, runner

    limits.guard()
    every = experiments.every()
    if a.name not in every:
        sys.exit(f"no experiment is called {a.name}. There are: {', '.join(every)}")
    result = runner.run(every[a.name], "check" if a.check is not None else "tune", a.check or "", a.again, log=log)
    _say(result)
    return 0 if all(k["fits"] for k in result["known"]) else 1


def all_(a: argparse.Namespace) -> int:
    from . import experiments, gates, runner

    limits.guard()
    every, wrong = experiments.every(), 0
    for old in gates.every():
        name, months = old["experiment"], old["months"]
        if months == "check" and not a.check:
            print(f"{name}, {months}: left out, --check repeats it")
            continue
        new = runner.run(every[name], months, "every number is made again", again=True, save=False, log=log)
        off = runner.differences(old, new)
        exact = not off and old["numbers"] == new["numbers"] and old["leads"] == new["leads"]
        print(f"{name}, {months}: " + ("the same to the last digit" if exact else f"the same within {runner.NEAR} points" if not off else "DIFFERENT"))
        for line in off:
            print(f"  {line}")
        wrong += bool(off)
    return int(wrong > 0)


def gates_(_: argparse.Namespace) -> int:
    from . import data, gates, looks, models

    lines, results = looks.read(), gates.every()
    for r in results:
        print(f"{r['experiment']}, {r['months']}: {_verdict(gates.judge(r, lines))}")
        for k in r["known"]:
            if not k["fits"]:
                print(f"  {k['number']} differs from the document: {k['document']} there, {k['here']} here")
    off = gates.faults(results, lines, {x["version"] for x in data.known().values()}) + models.faults(models.read(), lines)
    off += [f"{r['experiment']}-{r['months']}: a known number does not come out" for r in results if not all(k["fits"] for k in r["known"])]
    for line in off:
        print(f"WRONG  {line}")
    return int(bool(off))


def looks_(_: argparse.Namespace) -> int:
    from . import looks

    lines = looks.read()
    print("The check months, August to December 2026:")
    for x in lines:
        if x["months"] == "check":
            print(f"  {x['when']}  {x['experiment']:24s} counts {x['tried']}  {x['why']}")
    print(f"  ideas that count: {looks.ideas(lines, 'check', '')}")
    print("The tuning months, ideas for each question:")
    for family in Counter(x["family"] for x in lines if x["months"] == "tune"):
        print(f"  {family}: {looks.ideas(lines, 'tune', family)}")
    return 0


def runs(_: argparse.Namespace) -> int:
    from . import track

    print("\n".join(track.runs()) or "no runs on this disk yet")
    return 0


def data_(a: argparse.Namespace) -> int:
    import json

    from . import data

    if a.add:
        name, source, licence = a.add
        if name in data.known():
            sys.exit(f"{name} is written down already. Other files are another data set and need another name")
        entry = data.describe(data.folder(name), {"source": source, "licence": licence})
        data.list_file().write_text(json.dumps(data.known() | {name: entry}, ensure_ascii=False, indent=1) + "\n", encoding="utf8")
    for name in data.known():
        print(f"{name}: version {data.check(name)}, the files are the right ones")
    return 0


def models_(a: argparse.Namespace) -> int:
    from . import looks, models, track

    kept = models.read()
    if a.what == "add":
        entry = models.add(kept, a.name, a.version, a.experiment, a.text, a.file, a.licence, a.back, track.commit(), a.where)
        models.write(kept)
        print(f"{a.name} {a.version}: {entry['state']}")
    elif a.what == "use":
        models.use(kept, a.name, a.version, a.owner)
        models.write(kept)
    lines = looks.read()
    off = models.faults(kept, lines)
    text = models.page(kept, lines)
    if a.check:
        if not models.PAGE.exists() or models.PAGE.read_text(encoding="utf8") != text:
            off.append('docs/MODELS.md is not what models.json says: run "python -m lab models"')
    else:
        models.PAGE.write_text(text, encoding="utf8")
    for line in off:
        print(f"WRONG  {line}")
    return int(bool(off))


def _words() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="python -m lab", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    s = p.add_subparsers(dest="command", required=True, metavar="command")
    for name, does in (("list", list_), ("gates", gates_), ("looks", looks_), ("runs", runs)):
        s.add_parser(name).set_defaults(does=does)
    q = s.add_parser("run")
    q.add_argument("name")
    q.add_argument("--check", metavar="WHY")
    q.add_argument("--again", action="store_true")
    q.set_defaults(does=run)
    q = s.add_parser("all")
    q.add_argument("--check", action="store_true")
    q.set_defaults(does=all_)
    q = s.add_parser("data")
    q.add_argument("--add", nargs=3, metavar=("NAME", "SOURCE", "LICENCE"))
    q.set_defaults(does=data_)
    q = s.add_parser("models")
    q.add_argument("--check", action="store_true")
    q.set_defaults(does=models_, what="")
    t = q.add_subparsers(dest="what", metavar="add | use")
    for what, needs in (("add", ("experiment", "text", "file", "licence", "back")), ("use", ("owner",))):
        r = t.add_parser(what)
        r.add_argument("name")
        r.add_argument("version")
        for n in needs:
            r.add_argument(f"--{n}", required=True, type=Path if n == "file" else str)
        if what == "add":
            r.add_argument("--where", default="")
    return p


def main() -> int:
    from .data import Wrong
    from .looks import Refused

    a = _words().parse_args()
    try:
        return a.does(a)
    except (Wrong, Refused, ValueError) as why:
        print(f"STOP: {why}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    limits.small()
    sys.exit(main())
