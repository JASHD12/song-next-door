"""Puts three folders together that could go to Hugging Face: space, model, dataset. It sends nothing anywhere, and there is no command here that does.

Only what stands in the lists below goes in. So the exam's wishes, the answers to them and training_args.bin (a file that can run code when it is opened) can't slip in.
"""

from __future__ import annotations

import json
import re
import shutil
from pathlib import Path

from assistant.graph.steps import P_NAME, S_SINGERS, S_YEAR
from evals import facts
from evals.facts import REPO
from nextsong.search import fold
from pupil.job.train import checksum

HERE = Path(__file__).parent
ENGINE = REPO / "engine"
OUT = HERE / "out"
# The code of the Space, copied and never written a second time
CODE = (
    "nextsong/__init__.py", "nextsong/search.py", "evals/__init__.py", "evals/facts.py", "evals/rivals.py", "assistant/__init__.py", "assistant/graph/__init__.py",
    "assistant/graph/steps.py", "pupil/__init__.py", "pupil/job/__init__.py", "pupil/job/train.py", "pupil/space/__init__.py", "pupil/space/app.py", "pupil/space/finder.py",
    "pupil/space/model.py", "pupil/space/page.py",
)  # fmt: skip
ADAPTER = ("adapter_config.json", "adapter_model.safetensors")
SETTINGS = ("base", "revision", "system", "base_system", "most_written", "base_most")
NEXT = 25  # songs that are "often played with" one
PLAYED = 0  # nextsong/rank.py
NAME = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9-]{0,94}[A-Za-z0-9])?$")


def title_in(text: str) -> str:
    """The title in a line of texts.json: see `text` in assistant/texts.py."""
    title, *rest = re.split(r"\. (?=Song from the film |Sung by |Music by |[A-Z][a-z]+ song(?:\.|$)|From \d{4}, |Moods: )", text, maxsplit=1)
    return title if rest else title.removesuffix(".")


def shelf(ask: Path, site: Path) -> dict:
    """What the search needs beside the graph and the moods. Of songs.json, where Apple's facts are, only two things are read: the version, and Apple's numbers to
    find the lists of next songs by them. They are turned into rows, so no number of Apple's is in the result."""
    texts, page = json.loads((ask / "texts.json").read_text(encoding="utf-8")), json.loads((site / "songs.json").read_text(encoding="utf-8"))
    if texts["data"] != page["version"]:
        raise SystemExit("ask/ and site/public/data belong to different versions of the songs")
    follow: dict[int, list[list]] = {}
    for file in (site / "next").iterdir():
        follow |= {int(k): some for k, some in json.loads(file.read_text(encoding="utf-8")).items()}
    return {
        "data": texts["data"],
        "titles": [title_in(t) for t in texts["texts"]],
        "foreign": [row for row, t in enumerate(texts["texts"]) if re.search(r"\. International song(?:\.|$)", t)],
        "languages": page["languages"],
        "next": [[row for row, _, why in follow.get(s[0], ()) if why == PLAYED][:NEXT] for s in page["songs"]],
    }


def undated(graph: dict) -> int:
    """A film of 2024 can hold a song that Kishore Kumar sang in 1958. Then the film's year is not the song's, and "From 2024" would be no true reason: the year goes.
    evals/voices.tsv says until when some famous singers made new records. The table itself stays here."""
    last, many = {fold(name): int(year) for name, _, year, *_ in facts._table("voices.tsv")}, 0
    for s in graph["songs"]:
        if s[S_YEAR] > min((last[n] for k in s[S_SINGERS] if (n := fold(graph["people"][k][P_NAME])) in last), default=9999):
            s[S_YEAR], many = 0, many + 1
    return many


def put_data(folder: Path) -> None:
    version = json.loads((REPO / "site/public/data/version.json").read_text(encoding="utf-8"))["version"]
    ask = REPO / "ask" / version
    folder.mkdir(parents=True, exist_ok=True)
    for name in ("graph-numbers.json", "moods.json"):
        shutil.copyfile(ask / name, folder / name)
    graph = json.loads((ask / "graph.json").read_text(encoding="utf-8"))
    print(f"{undated(graph)} years left out: an old voice in a newer film")
    (folder / "graph.json").write_text(json.dumps(graph, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (folder / "shelf.json").write_text(json.dumps(shelf(ask, REPO / "site/public/data" / version), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def build(run: Path, name: str, out: Path = OUT) -> dict[str, int]:
    """name: the owner's name at Hugging Face. Gives the size of each folder in bytes."""
    if not NAME.match(name):
        raise SystemExit("--name is the name at Hugging Face, letters, digits and dashes")
    result = json.loads((run / "result.json").read_text(encoding="utf-8"))
    for file in ADAPTER:
        if checksum(run / "adapter" / file) != result["files"][f"adapter/{file}"]:
            raise SystemExit(f"{file} is not the one that the training made")
    plan = json.loads((run / "run.json").read_text(encoding="utf-8"))
    shutil.rmtree(out, ignore_errors=True)
    space, model, dataset = (out / x for x in ("space", "model", "dataset"))
    for file in CODE:
        (space / file).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ENGINE / file, space / file)
    put_data(space / "pupil/space/data")
    (space / "pupil/space/settings.json").write_text(json.dumps({k: plan[k] for k in SETTINGS}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    shutil.copyfile(HERE / "app_file.py", space / "app.py")
    shutil.copyfile(HERE / "requirements.txt", space / "requirements.txt")
    shutil.copyfile(REPO / "LICENSE", space / "LICENSE")
    for folder in (space / "pupil/space/adapter", model):
        folder.mkdir(parents=True)
        for file in ADAPTER:
            shutil.copyfile(run / "adapter" / file, folder / file)
    dataset.mkdir(parents=True)
    for file in ("train.jsonl", "val.jsonl"):
        if checksum(run / file) != plan["files"][file]:
            raise SystemExit(f"{file} is not the one that was learned from")
        shutil.copyfile(run / file, dataset / file)
    for card, folder in (("SPACE_CARD.md", space), ("MODEL_CARD.md", model), ("DATA_CARD.md", dataset)):
        (folder / "README.md").write_text((HERE / card).read_text(encoding="utf-8").replace("NAME/", f"{name}/"), encoding="utf-8")
    return {f.name: sum(x.stat().st_size for x in f.rglob("*") if x.is_file()) for f in (space, model, dataset)}
