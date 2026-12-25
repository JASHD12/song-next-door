"""The data behind "Ask for a song", step by step. Run in the engine folder: python -m assistant <step>

  moods     joins what two models said about each song and keeps the moods that pass gate 2 -> ask/<version>/moods.json
  texts     one text for each song -> ask/<version>/texts.json, and the wishes of the comparison
  encode    vectors of texts and wishes, on the processor (* about 45 minutes; "encode gemma" makes one model's)
  choose    settings on one half of the wishes, and what the reranker has to read
  rerank    the reranker's points (* about 20 minutes)
  compare   the table on the other half -> docs/ask-results.json and docs/RESULTS.md, and the small file of vectors

  report    writes the two sections of docs/RESULTS.md again from docs/ask-results.json

* needs the environment of requirements-models.txt, all others the one of requirements.txt. Answers of the models lie in the
folder SONG_LABELS, large files that can be made again in SONG_VECTORS; both are outside the repo.
"""

from __future__ import annotations

import gzip
import hashlib
import json
import os
import sys
from dataclasses import replace
from pathlib import Path

HOME = Path(__file__).resolve().parents[2]
SITE = HOME / "site/public/data"
LABELS = Path(os.environ.get("SONG_LABELS") or HOME.parent / "song-labels").resolve()
WORK = Path(os.environ.get("SONG_VECTORS") or HOME.parent / "song-vectors").resolve()
RESULTS, REPORT = HOME / "docs/ask-results.json", HOME / "docs/RESULTS.md"
VERSION = json.loads((SITE / "version.json").read_text(encoding="utf8"))["version"]
ASK = HOME / "ask" / VERSION
SMALL = 256  # numbers in a vector on the site
FORMS = [(1024, 32), (768, 32), (512, 32), (SMALL, 32), (SMALL, 8), (SMALL, 1), (128, 8)]
GROUPS = {"Hindi and Urdu": ("hi", "ur"), "Punjabi and Haryanvi": ("pa", "hr"), "Tamil, Telugu, Malayalam, Kannada": ("ta", "te", "ml", "kn"), "International": ("wo",)}


def _dump(file: Path, value, **how) -> None:
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_text(json.dumps(value, ensure_ascii=False, **how), encoding="utf8")


def _load(file: Path):
    return json.loads(file.read_text(encoding="utf8"))


def _result(name: str, value) -> None:
    now = _load(RESULTS) if RESULTS.exists() else {}
    if now.get("data") != VERSION:
        now = {"data": VERSION}
    _dump(RESULTS, now | {name: value}, indent=1)


def _facts() -> list[dict]:
    from nextsong.lines import json_lines

    return list(json_lines(LABELS / f"facts-{VERSION}.jsonl"))


def _shop():
    from nextsong import examples

    return examples.load(SITE / VERSION)


def _said(facts: list[dict]) -> list[dict[int, list[str]]]:
    from nextsong import label

    tags, out = label.tags(), []
    for m in label.MODELS:
        if m.short in label.PAIR:
            got = label.Answers(LABELS, m).got
            out.append({f["row"]: got[k] for f in facts if (k := label.about(m, f, tags)) in got})
    return out


def moods() -> None:
    from dataclasses import asdict

    from nextsong import label

    from . import moods as m_

    shop, _, places = _shop()
    facts, tags = _facts(), label.tags()
    a, b = _said(facts)
    both, one = m_.joined(a, b), m_.only_one(a, b)
    names = [t.name for t in tags]
    found = m_.verdicts(shop, both, one, names)
    keep = [t for t in names if found[t][0].passed]
    kept = {r: some for r, all_ in both.items() if (some := [t for t in all_ if t in keep])}
    agree = m_.agreement(a, b)
    rows = {}
    for t in names:
        sure, weak = found[t]
        n = agree.get(t, (0, 0, 0))
        rows[t] = {"agree": n, "sure": asdict(sure) | {"passed": sure.passed}, "one": asdict(weak) | {"passed": weak.passed}}
    parts = {}
    for name, codes in GROUPS.items():
        rows_ = {r for r in both if shop.songs[r].language in codes}
        some = m_.verdicts(shop, {r: both[r] for r in rows_}, {r: one[r] for r in rows_}, keep)
        parts[name] = {t: asdict(v) | {"passed": v.passed} for t, (v, _) in some.items() if v.songs >= m_.LEAST}
    unsure = [sum(x == [label.UNSURE] for x in s.values()) for s in (a, b)]
    chance = m_.chance(shop, both, names)
    purse = label.Purse(LABELS / "spent.jsonl")
    whole = {"songs": len(facts), "answered": [len(a), len(b)], "unsure": unsure, "both_know": len(both), "with_kept_mood": len(kept), "models": list(label.PAIR)}
    _result("moods", whole | {"kept": keep, "random_moods_passed": chance, "dollars": round(purse.spent[1], 4), "tags": rows, "languages": parts})
    body = {"data": VERSION, "tags": keep, "songs": [[keep.index(t) for t in kept.get(r, ())] for r in range(len(facts))]}
    _dump(ASK / "moods.json", body, separators=(",", ":"))
    (LABELS / "moods-60-best-known.md").write_text(m_.sheet(shop, places, kept), encoding="utf8")
    print(f"kept: {', '.join(keep)}\nout: {', '.join(t for t in names if t not in keep)}")
    for t in names:
        s, w = found[t]
        print(f"{t:12s} {s.songs:5d} {s.times:5.1f} ({s.low:.1f} to {s.high:.1f}) | only one: {w.songs:5d} {w.times:5.1f} ({w.low:.1f} to {w.high:.1f}) {rows[t]['agree']}")
    print(whole, chance)


