"""The section of docs/RESULTS.md about the music graph, from docs/graph-results.json and checked.tsv, and nothing else."""

from __future__ import annotations

from collections import Counter
from pathlib import Path

CHECKED = Path(__file__).parent / "checked.tsv"
VERDICTS = ("right", "wrong", "open")
LEAST = 100  # songs of a language that get a line of their own


def checked() -> list[dict[str, str]]:
    """One line for each answer that was looked up again: question, row, song, verdict, kind of error, what was seen."""
    lines = [x.split("\t") for x in CHECKED.read_text(encoding="utf8").splitlines() if x and not x.startswith("#")]
    out = [dict(zip(("question", "row", "song", "verdict", "kind", "seen"), x, strict=True)) for x in lines]
    if bad := [x for x in out if x["verdict"] not in VERDICTS or (x["verdict"] == "wrong") != bool(x["kind"])]:
        raise ValueError(f"checked.tsv: {bad[0]}")
    return out


def _share(n: int, of: int) -> str:
    return f"{n / of:.0%}" if of else "-"


def _coverage(some: dict[str, dict[str, int]]) -> list[str]:
    out = ["| Language | Songs | Composer today | Composer now | Film | Year | A singer with an item | All voices known | Lyricist |", "|---|---|---|---|---|---|---|---|---|"]
    small: Counter = Counter()
    for name, c in some.items():
        if c["songs"] < LEAST and name != "All":
            small.update(c)
    rows = [(n, c) for n, c in some.items() if n == "All" or c["songs"] >= LEAST] + ([("Others", small)] if small else [])
    for name, c in rows:
        parts = (c[k] for k in ("composer today", "composer", "film", "year", "singer with an item", "voice known", "lyricist"))
        out.append(f"| {name} | {c['songs']:,} | " + " | ".join(_share(n, c["songs"]) for n in parts) + " |")
    return out


def _ways(g: dict) -> list[str]:
    out = ["| Link | Where from | Songs |", "|---|---|---|"]
    for what, some in g["ways"].items():
        out += [f"| {what} | {way.replace(' | ', ': ')} | {n:,} |" for way, n in some.items()]
    return out


