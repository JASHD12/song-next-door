"""Starts one training on a rented card at Hugging Face, and fetches what it made. Locked: `label.APPROVED["pupil"]` is 0 until the owner agrees.

    python -m pupil forecast                                 cost and time, with the arithmetic. Asks nobody
    python -m pupil pack                                     puts the folder of a run together, sends nothing
    python -m pupil start --bucket NAME/song-next-door-lab   sends it and starts the card. The only command that costs money
    python -m pupil fetch RUN --bucket …                     how it stands; when it is over: the files, checked, and what it really cost
    python -m pupil stop RUN                                 ends the card at once

The key is a second one, only for this: write one private bucket, start and stop Jobs. The machine's proxy puts it in, no program sees it.
"""

from __future__ import annotations

import json
import math
import shutil
import subprocess
import time
from pathlib import Path

from evals import golden
from evals.facts import REPO
from nextsong import label
from nextsong.label import KEY, Purse, Stop

from . import data
from .job.train import checksum, form

HERE = Path(__file__).parent
RUNS = HERE / "runs"
SPENT = HERE / "spent.jsonl"
JOB = HERE / "job"

BASE, REVISION = "Qwen/Qwen3-1.7B", "70d244cc86ccca08cf5af4e1e306ecf908b1ad5e"  # Apache 2.0
IMAGE = "ghcr.io/astral-sh/uv:python3.12-bookworm"
CARD, PRICE = "t4-small", 0.40  # dollars an hour, huggingface.co/docs/hub/jobs-pricing on 25 December 2026; the live price is read before a start
TIMEOUT = 50  # minutes. Then Hugging Face ends the card, whatever happens. So this is the most that a start can cost
MINUTES = 41  # the script ends itself after so many. The rest is for the image and the packages, which come before it
RUN = {
    "base": BASE, "revision": REVISION, "minutes": MINUTES, "needs_card": True, "seed": 2026, "epochs": 2, "batch": 16, "learning_rate": 2e-4, "rank": 16, "warmup_steps": 40,
    "most_tokens": 512, "log_every": 20, "save_every": 150, "val_loss_of": 100, "measure": 8, "ask_at_once": 25, "base_val": 50, "base_most": 340, "most_written": 200, "seconds_for_the_test": 420,
}  # fmt: skip


def worst(price: float = PRICE) -> float:
    return price * TIMEOUT / 60


def forecast(tokens: int, examples: int) -> dict:
    """Slow, likely and fast. The speeds are estimates: nobody has measured this model on this card. The script measures, and learns only as long as there is time."""
    epoch_tokens = tokens
    out = {"hard_limit_dollars": round(worst(), 3), "tokens_an_epoch": epoch_tokens, "examples": examples, "cases": {}}
    for name, speed, install in (("slow", 700, 8), ("likely", 1500, 5), ("fast", 2200, 3)):
        load, base, test = 2, 4, 3  # minutes: the model from the Hub, the untrained model's test, the pupil's
        room = MINUTES - load - base - RUN["seconds_for_the_test"] / 60
        learn = min(room, RUN["epochs"] * epoch_tokens / speed / 60)
        minutes = install + load + base + learn + test
        out["cases"][name] = {"tokens_a_second": speed, "learning_minutes": round(learn, 1), "epochs": round(learn * 60 * speed / epoch_tokens, 2), "minutes": round(minutes), "dollars": round(PRICE * math.ceil(minutes) / 60, 3)}
    return out


def base_prompt() -> str:
    """The long explanation that the big models get, from the server's own code: the untrained model must not fail for want of it."""
    code = "import('./worker/src/ask/prompts.ts').then((m) => process.stdout.write(m.planning('x', undefined, false).system))"
    done = subprocess.run(["node", "-e", code], cwd=REPO, capture_output=True, text=True)
    if done.returncode or "Examples:" not in done.stdout:
        raise SystemExit(f"no prompt: {done.stderr[-300:]}")
    return done.stdout


