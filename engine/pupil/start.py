"""Starts one training on a rented card at Hugging Face, and fetches what it made. The money for it stands in `label.APPROVED`, a line for each kind.

    python -m pupil forecast                                 cost and time, with the arithmetic. Asks nobody
    python -m pupil pack                                     puts the folder of a run together, sends nothing
    python -m pupil start --bucket NAME/song-next-door-lab   sends it and starts the card. The only command that costs money
    python -m pupil pack --after RUN, start --after RUN …    the same for DPO, on top of the normal training RUN. Locked until January 2027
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
from .job.train import checksum

HERE = Path(__file__).parent
RUNS = HERE / "runs"
JOB = HERE / "job"

BASE, REVISION = "Qwen/Qwen3-1.7B", "70d244cc86ccca08cf5af4e1e306ecf908b1ad5e"  # Apache 2.0
IMAGE = "ghcr.io/astral-sh/uv:python3.12-bookworm"
CARD, PRICE = "t4-small", 0.40  # dollars an hour, huggingface.co/docs/hub/jobs-pricing on 25 December 2026; the live price is read before a start
TIMEOUT = 50  # minutes. Then Hugging Face ends the card, whatever happens. So this is the most that a start can cost
MINUTES = 41  # the script ends itself after so many. The rest is for the image and the packages, which come before it
RUN = {
    "base": BASE, "revision": REVISION, "minutes": MINUTES, "needs_card": True, "seed": 2026,
    "epochs": 2, "batch": 16, "at_a_time": 4, "learning_rate": 2e-4, "rank": 16, "warmup_steps": 40,
    "most_tokens": 512, "log_every": 20, "save_every": 150, "val_loss_of": 100, "measure": 8, "ask_at_once": 25, "base_val": 50, "base_most": 340, "most_written": 200,
    "seconds_for_the_test": 660, "least_epochs": 0.5,
}  # fmt: skip


DPO_TIMEOUT, DPO_MINUTES = 72, 63
DPO_FROM = "2027-01"  # its money is January's credit
DPO = {
    "base": BASE, "revision": REVISION, "minutes": DPO_MINUTES, "needs_card": True, "seed": 2026, "samples": 4, "temperature": 0.9, "sample_at_once": 24,
    "sample_minutes": 22, "ask_at_once": 48,
    "settings": [{"beta": 0.1, "learning_rate": 1e-5}, {"beta": 0.1, "learning_rate": 3e-5}], "epochs": 1, "least_epochs": 0.5, "batch": 8, "at_a_time": 2, "warmup_steps": 20,
    "most_tokens": 512, "most_written": 200,
    "log_every": 20, "save_every": 100, "measure": 6, "seconds_for_the_test": 600, "base_fresh": 150, "base_most": 340,
}  # fmt: skip
LIMITS = {"pupil": TIMEOUT, "pupil-dpo": DPO_TIMEOUT}


def worst(price: float = PRICE, kind: str = "pupil") -> float:
    return price * LIMITS[kind] / 60


def forecast(tokens: int, examples: int) -> dict:
    """Slow, likely and fast. The speeds are estimates: nobody has measured this model on this card. The script measures, and learns only as long as there is time."""
    epoch_tokens = tokens
    out = {"hard_limit_dollars": round(worst(), 3), "tokens_an_epoch": epoch_tokens, "examples": examples, "cases": {}}
    for name, speed, install in (("slow", 700, 8), ("likely", 1500, 5), ("fast", 2200, 3)):
        load, base, test = 2, 4, 3  # minutes: the model from the Hub, the untrained model's test, the pupil's
        room = MINUTES - load - RUN["seconds_for_the_test"] / 60
        learn = min(room, RUN["epochs"] * epoch_tokens / speed / 60)
        minutes = install + load + base + learn + test
        out["cases"][name] = {
            "tokens_a_second": speed,
            "learning_minutes": round(learn, 1),
            "epochs": round(learn * 60 * speed / epoch_tokens, 2),
            "minutes": round(minutes),
            "dollars": round(PRICE * math.ceil(minutes) / 60, 3),
        }
    return out


def forecast_dpo(pairs: int = 2000, tokens: int = 115, written: int = 45) -> dict:
    """The same for DPO. `pairs` is a guess: how many mistakes the pupil makes is known only after its training. The speeds are guesses too."""
    out = {"hard_limit_dollars": round(worst(kind="pupil-dpo"), 3), "cases": {}}
    for name, write, learn, install in (("slow", 450, 700, 8), ("likely", 900, 1500, 5), ("fast", 1500, 2200, 3)):
        sampled = min(DPO["sample_minutes"], 4000 * DPO["samples"] * written / write / 60)
        # A pair is read four times: two answers, by the pupil and by its copy. The copy learns nothing and counts a third
        taught = len(DPO["settings"]) * pairs * 2 * tokens * (1 + 1 / 3) / learn / 60
        tests = (3 * 300 + 2 * 1000 + 200) * written / write / 60 + 3
        room = DPO_MINUTES - 2 - sampled - DPO["seconds_for_the_test"] / 60
        minutes = install + 2 + sampled + min(room, taught) + tests + 2
        out["cases"][name] = {
            "sampling_minutes": round(sampled),
            "learning_minutes": round(min(room, taught)),
            "minutes": round(minutes),
            "dollars": round(PRICE * math.ceil(minutes) / 60, 3),
        }
    return out


def base_prompt() -> str:
    """The long explanation that the big models get, from the server's own code: the untrained model must not fail for want of it."""
    code = "import('./worker/src/ask/prompts.ts').then((m) => process.stdout.write(m.planning('x', undefined, false).system))"
    done = subprocess.run(["node", "-e", code], cwd=REPO, capture_output=True, text=True)
    if done.returncode or "Examples:" not in done.stdout:
        raise SystemExit(f"no prompt: {done.stderr[-300:]}")
    return done.stdout


