"""The two sections of docs/RESULTS.md about the assistant's data, from docs/ask-results.json and nothing else."""

from __future__ import annotations

from .cases import FACTS, MOODS, TITLES
from .moods import LEAST

MODELS = {"qwen": "Qwen3 Embedding 0.6B", "gemma": "EmbeddingGemma 2"}


def _times(v: dict) -> str:
    return f"{v['times']:.1f} ({v['low']:.1f} to {v['high']:.1f})"


def _word(v: dict) -> str:
    return "stays" if v["passed"] else f"too few songs, {LEAST} are needed" if v["songs"] < LEAST else "goes"


def moods(m: dict) -> str:
    a, b = m["models"]
    passed, invented = m["random_moods_passed"]
    out = [
        "## Moods named by two language models",
        "",
        f"Written by `python -m assistant moods` from `ask-results.json`. {a} and {b} read the open facts of {m['songs']:,} songs. "
        f'They answered for {m["answered"][0]:,} and {m["answered"][1]:,}, and said "not sure" {m["unsure"][0]:,} and {m["unsure"][1]:,} times. '
        f"Both knew {m['both_know']:,} songs. A mood counts only if both named it. Cost of all calls, trial included: {m['dollars']:.2f} dollars.",
        "",
        "**The test without a human (gate 2 of `ML-PLAN.md`, step 5).** Around a sad song, are more of the songs that people play sad than around a look-alike? "
        "A look-alike has the same language and decade, is about as well known, and both models knew it. Songs of the same film or with a shared singer do not count. "
        f"A mood stays if it has {LEAST} songs or more and the whole 95% range is above 1. As a check of the test, invented moods were tried: {passed} of {invented} passed.",
        "",
        "| Mood | Songs in the test | Times more often than look-alikes | | Agreement of the models |",
        "|---|---|---|---|---|",
    ]
    for t, r in sorted(m["tags"].items(), key=lambda x: (not x[1]["sure"]["passed"], -x[1]["sure"]["songs"])):
        both, one, two = r["agree"]
        shown = _times(r["sure"]) if r["sure"]["songs"] >= LEAST else "-"
        out.append(f"| {t} | {r['sure']['songs']:,} | {shown} | {_word(r['sure'])} | {2 * both / max(2 * both + one + two, 1):.0%} |")
    weak = ", ".join(f"{t} {_times(m['tags'][t]['one'])}" for t in m["kept"] if m["tags"][t]["one"]["passed"]) or "none passes"
    out += [
        "",
        f"**{len(m['kept'])} of {len(m['tags'])} moods stay, on {m['with_kept_mood']:,} songs.** The other songs have none, and the assistant must be able to say so. "
        f"Where only one of the two models named a kept mood, the effect is mostly smaller: {weak}. These are left out.",
        "",
        "| Kept moods by language | Passed | Not passed there |",
        "|---|---|---|",
    ]
    for name, some in m["languages"].items():
        good, bad = [t for t in some if some[t]["passed"]], [f"{t} {_times(v)}" for t, v in some.items() if not v["passed"]]
        out.append(f"| {name} | {', '.join(good) or '-'} | {', '.join(bad) or '-'} |")
    out += [
        "",
        "**What this does not show:** that a mood is right for one certain song. It shows that songs with the same mood belong together for listeners. "
        "With so many moods tested at once, one could pass by luck. Nobody has checked them by ear yet: a list of 60 well-known songs waits for the owner.",
        "",
    ]
    return "\n".join(out)


def _mean(x: list[float]) -> str:
    return f"{x[0]:.1%} ({x[1]:.1%} to {x[2]:.1%})"


def _lead(x: list[float]) -> str:
    return f"{x[0] * 100:+.1f} ({x[1] * 100:+.1f} to {x[2] * 100:+.1f})"


def search(s: dict) -> str:
    table, c = s["table"], s["chosen"]
    size = {k: v["wishes"] for k, v in next(iter(table.values())).items()}
    out = [
        "## Which search finds more songs for a wish",
        "",
        f"Written by `python -m assistant compare`. The wishes were made from data by fixed templates in English, Hinglish and Hindi letters ({TITLES}, {FACTS} and {MOODS} "
        f"of each kind at most to choose settings, as many others for these numbers: {size['title']}, {size['facts']} and {size['mood']}). 95% ranges in brackets.",
        "",
        "| Search | One song in mind: among five | Singer, film, language, decade: right among ten | Mood: among the songs played around the ten |",
        "|---|---|---|---|",
    ]
    out += [f"| {name} | {_mean(r['title']['mean'])} | {_mean(r['facts']['mean'])} | {_mean(r['mood']['mean'])} |" for name, r in table.items()]
    base = "Words, meaning and filters"
    out += ["", f'Difference to "{base}", in points:', "", "| Search | One song | Facts | Mood |", "|---|---|---|---|"]
    out += [f"| {name} | {_lead(r['title']['lead'])} | {_lead(r['facts']['lead'])} | {_lead(r['mood']['lead'])} |" for name, r in table.items() if name != base]
    out += ["", "By way of writing (one song / facts / mood):", "", "| Search | English | Hinglish | Hindi letters |", "|---|---|---|---|"]
    for name, r in table.items():
        out.append(f"| {name} | " + " | ".join(" / ".join(f"{r[k]['ways'][w]:.0%}" for k in ("title", "facts", "mood")) for w in ("en", "hinglish", "hi")) + " |")
    how = c["models"][c["model"]]["settings"]
    out += [
        "",
        f"The settings were chosen on the other half: {MODELS[c['model']]} for the meaning, {how}, words {c['weights']}, weight of the reranker {c['reranker']}.",
        "",
        "**How to read this.**",
        "- *One song:* half of the wishes have a slip of the finger. Everything is about finding a name again.",
        "- *Facts:* right is what the website's own facts say, and the filters use the same facts. So they have a head start here by construction. "
        "The column shows how much words and meaning lose without them. (Words and meaning know only open facts: a year for 2,595 songs.)",
        "- *Mood:* nobody judged the songs. Of the songs that people play around the ten found ones, this share carries the mood. "
        "The mood of the found songs themselves does not count, nor do songs of the same film or singers, "
        "and a song in another language or decade counts as zero. "
        "Only the comparison between the rows means something, and the first row is the zero mark.",
        "- **Not shown:** how people really write, if a mood is right, if anybody likes the songs. "
        "The templates and the reading of wishes by rules come from the same hand, which flatters the filters. "
        "The golden set with real wishes must repeat this.",
        "",
        "### Size of the vectors",
        "",
        "| Model | Numbers, bits each | Size | The same ten nearest songs as in full | One song / facts / mood, meaning alone | Joined with words and filters |",
        "|---|---|---|---|---|---|",
    ]
    for name, f in s["forms"].items():
        model, size_, bits = name.split()
        alone, both = (" / ".join(f"{x[k]:.1%}" for k in ("title", "facts", "mood")) for x in (f, f["joined"]))
        out.append(f"| {MODELS[model]} | {size_}, {'1, then 8 for the best 200' if bits == '9' else bits} | {f['bytes'] / 1e6:.2f} MB | {f['same_ten']:.0%} | {alone} | {both} |")
    out += ["", "| File | Size | Compressed |", "|---|---|---|"]
    out += [f"| {name} | {a / 1e6:.2f} MB | {b / 1e6:.2f} MB |" for name, (a, b) in s["files"].items()]
    return "\n".join(out) + "\n"