def section(r: dict) -> str:
    g, t, seen = r["graph"], r["test"], checked()
    whole = g["languages"]["All"]
    none = whole["songs"] - whole["composer today"]
    links, numbers = g["sizes"]["graph.json"], g["sizes"]["graph-numbers.json"]
    out = [
        "## The music graph",
        "",
        "Written by `python -m assistant.graph report` from `graph-results.json` and `engine/assistant/graph/checked.tsv`.",
        "",
        f"It links {g['songs']:,} songs with {g['films']:,} films and {g['people']:,} people, with years and languages, from Wikidata and MusicBrainz' core data (both CC0). "
        "Each link says where it comes from and, for these two sources, under which number.",
        "",
        f"**Composers.** Today {none:,} songs name no composer. For {whole['composer, today none']:,} of them ({_share(whole['composer, today none'], none)}) the graph knows one; "
        f"{none - whole['composer, today none']:,} stay without. "
        f"In all, {whole['composer']:,} of {whole['songs']:,} songs have one now, "
        f"{_share(whole['composer'], whole['songs'])} instead of {_share(whole['composer today'], whole['songs'])}.",
        "",
        "**What is known, by language.** A film is also a series or a game with a soundtrack. "
        '"All voices known": Wikidata states for every singer of the song if it is a woman or a man.',
        "",
        *_coverage(g["languages"]),
        "",
        "**Where the links come from**",
        "",
        *_ways(g),
        "",
        '**How good are the indirect ways?** For some songs MusicBrainz names the composer of the very song (its "work"). There one can see what the other ways would have said:',
        "",
        "| Way | Songs to compare | The same people | At least one the same |",
        "|---|---|---|---|",
        *(f"| {way} | {n:,} | {_share(same, n)} | {_share(one, n)} |" for way, (n, same, one) in g["agree"].items()),
        "",
        "The soundtrack's credit is wrong too often and is not used alone. The low numbers of the writer come from works that name both a writer and "
        "a composer, who are then mostly two people; "
        "how often a writer who stands alone made the music cannot be seen here.",
        "",
        f"Years: {g['years']['songs']:,} songs have both the year of their film and a first release at MusicBrainz. "
        f"In {_share(g['years']['within a year'], g['years']['songs'])} they are at most a year apart, "
        f"for films before 1990 in {_share(g['years'].get('before 1990, within a year', 0), g['years'].get('before 1990', 0))}. "
        f"{g['ways']['year'].get('musicbrainz recording | first release that is known', 0):,} songs have only such a first release as their year, "
        "so among old songs without a film some are really older.",
        "",
        "### Sixty questions of one, two and three steps",
        "",
        f"The questions are made from the graph itself. So the first line of the table shows only that the tool works: "
        f"it gave the right answer to {t['tool_right']} of {t['questions']}. "
        "The other lines show what a search without steps finds. The mark is the share of right songs among the first ten (or among as many as there are); "
        f"questions for a name are left out, which leaves {', '.join(str(n) for _, n in sorted(t['about_songs'].items()))} for one, two and three steps.",
        "",
        "| Search | One step | Two steps | Three steps |",
        "|---|---|---|---|",
        *(f"| {name} | " + " | ".join(f"{v[k]:.0%}" for k in ("1", "2", "3")) + " |" for name, v in t["table"].items()),
        "",
        "The steps were given to the tool. If a language model finds the right steps for a visitor's words is another question, and not measured here.",
        "",
    ]
    count = Counter(x["verdict"] for x in seen)
    kinds = Counter(x["kind"] for x in seen if x["kind"])
    sure = count["right"] + count["wrong"]
    out += [
        "### Thirty answers looked up again",
        "",
        "Thirty songs from answers to these questions, drawn with a fixed seed, were checked link by link on the live pages "
        "of the single film, person and recording at Wikidata and MusicBrainz, "
        "and in the film's article in the English Wikipedia, because an error of a source cannot be seen in the source itself. A language model read the pages, no person.",
        "",
        f"**{count['right']} of {sure} are right, {count['wrong']} wrong ({_share(count['wrong'], sure)}).** {count['open']} could not be decided.",
        "",
    ]
    if kinds:
        out += ["| Kind of error | Answers | Which |", "|---|---|---|"]
        out += [f"| {k} | {n} | {'; '.join(x['song'] + ': ' + x['seen'] for x in seen if x['kind'] == k)} |" for k, n in kinds.most_common()]
        out.append("")
    out += [
        "Most of these links are the strong ones. For the indirect ways the comparison above says more. Where they differ from the work, one sees these kinds of error "
        '(examples looked at by hand, not counted): one song of a film by a guest ("Lungi Dance"); '
        'a remake or an old tune, where the film\'s composer stands for the first one ("Aap Jaisa Koi"); '
        "one of several composers of a film missing at Wikidata; the composer of the score taken for that of the songs; "
        'a composer who only sang ("Dhoom Again"); one member instead of the group ("Kaal Dhamaal"); '
        'and works at MusicBrainz that are wrong themselves ("Jhalak Dikhla Ja" of 2006 with the composer of a later remake).',
        "",
        "With thirty answers this is a rough number. The questions start from the 6,000 best-known songs, and less known songs have thinner data.",
        "",
        "### Size",
        "",
        f"`graph.json` has {links[0] / 1e6:.2f} MB ({links[1] / 1e6:.2f} MB packed) and is all that the steps need. "
        f"`graph-numbers.json` has {numbers[0] / 1e6:.2f} MB ({numbers[1] / 1e6:.2f} MB packed) "
        "and is only read for the sources of the answers shown.",
        "",
    ]
    return "\n".join(out)