def pack(name: str, runs: Path = RUNS, settings: dict | None = None, prompt=base_prompt) -> Path:
    """Everything that the card needs, in one folder. Of the exam only number and text go along, and never as something to learn from."""
    source, folder = data.newest(), runs / name
    card = json.loads(data.CARD.read_text(encoding="utf-8"))
    if not source.exists():
        raise SystemExit("First: python -m pupil data")
    if folder.exists():
        raise SystemExit(f"{folder} is there already")
    folder.mkdir(parents=True)
    for file, sha in card["files"].items():
        shutil.copy(source / file, folder / file)
        if checksum(folder / file) != sha:
            raise SystemExit(f"{file} is not what card.json says")
    exam = "".join(json.dumps({"n": w["n"], "text": w["text"]}, ensure_ascii=False) + "\n" for w in golden.read())
    (folder / "exam.jsonl").write_text(exam, encoding="utf-8")
    for file in ("train.py", "train.py.lock"):
        shutil.copy(JOB / file, folder / file)
    files = {f.name: checksum(f) for f in sorted(folder.iterdir())}
    body = {"run": name, "data": card["version"], **RUN, **(settings or {}), "system": data.SYSTEM, "base_system": prompt(), "files": files}
    (folder / "run.json").write_text(json.dumps(body, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    return folder


def purse(money: float | None = None) -> Purse:
    if label.APPROVED["pupil"] <= 0:
        raise Stop('locked: the owner has not agreed to money for the pupil. Then `label.APPROVED["pupil"]` gets the sum, at most 0.37')
    return Purse(SPENT, money, purpose="pupil")


def hub():
    try:
        from huggingface_hub import HfApi
    except ImportError as e:
        raise SystemExit("needs huggingface_hub 2.8.0: uv run --with huggingface_hub==2.8.0 …") from e
    return HfApi(token=KEY, library_name="song-data-check", library_version="0.1")


def price_today(api) -> float:
    for h in api.list_jobs_hardware():
        if h.name == CARD:
            if h.unit_label != "minute":
                raise Stop(f"{CARD} is no longer paid by the minute")
            return h.unit_cost_usd * 60
    raise Stop(f"{CARD} is not offered today")


def start(bucket: str, name: str, api=None, money: Purse | None = None, runs: Path = RUNS, make=pack, look=golden.look) -> str:
    """Every check that can say no comes before the money, and the money is written down before the card starts."""
    money = money or purse()
    api = api or hub()
    price = price_today(api)
    if price > PRICE + 1e-6:
        raise Stop(f"{CARD} costs {price:.2f} dollars an hour today, more than the {PRICE:.2f} that we counted with")
    if not api.bucket_info(bucket).private:
        raise Stop(f"{bucket} is public: the exam's wishes must not lie open")
    from huggingface_hub import Volume

    folder = make(name)
    api.batch_bucket_files(bucket, add=[(str(f), f"runs/{name}/{f.name}") for f in sorted(folder.iterdir())])
    look("pupil start", name, "the card answers all wishes, nobody reads the answers before `pupil test`")
    call = money.take(0, worst(price), f"training {name}")
    try:
        job = api.run_job(
            image=IMAGE, command=["uv", "run", "--script", "--locked", "/work/train.py", "--work", "/work"], flavor=CARD, timeout=f"{TIMEOUT}m", scheduling_timeout="30m", attempts=1,
            name=f"song-pupil-{name}", volumes=[Volume(type="bucket", source=bucket, mount_path="/work", path=f"runs/{name}")],
            env={"HF_HUB_DISABLE_TELEMETRY": "1", "TOKENIZERS_PARALLELISM": "false", "PYTHONUNBUFFERED": "1"},
        )  # fmt: skip
    except Exception as e:
        code = getattr(getattr(e, "response", None), "status_code", 0)
        if 400 <= code < 500:  # refused, so nothing runs. In every other case the full amount stays written down
            money.settle(call, 0, 0.0)
        raise
    (runs / name / "job.json").write_text(json.dumps({"job": job.id, "call": call, "price": price, "bucket": bucket}) + "\n", encoding="utf-8")
    return job.id


def fetch(name: str, api=None, money: Purse | None = None, runs: Path = RUNS) -> str:
    folder, api = runs / name, api or hub()
    known = json.loads((folder / "job.json").read_text(encoding="utf-8"))
    job = api.inspect_job(job_id=known["job"])
    stage = str(getattr(job.status.stage, "value", job.status.stage))
    if stage in ("SCHEDULING", "RUNNING"):
        return stage
    took = job.durations.running_secs if job.durations else None
    if took is not None and "dollars" not in known:
        known["dollars"] = min(worst(known["price"]), known["price"] * (math.ceil(took / 60) + 1) / 60)  # a minute more, for the start
        (money or purse()).settle(known["call"], 0, known["dollars"])
        (folder / "job.json").write_text(json.dumps(known) + "\n", encoding="utf-8")
    api.sync_bucket(f"hf://buckets/{known['bucket']}/runs/{name}", str(folder), exclude=["checkpoints/*"])
    if (folder / "result.json").exists():
        wrong = [f for f, sha in json.loads((folder / "result.json").read_text(encoding="utf-8"))["files"].items() if checksum(folder / f) != sha]
        if wrong:
            raise SystemExit(f"damaged on the way: {wrong}")
        (folder / "model.json").write_text(json.dumps(entry(folder), indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    return stage


def entry(folder: Path) -> dict:
    """The line for engine/lab/models.json, in its form. `lab` is not in this branch yet."""
    got = json.loads((folder / "result.json").read_text(encoding="utf-8"))
    sha = got["files"]["adapter/adapter_model.safetensors"]
    return {
        "name": "pupil", "version": sha[:10], "state": "before", "since": time.strftime("%Y-%m-%d", time.gmtime()), "what": f"turns a wish into the search form: {got['base']} with a LoRA of our own",
        "data": f"pupil {got['data']}", "licence": "Apache 2.0", "back": "the rules, or the big model that is in use", "commit": "", "numbers": {"val": got["val"]["pupil"]}, "sha256": sha,
        "where": f"engine/pupil/runs/{got['run']}/adapter", "experiment": got["run"], "limits": "Knows the form only as it was on the day of its data. Not marked by the exam yet.",
    }  # fmt: skip


__all__ = ["fetch", "forecast", "form", "pack", "start"]