def _docs(with_moods: bool = True):
    from . import texts as t_

    shop, _, places = _shop()
    body = _load(ASK / "moods.json")
    kept = {r: [body["tags"][k] for k in some] for r, some in enumerate(body["songs"]) if some}
    composers = frozenset(places.singers[k] for k in places.music)
    return shop, places, kept, [t_.doc(f, kept.get(f["row"], []) if with_moods else [], composers) for f in _facts()]


def _wishes(shop, places, kept):
    from nextsong import label

    from .cases import cases

    return cases(shop, places, kept, label.tags())


def texts() -> None:
    from nextsong import label

    from . import texts as t_

    shop, places, kept, docs = _docs()
    words = t_.mood_words(label.tags())
    _dump(ASK / "texts.json", {"data": VERSION, "form": t_.VERSION, "texts": [t_.text(d, words) for d in docs]}, separators=(",", ":"))
    _dump(WORK / "texts-without.json", [t_.text(d, words) for d in _docs(False)[3]])
    some = _wishes(shop, places, kept)
    _dump(WORK / "wishes.json", [c.typed for c in some])
    long = sorted(len(t) for t in _load(ASK / "texts.json")["texts"])
    print(f"{len(docs):,} texts, half of them up to {long[len(long) // 2]} letters, the longest {long[-1]}; {len(some)} wishes")
    for c in some[:: len(some) // 24]:
        print(f"  {c.kind:6s} {c.typed}   [{len(c.right) or len(c.seeds)}]")


def _vectors(which: str, kind: str, some: list[str], wishes: bool, make: bool = False):
    """Kept under a name made from the texts and the model, so that nothing old is ever taken for new."""
    import numpy as np

    from .vectors import EMBEDDERS, encode

    e = EMBEDDERS[which]
    name = hashlib.sha256(json.dumps([e.name, e.version, e.wish if wishes else e.song, some], ensure_ascii=False).encode()).hexdigest()[:12]
    file = WORK / f"{which}-{kind}-{name}.npy"
    if not file.exists():
        if not make:
            sys.exit(f"{file.name} is missing: run the step 'encode {which}' first")
        np.save(file, encode(which, some, wishes))
    return np.load(file)


def encode(*which: str) -> None:
    from .vectors import EMBEDDERS

    songs, plain, wishes = _load(ASK / "texts.json")["texts"], _load(WORK / "texts-without.json"), _load(WORK / "wishes.json")
    for w in which or EMBEDDERS:
        _vectors(w, "wishes", wishes, True, True)
        _vectors(w, "songs", songs, False, True)
        if w == "gemma":
            _vectors(w, "songs-without-moods", plain, False, True)


def _close(which: str, forms: list[tuple[int, int]], songs: str = "songs"):
    from .compare import sizes

    some = _load(ASK / "texts.json")["texts"] if songs == "songs" else _load(WORK / "texts-without.json")
    v, q = _vectors(which, songs, some, False), _vectors(which, "wishes", _load(WORK / "wishes.json"), True)
    return sizes(v, q, [f for f in forms if f[0] <= v.shape[1]])


def _bench(with_moods: bool = True):
    from nextsong import label

    from .compare import Bench
    from .wish import Reader

    shop, places, kept, docs = _docs(with_moods)
    return Bench(shop, docs, kept, Reader(label.tags()), _wishes(shop, places, kept))


def choose() -> None:
    from dataclasses import asdict

    from . import compare as c_

    bench = _bench()
    weights = c_.choose_weights(bench)
    out = {"weights": asdict(weights), "models": {}}
    for which in ("qwen", "gemma"):
        close = _close(which, [(SMALL, 32)])[SMALL, 32]
        s = c_.choose_settings(bench, close)
        out["models"][which] = {"settings": asdict(s), "points": c_.total(bench, lambda i, c=close, s=s: bench.all_joined(i, c, s))}
        out["models"][which]["alone"] = c_.total(bench, lambda i, c=close: bench.by_meaning(i, c))
        print(which, out["models"][which])
    out["model"] = which = max(out["models"], key=lambda w: out["models"][w]["points"])
    _dump(WORK / "settings.json", out, indent=1)
    s = c_.Settings(**out["models"][which]["settings"])
    _dump(WORK / "pairs.json", c_.pairs(bench, _close(which, [(SMALL, 32)])[SMALL, 32], s))
    print(weights, which)


def rerank() -> None:
    from .vectors import rerank as points

    songs, wishes, some = _load(ASK / "texts.json")["texts"], _load(WORK / "wishes.json"), _load(WORK / "pairs.json")
    kept = WORK / "points.json"
    known = {(w, t): p for w, t, p in _load(kept)} if kept.exists() else {}
    asked = list(dict.fromkeys((wishes[i], songs[r]) for i, r in some))
    open_ = [p for p in asked if p not in known]
    print(f"{len(open_):,} pairs to read")
    for at in range(0, len(open_), 4000):
        part = open_[at : at + 4000]
        known |= dict(zip(part, map(float, points(part)), strict=True))
        _dump(kept, [[w, t, p] for (w, t), p in known.items()])
        print(f"{min(at + 4000, len(open_)):,}", flush=True)


def compare() -> None:
    import numpy as np

    from . import compare as c_
    from . import vectors as v_
    from .words import Weights

    chosen = _load(WORK / "settings.json")
    bench = _bench()
    bench.weigh(Weights(**chosen["weights"]))
    which, songs, wishes = chosen["model"], _load(ASK / "texts.json")["texts"], _load(WORK / "wishes.json")
    s = c_.Settings(**chosen["models"][which]["settings"])
    close = {w: _close(w, FORMS) for w in ("qwen", "gemma")}
    small = close[which][SMALL, 32]
    read = {(w, t): p for w, t, p in _load(WORK / "points.json")}
    points = {(i, r): read[wishes[i], songs[r]] for i, r in _load(WORK / "pairs.json")}
    last = c_.choose_reranker(bench, small, s, points)
    index = _shop()[1]
    without = _bench(False)
    without.weigh(Weights(**chosen["weights"]))
    bare = _close("gemma", [(SMALL, 32)], "songs-without-moods")[SMALL, 32]
    searches = {
        "Filters without moods, best known first": lambda i: bench.filters(i, moods=False),
        "Filters": bench.filters,
        "Today's search box": lambda i: index.find(bench.cases[i].typed, 10),
        "Words": bench.by_words,
        "Meaning (Qwen3)": lambda i: bench.by_meaning(i, close["qwen"][SMALL, 32]),
        "Meaning (EmbeddingGemma 2)": lambda i: bench.by_meaning(i, close["gemma"][SMALL, 32]),
        "Words and meaning": lambda i: bench.all_joined(i, small, replace(s, filters=0.0, strict=False)),
        "Words, meaning and filters": lambda i: bench.all_joined(i, small, s),
        "The same and a reranker": c_.reranked(bench, small, last, points),
        "Words, texts without moods": without.by_words,
        "Meaning (EmbeddingGemma 2), texts without moods": lambda i: without.by_meaning(i, bare),
    }
    found = c_.table(bench, searches, "Words, meaning and filters")
    forms = {}
    for w, some in close.items():
        whole = some[max(f[0] for f in some), 32]
        for (size, bits), c in some.items():
            forms[f"{w} {size} {bits}"] = {
                "bytes": len(songs) * size * bits // 8,
                "same_ten": c_.same_ten(whole, c),
                **{k: float(bench.marks(lambda i, c=c: bench.by_meaning(i, c), bench.at("check", k)).mean()) for k in c_.KINDS},
                "joined": {k: float(bench.marks(lambda i, c=c: bench.all_joined(i, c, s), bench.at("check", k)).mean()) for k in c_.KINDS},
            }
    v = v_.shortened(_vectors(which, "songs", songs, False), SMALL)
    e = v_.EMBEDDERS[which]
    about = {"data": VERSION, "texts": v_text(), "model": e.name, "version": e.version, "cloudflare": e.cloudflare, "wish": e.wish}
    for old in ASK.glob("vectors*"):
        old.unlink()
    file = ASK / f"vectors-{SMALL}-8.bin"
    v_.write(file, v, 8, about)
    ship = {f.name: [f.stat().st_size, len(gzip.compress(f.read_bytes(), 9))] for f in sorted(ASK.iterdir())}
    one = np.packbits(v > 0, axis=1).tobytes()
    ship["1 bit for each number, not shipped"] = [len(one), len(gzip.compress(one, 9))]
    _result("search", {"chosen": chosen | {"reranker": last.reranker}, "table": found, "forms": forms, "files": ship})
    write_report()


def v_text() -> int:
    from .texts import VERSION as form

    return form


def write_report() -> None:
    from .report import moods as m
    from .report import search as s

    text = REPORT.read_text(encoding="utf8")
    begin, end = "<!-- ask: written by python -m assistant report -->", "<!-- ask: end -->"
    before, _, rest = text.partition(begin)
    after = rest.partition(end)[2]
    now = _load(RESULTS)
    REPORT.write_text(f"{before}{begin}\n{m(now['moods'])}\n{s(now['search']) if 'search' in now else ''}{end}{after}", encoding="utf8")


STEPS = {f.__name__: f for f in (moods, texts, encode, choose, rerank, compare)} | {"report": write_report}

if __name__ == "__main__":
    if len(sys.argv) < 2 or sys.argv[1] not in STEPS:
        sys.exit(__doc__)
    STEPS[sys.argv[1]](*sys.argv[2:])
