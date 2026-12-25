"""check/graph.json: a small graph and questions with their answers. engine/tests/test_graph.py and site/test/graph.spec.ts
must both give them, so that the tool is the same in Python and in TypeScript. The songs are made up."""

from __future__ import annotations

from .steps import MOST_STEPS, Music

WAYS = [
    ["", ""], ["musicbrainz work", "the work names its composer or lyricist"], ["musicbrainz work", "the work names a writer"],
    ["wikidata film", "the only composer of the film"], ["musicbrainz recording", "credited on the recording"],
    ["listenbrainz", "named in listeners' files"], ["musicbrainz release-group", "the recording is on this soundtrack"],
]  # fmt: skip
PEOPLE = [  # name, voice, other names, members
    ["Asha", 1, ["Asha Devi"], []], ["Ravi Rao", 2, [], []], ["Bela", 0, [], []], ["Dev", 2, ["Devi"], []], ["Ravi-Kim", 0, [], [1, 5]],
    ["Kim", 2, [], []], ["Sen", 2, [], []], ["Dev", 2, [], []], ["Bela Töne", 1, [], []],
]  # fmt: skip
FILMS = [  # name, year, composers, other names
    ["Star", 2004, [1], ["Tara"]], ["Star", 1984, [], []], ["Night", 1994, [5], ["Raat", "Star"]], ["Naïve", 0, [], []],
]  # fmt: skip
TITLES = ["Rain", "Sun", "Moon", "Alone", "Rain - Remix", "चाँद", "Old [Live]", "Tide", "Dawn | Reprise"]
SONGS = [
    [0, 6, [0], 4, [1], 1, [6], 2004, 3, 0, 1],
    [0, 5, [2], 5, [1], 3, [], 2004, 3, 0, 1],
    [2, 6, [0, 3], 4, [5], 3, [], 1994, 3, 1, 3],
    [-1, 0, [2], 5, [], 0, [], 0, 0, -1, 0],
    [1, 6, [0], 4, [4], 1, [6], 1984, 3, 0, 1],
    [1, 6, [3, 8], 4, [4], 2, [], 0, 0, 0, 1],
    [-1, 0, [7], 4, [], 0, [], 1971, 4, 1, 1],
    [3, 5, [3], 4, [1], 1, [], 2011, 4, 0, 1],
    [-1, 0, [], 0, [5], 1, [6], 1999, 4, -1, 0],
]
BODY = {"data": "made up", "form": 1, "ways": WAYS, "languages": ["Hindi", "Tamil"], "people": PEOPLE, "films": FILMS, "songs": SONGS}
NUMBERS = {
    "data": "made up",
    "form": 1,
    "people": [[f"Q{k + 1}" if k != 2 else "", f"artist-{k}"] for k in range(len(PEOPLE))],
    "films": [["Q11", "album-0"], ["Q10", ""], ["Q12", "album-2"], ["", ""]],
    "songs": [[f"recording-{r}", f"work-{r}", f"album-{r}"] for r in range(len(SONGS))],
}
STAR = {"from": "film", "is": "Star", "year": 2004}
ALL = {"from": "songs"}
ASKED: list = [
    [STAR, {"to": "songs"}],
    [STAR],
    [STAR, {"to": "composer"}],
    [STAR, {"to": "composer"}, {"to": "songs"}],
    [STAR, {"to": "composer"}, {"to": "songs"}, {"keep": "voice", "is": "woman"}, {"keep": "years", "before": 2005}],
    [STAR, {"to": "lyricist"}, {"to": "songs"}, {"drop": "film", "is": "Night"}],
    [{"from": "film", "is": "star"}],
    [{"from": "film", "is": "Star", "year": 1999}],
    [{"from": "film", "is": "raat"}, {"to": "composer"}],
    [{"from": "film", "is": "Tara"}, {"keep": "film", "is": "TARA"}],
    [{"from": "film", "is": "NAIVE"}, {"to": "singer"}, {"to": "film"}],
    [{"from": "film", "is": "Naïve"}, {"to": "composer"}],
    [{"from": "person", "is": "Ravi Rao"}, {"to": "songs"}],
    [{"from": "composer", "is": "Kim"}, {"to": "singer"}],
    [{"from": "composer", "is": "Ravi-Kim"}, {"keep": "singer", "is": "dev"}],
    [{"from": "lyricist", "is": "Sen"}, {"to": "songs"}, {"keep": "language", "is": "Hindi"}],
    [{"from": "singer", "is": "Asha Devi"}, {"to": "songs"}],
    [{"from": "singer", "is": "Dev"}, {"to": "songs"}],
    [{"from": "singer", "is": "devi"}, {"to": "songs"}],
    [{"from": "singer", "is": "Bella Tone"}, {"to": "songs"}],
    [{"from": "singer", "is": "Sen"}],
    [{"from": "singer", "is": "आशा"}, {"to": "composer"}],
    [{"from": "song", "is": "Rain"}],
    [{"from": "song", "is": "Moon"}, {"to": "singer"}],
    [{"from": "song", "is": "chand"}, {"to": "film"}, {"to": "songs"}],
    [{"from": "song", "is": "Moo"}],
    [{"from": "song", "row": 3}, {"to": "composer"}],
    [{"from": "song", "row": 3}, {"keep": "years", "after": 1990}],
    [{"from": "song", "row": 99}],
    [ALL, {"keep": "voice", "is": "woman"}],
    [ALL, {"keep": "voice", "is": "man", "only": True}],
    [ALL, {"keep": "voice", "is": "woman", "only": True}, {"to": "singer"}],
    [ALL, {"keep": "years", "after": 1983, "before": 2004}, {"to": "film"}],
    [ALL, {"keep": "language", "is": "Tamil"}, {"keep": "years", "before": 1950}],
    [ALL, {"keep": "composer", "is": "Kim"}, {"drop": "singer", "is": "Asha"}],
    [ALL, {"keep": "film", "is": "Star"}],
    [ALL, {"to": "singer"}],
    [ALL, {"keep": "language", "is": "Klingon"}],
    [ALL, {"keep": "years"}],
    [ALL, {"keep": "years", "before": 2005.5}],
    [ALL, {"keep": "years", "before": "2005"}],
    [ALL, {"keep": "voice", "is": "child"}],
    [ALL, {"keep": "voice", "is": "man", "only": 1}],
    [ALL],
    [{"from": "film"}],
    [{"from": "film", "is": "   "}],
    [{"from": "film", "is": "??"}],
    [{"from": "film", "is": "x" * 121}],
    [{"from": "film", "is": 5}],
    [{"from": "film", "is": "Star", "where": "1=1"}],
    [{"from": "song", "row": -1}],
    [{"from": "song", "row": True}],
    [{"from": "album", "is": "Star"}],
    [{"to": "songs"}],
    [STAR, {"from": "songs"}],
    [STAR, {"to": "people"}],
    [STAR, {"drop": "years", "before": 2000}],
    [STAR, {}],
    [STAR, "songs"],
    [STAR] + [{"to": "songs"}] * MOST_STEPS,
    [],
    "songs",
    None,
]


def shared() -> dict:
    music = Music(BODY, NUMBERS, TITLES)
    cases = [{"steps": s, "answer": music.ask(s)} for s in ASKED]
    cases += [{"steps": [ALL, {"keep": "language", "is": "Hindi"}], "most": m, "answer": music.ask([ALL, {"keep": "language", "is": "Hindi"}], m)} for m in (0, 2, 999)]
    return {"note": "Made by python -m assistant.graph shared. Do not edit by hand.", "graph": BODY, "numbers": NUMBERS, "titles": TITLES, "cases": cases}