def exam_file(wishes: list[dict] | None = None) -> str:
    return "".join(json.dumps({"n": w["n"], "text": w["text"]}, ensure_ascii=False) + "\n" for w in (golden.read() if wishes is None else wishes))


def pack(name: str, runs: Path = RUNS, settings: dict | None = None, prompt=base_prompt, wishes: list[dict] | None = None, after: str = "") -> Path:
    """Everything that the card needs, in one folder. Of the exam only number and text go along, and never as something to learn from.
    after: the run of the normal training that DPO goes on from. wishes: others in the exam's place, for a practice run."""
    source, folder = data.newest(), runs / name
    card = json.loads(data.CARD.read_text(encoding="utf-8"))
    if not source.exists():
        raise SystemExit("First: python -m pupil data")
    if folder.exists():
        raise SystemExit(f"{folder} is there already")
    more: dict = {}
    if after:
        first = json.loads((runs / after / "result.json").read_text(encoding="utf-8"))
        if first["data"] != card["version"]:
            raise SystemExit("the data is not the one of the normal training: its wishes could be in there")
        more = {"base": first["base"], "revision": first["revision"], "from": {"run": after, "adapter": first["files"]["adapter/adapter_model.safetensors"]}}
    parts = ("val.jsonl", "ask.jsonl", "fresh.jsonl") if after else ("train.jsonl", "val.jsonl")
    code = ("dpo.py", "dpo.py.lock", "train.py") if after else ("train.py", "train.py.lock")
    folder.mkdir(parents=True)
    for file in parts:
        shutil.copy(source / file, folder / file)
        if checksum(folder / file) != card["files"][file]:
            raise SystemExit(f"{file} is not what card.json says")
    for file in code:
        shutil.copy(JOB / file, folder / file)
    if after:
        shutil.copy(HERE / "pairs.py", folder / "pairs.py")
        (folder / "sft").mkdir()
        for file in ("adapter_config.json", "adapter_model.safetensors"):
            shutil.copy(runs / after / "adapter" / file, folder / "sft" / file)
            if checksum(folder / "sft" / file) != first["files"][f"adapter/{file}"]:
                raise SystemExit("the adapter is not the one of that run")
    (folder / "exam.jsonl").write_text(exam_file(wishes), encoding="utf-8")
    files = {str(f.relative_to(folder)): checksum(f) for f in sorted(folder.rglob("*")) if f.is_file()}
    body = {"run": name, "data": card["version"], **(DPO if after else RUN), **more, **(settings or {}), "system": data.SYSTEM, "base_system": prompt(), "files": files}
    (folder / "run.json").write_text(json.dumps(body, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    return folder


def purse(kind: str = "pupil", today: str | None = None) -> Purse:
    if label.APPROVED[kind] <= 0:
        raise Stop(f'locked: `label.APPROVED["{kind}"]` is 0')
    if kind == "pupil-dpo" and (today or time.strftime("%Y-%m", time.gmtime())) < DPO_FROM:
        raise Stop("DPO is paid from January's credit, so it can't start before 1 January 2027")
    return Purse(HERE / f"spent-{kind}.jsonl", purpose=kind)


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


def start(bucket: str, name: str, after: str = "", api=None, money: Purse | None = None, runs: Path = RUNS, make=pack, look=golden.look) -> str:
    """Every check that can say no comes before the money, and the money is written down before the card starts."""
    kind = "pupil-dpo" if after else "pupil"
    money = money or purse(kind)
    api = api or hub()
    price = price_today(api)
    if price > PRICE + 0.001:  # the price of a minute comes rounded: 0.006667 is 0.40002 an hour
        raise Stop(f"{CARD} costs {price:.2f} dollars an hour today, more than the {PRICE:.2f} that we counted with")
    if not api.bucket_info(bucket).private:
        raise Stop(f"{bucket} is public: the exam's wishes must not lie open")
    from huggingface_hub import Volume

    folder = make(name, after=after)
    api.batch_bucket_files(bucket, add=[(str(f), f"runs/{name}/{f.relative_to(folder)}") for f in sorted(folder.rglob("*")) if f.is_file()])
    look("pupil start", name, "the card answers all wishes, nobody reads the answers before `pupil test`")
    call = money.take(0, worst(price, kind), f"training {name}")
    try:
        job = api.run_job(
            image=IMAGE, command=["uv", "run", "--script", "--locked", f"/work/{'dpo' if after else 'train'}.py", "--work", "/work"], flavor=CARD,
            timeout=f"{LIMITS[kind]}m", scheduling_timeout="30m", attempts=1,
            name=f"song-pupil-{name}", volumes=[Volume(type="bucket", source=bucket, mount_path="/work", path=f"runs/{name}")],
            env={"HF_HUB_DISABLE_TELEMETRY": "1", "TOKENIZERS_PARALLELISM": "false", "PYTHONUNBUFFERED": "1"},
        )  # fmt: skip
    except Exception as e:
        code = getattr(getattr(e, "response", None), "status_code", 0)
        if 400 <= code < 500:  # refused, so nothing runs. In every other case the full amount stays written down
            money.settle(call, 0, 0.0)
        raise
    (runs / name / "job.json").write_text(json.dumps({"job": job.id, "call": call, "price": price, "bucket": bucket, "kind": kind}) + "\n", encoding="utf-8")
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
        known["dollars"] = min(worst(known["price"], known["kind"]), known["price"] * (math.ceil(took / 60) + 1) / 60)  # a minute more, for the start
        (money or purse(known["kind"])).settle(known["call"], 0, known["dollars"])
        (folder / "job.json").write_text(json.dumps(known) + "\n", encoding="utf-8")
    api.sync_bucket(f"hf://buckets/{known['bucket']}/runs/{name}", str(folder), exclude=["checkpoints*"])
    if (folder / "result.json").exists():
        wrong = [f for f, sha in json.loads((folder / "result.json").read_text(encoding="utf-8"))["files"].items() if checksum(folder / f) != sha]
        if wrong:
            raise SystemExit(f"damaged on the way: {wrong}")
        (folder / "model.json").write_text(json.dumps(entry(folder), indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    return stage


def entry(folder: Path) -> dict:
    """The line for engine/lab/models.json, in its form. `lab` is not in this branch yet."""
    got = json.loads((folder / "result.json").read_text(encoding="utf-8"))
    where = got.get("adapter", "adapter")
    sha = got["files"][f"{where}/adapter_model.safetensors"]
    return {
        "name": "pupil" if where == "adapter" else "pupil-dpo", "version": sha[:10], "state": "before", "since": time.strftime("%Y-%m-%d", time.gmtime()),
        "what": f"turns a wish into the search form: {got['base']} with a LoRA of our own",
        "data": f"pupil {got['data']}", "licence": "Apache 2.0", "back": "the rules, or the big model that is in use", "commit": "",
        "numbers": {"val": got["val"].get("pupil", got["val"])}, "sha256": sha,
        "where": f"engine/pupil/runs/{got['run']}/{where}", "experiment": got["run"], "limits": "Knows the form only as it was on the day of its data. Not marked by the exam yet.",
    }  # fmt: skip
