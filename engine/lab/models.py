"""docs/MODELS.md: which model is in use, what it was made from, how good it is, and the way back to the one before.

The entries are in models.json. The page is written from them, and its numbers are read from stored result files, so nobody types
a number. Both are in git, and git is the history.

    in use  the site has it
    passed  it passed its gate on the check months and waits for the owner
    before  it was in use
    failed  it was tried and is kept here so that nobody tries it again without knowing
"""

from __future__ import annotations

import hashlib
import json
import time
from pathlib import Path

from . import data, gates, looks
from .runner import value

HOME = data.HOME
FILE, PAGE = Path(__file__).resolve().parent / "models.json", HOME / "docs/MODELS.md"
STATES = ("in use", "passed", "before", "failed")
LARGE = 5_000_000  # larger files stay out of git, and the entry says where they are


def read(file: Path = FILE) -> list[dict]:
    return json.loads(file.read_text(encoding="utf8")) if file.exists() else []


def write(models: list[dict], file: Path = FILE) -> None:
    file.write_text(json.dumps(models, ensure_ascii=False, indent=1) + "\n", encoding="utf8")


def seal(path: Path) -> str:
    """One checksum for a file, or for a folder with everything in it."""
    if path.is_file():
        return data.checksum(path)
    files = {str(f.relative_to(path)): data.checksum(f) for f in sorted(path.rglob("*")) if f.is_file()}
    if not files:
        raise data.Wrong(f"{path} is missing")
    return hashlib.sha256(json.dumps(files, sort_keys=True).encode()).hexdigest()


def _gate(m: dict, months: str, lines: list[dict], folder: Path | None) -> dict | None:
    result = gates.read(m["experiment"], months, folder) if m.get("experiment") else None
    return gates.judge(result, lines) if result else None


def faults(models: list[dict], lines: list[dict], home: Path = HOME, folder: Path | None = None) -> list[str]:
    """An entry must be whole, its file must be the one it names, and nothing is passed or in use without its gate."""
    out = []
    for m in models:
        name = f"{m['name']} {m['version']}"
        out += [f"{name}: {k} is missing" for k in ("state", "what", "data", "licence", "back", "commit", "numbers") if not m.get(k)]
        if m.get("state") not in STATES:
            out.append(f"{name}: {m.get('state')} is no state")
        if m.get("path"):
            path = home / m["path"]
            if not path.exists() or seal(path) != m["sha256"]:
                out.append(f"{name}: {m['path']} is not the file that was written down")
        elif not m.get("where"):
            out.append(f"{name}: neither a path in the repo nor a place outside")
        if m.get("state") in ("in use", "passed") and not m.get("older than the lab"):
            gate = _gate(m, "check", lines, folder)
            if gate is None or not gate["passed"]:
                out.append(f"{name}: {m['state']}, but it has not passed its gate on the check months")
    for name in {m["name"] for m in models}:
        if sum(m["name"] == name and m["state"] == "in use" for m in models) > 1:
            out.append(f"{name}: two versions are in use")
    return out


def add(models: list[dict], name: str, version: str, experiment: str, what: str, file: Path, licence: str, back: str, commit: str, where: str = "") -> dict:
    """A new entry from the stored results of its experiment. Its state comes from the gate, not from the caller."""
    if any((m["name"], m["version"]) == (name, version) for m in models):
        raise ValueError(f"{name} {version} is there already")
    result = gates.read(experiment, "check") or gates.read(experiment, "tune")
    if result is None:
        raise ValueError(f"{experiment} has no stored result")
    inside = file.resolve().is_relative_to(HOME)
    size = file.stat().st_size if file.is_file() else sum(f.stat().st_size for f in file.rglob("*") if f.is_file())
    if not where and (not inside or size > LARGE):
        raise ValueError("a model over 5 MB or outside the repo stays out of git: say with --where where people find it")
    check = result["months"] == "check"
    source = f"engine/lab/results/{gates.file_of(experiment, result['months']).name}"
    entry = {
        "name": name,
        "version": version,
        "state": "passed" if check and gates.judge(result, looks.read())["passed"] else "failed",
        "since": time.strftime("%Y-%m-%d", time.gmtime()),
        "what": what,
        "data": f"{result['data']['name']} {result['data']['version']}",
        "experiment": experiment,
        "commit": commit,
        "licence": licence,
        "back": back,
        "sha256": seal(file),
        **({"where": where} if where else {"path": str(file.resolve().relative_to(HOME))}),
        "numbers": [{"says": f"{g}, {'check' if check else 'tuning'} months", "from": source, "path": f"leads/{g}/lead"} for g in result["gate"]],
    }
    models.append(entry)
    return entry


def use(models: list[dict], name: str, version: str, word: str) -> None:
    """Writes down that a version is in use now. It does not put anything on the site. word: the owner's yes, with its date."""
    new = next((m for m in models if (m["name"], m["version"]) == (name, version)), None)
    if new is None or new["state"] not in ("passed", "before"):
        raise ValueError("only a version that passed its gate, or that was in use before, can be used")
    if not word.strip():
        raise ValueError("the owner decides what goes online: write down their yes")
    for m in models:
        if m["name"] == name and m["state"] == "in use":
            m["state"] = "before"
    new["state"], new["owner"] = "in use", word


def _number(n: dict, home: Path) -> str:
    found = value(json.loads((home / n["from"]).read_text(encoding="utf8")), n["path"])
    if isinstance(found, int):
        return f"{n['says']}: {found:,}"
    return f"{n['says']}: {found:+.2f} points" if n["path"].endswith("lead") else f"{n['says']}: {found:.1f}%"


def page(models: list[dict], lines: list[dict], home: Path = HOME, folder: Path | None = None) -> str:
    out = [
        "# Models",
        "",
        "Written by `python -m lab models` from `engine/lab/models.json`, `docs/results.json` and `engine/lab/results/`. Do not edit it by hand.",
        "",
        "A model is everything learned from data that the site or the app could use. A model that nobody uses may stand here too, when it failed.",
        "",
        "| Model | Version | State | Data | Licence |",
        "|---|---|---|---|---|",
    ]
    order = sorted(models, key=lambda m: (m["name"], STATES.index(m["state"])))
    out += [f"| {m['name']} | `{m['version']}` | **{m['state']}** | {m['data']} | {m['licence']} |" for m in order]
    for m in order:
        said = "older than the lab, see `docs/RESULTS.md`"
        for months, name in (("tune", "tuning"), ("check", "check")):
            if gate := _gate(m, months, lines, folder):
                ideas = f"{gate['ideas']} idea" + "s" * (gate["ideas"] > 1)
                said = f"{'passed' if gate['passed'] else 'not passed'} on the {name} months, with a range for {ideas}"
        out += ["", f"## {m['name']} {m['version']}", "", m["what"], ""]
        out += [f"- **State:** {m['state']}, since {m['since']}" + (f". The owner's word: {m['owner']}" if m.get("owner") else "")]
        out += [f"- **Made by:** commit `{m['commit']}`" + (f", experiment `{m['experiment']}`" if m.get("experiment") else "")]
        out += [f"- **Files:** `{m['path']}`" if m.get("path") else f"- **Files:** outside git, {m['where']}"]
        out += [f"- **Checksum:** `{m['sha256']}`", f"- **Gate:** {said}"]
        out += [f"- **Numbers:** {'; '.join(_number(n, home) for n in m['numbers'])}"]
        out += [f"- **Limits:** {m['limits']}"] if m.get("limits") else []
        out += [f"- **Way back:** {m['back']}"]
    return "\n".join(out) + "\n"
