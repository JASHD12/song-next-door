# /// script
# requires-python = "==3.12.*"
# dependencies = [
#   "torch==2.14.1",
#   "transformers==5.27.1",
#   "trl==1.20.0",
#   "peft==0.22.0",
#   "accelerate==1.16.0",
#   "datasets==5.2.0",
# ]
# [[tool.uv.index]]
# name = "cu126"
# url = "https://download.pytorch.org/whl/cu126"
# explicit = true
# [tool.uv.sources]
# torch = { index = "cu126" }
# ///
"""Trains the pupil on a rented card, and then asks it and the untrained model the test's wishes. It runs alone: nothing of this repo is there.

    uv run train.py --work /work/<run>

`start.py` puts the folder there: run.json (what to do, with checksums), train.jsonl, val.jsonl and exam.jsonl (number and text of the exam's wishes).
Everything it makes goes into the same folder, which is a bucket that outlives the card: status.json, checkpoints, the adapter, the answers, result.json.
No key is needed or read. Whatever is finished is not done again, so a second start goes on where the first one stopped.

The exam is opened for answering only. `examples` refuses every file that is not named in run.json as training data.
"""

from __future__ import annotations

import argparse
import gc
import hashlib
import json
import math
import os
import platform
import shutil
import statistics
import time
from pathlib import Path

BEGAN = time.monotonic()
BEGIN = '{"kind":"'  # each answer is begun like this, so that no model talks around the form


def checksum(file: Path) -> str:
    return hashlib.sha256(file.read_bytes()).hexdigest()


def write(file: Path, body: str) -> None:
    """Whole or not at all: the card can be taken away at any moment."""
    new = file.with_name(file.name + ".new")
    new.write_text(body, encoding="utf-8")
    os.replace(new, file)


def lines(file: Path) -> list[dict]:
    return [json.loads(x) for x in file.read_text(encoding="utf-8").splitlines() if x.strip()]


class Run:
    def __init__(self, work: Path) -> None:
        self.work = work
        self.plan = json.loads((work / "run.json").read_text(encoding="utf-8"))
        for name, want in self.plan["files"].items():
            if checksum(work / name) != want:
                raise SystemExit(f"{name} is not the file that was sent")
        self.times: dict[str, float] = {}

    def left(self) -> float:
        """Seconds until this script has to be done."""
        return self.plan["minutes"] * 60 - (time.monotonic() - BEGAN)

    def say(self, state: str, **more) -> None:
        self.times.setdefault(state, round(time.monotonic() - BEGAN))
        write(self.work / "status.json", json.dumps({"state": state, "seconds": round(time.monotonic() - BEGAN), **more}))
        print(json.dumps({"state": state, "seconds": round(time.monotonic() - BEGAN), **more}), flush=True)

    def examples(self, name: str) -> list[dict]:
        if name not in ("train.jsonl", "val.jsonl"):
            raise ValueError("only train.jsonl and val.jsonl are for learning")
        return lines(self.work / name)


# ---- Text for the model


def user(row: dict) -> str:
    return json.dumps({"before": row["before"], "wish": row["wish"]} if row.get("before") else {"wish": row["wish"]}, ensure_ascii=False)


def prompt(tokenizer, system: str, row: dict) -> str:
    talk = [{"role": "system", "content": system}, {"role": "user", "content": user(row)}]
    return tokenizer.apply_chat_template(talk, tokenize=False, add_generation_prompt=True, enable_thinking=False)


def lesson(tokenizer, system: str, row: dict, most: int) -> dict | None:
    """Prompt and answer as numbers. Only the answer and its end are learned (-100: not counted)."""
    asked = tokenizer(prompt(tokenizer, system, row), add_special_tokens=False)["input_ids"]
    said = tokenizer(json.dumps(row["plan"], ensure_ascii=False, separators=(",", ":")), add_special_tokens=False)["input_ids"] + [tokenizer.eos_token_id]
    if len(asked) + len(said) > most:
        return None
    return {"input_ids": asked + said, "labels": [-100] * len(asked) + said}


# ---- Asking


def ask(model, tokenizer, system: str, rows: list[dict], most: int, at_once: int, run: Run, keep: float) -> list[str | None]:
    """Greedy answers. None: no time was left for it."""
    import torch

    out: list[str | None] = [None] * len(rows)
    texts = [prompt(tokenizer, system, r) + BEGIN for r in rows]
    order = sorted(range(len(rows)), key=lambda i: len(texts[i]))
    tokenizer.padding_side = "left"
    model.eval()
    for at in range(0, len(order), at_once):
        if run.left() < keep:
            break
        some = order[at : at + at_once]
        read = tokenizer([texts[i] for i in some], return_tensors="pt", padding=True, add_special_tokens=False).to(model.device)
        with torch.inference_mode():
            wrote = model.generate(**read, max_new_tokens=most, do_sample=False, temperature=None, top_p=None, top_k=None, use_cache=True, pad_token_id=tokenizer.pad_token_id)
        for i, one in zip(some, wrote[:, read["input_ids"].shape[1] :], strict=True):
            out[i] = BEGIN + tokenizer.decode(one, skip_special_tokens=True)
    return out


def form(said: str | None) -> dict | None:
    """The first JSON object of an answer, or None."""
    try:
        got, _ = json.JSONDecoder().raw_decode((said or "").strip())
    except json.JSONDecodeError:
        return None
    return got if isinstance(got, dict) else None


def same(a, b) -> bool:
    def flat(x):
        return sorted(str(y).lower() for y in x) if isinstance(x, list) else str(x).lower() if isinstance(x, str) else x

    return flat(a) == flat(b)


def score(rows: list[dict], said: list[str | None]) -> dict:
    """How many forms are exactly right, and how many of the single fields."""
    exact, parts, right, given, wanted, broken = [], {}, 0, 0, 0, 0
    for row, one in zip(rows, said, strict=True):
        got, want = form(one), row["plan"]
        broken += got is None
        got = {k: v for k, v in (got or {}).items() if v or k in ("kind", "speech")}
        hits = sum(k in got and same(got[k], v) for k, v in want.items())
        right, given, wanted = right + hits, given + len(got), wanted + len(want)
        exact.append(hits == len(want) == len(got))
        parts.setdefault(row["part"], []).append(exact[-1])
    return {
        "wishes": len(rows), "exact": round(sum(exact) / max(1, len(rows)), 4), "fields_f1": round(2 * right / max(1, given + wanted), 4), "no_form": broken,
        "exact_by_part": {k: [sum(v), len(v)] for k, v in sorted(parts.items())},
    }  # fmt: skip


def answer_all(run: Run, who: str, model, tokenizer, system: str, most: int, keep: float) -> None:
    """The exam's wishes and `val`, written down once."""
    for name in ("exam", "val"):
        file = run.work / f"{who}-{name}.jsonl"
        if file.exists():
            continue
        rows = [{"n": r["n"], "wish": r["text"]} for r in lines(run.work / "exam.jsonl")] if name == "exam" else run.examples("val.jsonl")
        if name == "val" and who == "base":
            rows = rows[: run.plan["base_val"]]  # the untrained model needs the long explanation, so it is slow
        began = time.monotonic()
        said = ask(model, tokenizer, system, rows, most, run.plan["ask_at_once"], run, keep)
        write(file, "".join(json.dumps({"n": r.get("n", r.get("id")), "said": s}, ensure_ascii=False) + "\n" for r, s in zip(rows, said, strict=True)))
        run.say(
            f"{who} asked: {name}", unanswered=sum(s is None for s in said), took=round(time.monotonic() - began), **(score(rows, said) if name == "val" else {"wishes": len(rows)})
        )


# ---- Learning


def portions(p: dict) -> dict:
    """A step learns from `batch` examples. The card holds only `at_a_time` of them, so their sums are added up before the step: the same step, less memory."""
    if p["batch"] % p["at_a_time"]:
        raise SystemExit(f"{p['batch']} examples can't be split into portions of {p['at_a_time']}")
    return {"per_device_train_batch_size": p["at_a_time"], "gradient_accumulation_steps": p["batch"] // p["at_a_time"]}


def steps_that_fit(trainer, rows: list[dict], size: int, at_a_time: int, seconds: float, epochs: float, tries: int) -> tuple[int, float]:
    """Measures a few portions with the trainer's own sum (it counts more than the loss, which takes time), and says how many steps of `size` examples fit.
    The first portion has the longest examples: if they are too much for the card, that shows now and not in the middle of the learning.
    The number is written down, so the training can be repeated.
    With a guess in its place the learning rate would not have come down when the time is over."""
    import torch

    model = trainer.model
    model.train()
    took = []
    longest = sorted(rows, key=lambda r: -len(r["input_ids"]))[:at_a_time]
    for i in range(tries):
        batch = trainer._prepare_inputs(trainer.data_collator([rows[(i * at_a_time + j) % len(rows)] for j in range(at_a_time)] if i else longest))
        began = time.monotonic()
        with trainer.compute_loss_context_manager():
            loss = trainer.compute_loss(model, batch)
        loss.backward()
        model.zero_grad(set_to_none=True)
        if model.device.type == "cuda":
            torch.cuda.synchronize()
        took.append(time.monotonic() - began)
    a_step = statistics.median(took[1:] or took) * size / at_a_time * 1.2  # the optimizer, reading and saving come on top
    return max(1, min(math.ceil(epochs * len(rows) / size), int(seconds / a_step))), a_step


def train(run: Run, model, tokenizer) -> dict:
    import torch
    from datasets import Dataset
    from peft import LoraConfig
    from transformers import TrainerCallback, set_seed
    from trl import SFTConfig, SFTTrainer

    p = run.plan
    rows = [x for r in run.examples("train.jsonl") if (x := lesson(tokenizer, p["system"], r, p["most_tokens"]))]
    checks = [x for r in run.examples("val.jsonl")[: p["val_loss_of"]] if (x := lesson(tokenizer, p["system"], r, p["most_tokens"]))]
    cuda = torch.cuda.is_available()
    bf16 = cuda and torch.cuda.is_bf16_supported(including_emulation=False)
    folder = run.work / "checkpoints"

    class Watch(TrainerCallback):
        """Ends the learning in time for the test, and writes down how it goes."""

        def on_step_end(self, args, state, control, **_):
            if run.left() < p["seconds_for_the_test"]:
                control.should_training_stop = control.should_save = True
            return control

        def on_log(self, args, state, control, logs=None, **_):
            run.say("learning", step=state.global_step, of=state.max_steps, **{k: v for k, v in (logs or {}).items() if k in ("loss", "eval_loss", "learning_rate")})

    settings = SFTConfig(
        output_dir=str(folder), max_steps=1, **portions(p), per_device_eval_batch_size=p["at_a_time"], learning_rate=p["learning_rate"],
        lr_scheduler_type="cosine", warmup_steps=p["warmup_steps"], weight_decay=0.01, max_grad_norm=1.0, logging_steps=p["log_every"], eval_strategy="steps",
        eval_steps=p["save_every"],
        save_strategy="steps", save_steps=p["save_every"], save_total_limit=2, seed=p["seed"], data_seed=p["seed"], fp16=cuda and not bf16, bf16=bf16, use_cpu=not cuda,
        gradient_checkpointing=False, max_length=p["most_tokens"], packing=False, report_to="none", dataloader_num_workers=0, disable_tqdm=True,
    )  # fmt: skip
    lora = LoraConfig(r=p["rank"], lora_alpha=2 * p["rank"], lora_dropout=0.05, target_modules="all-linear", task_type="CAUSAL_LM")
    trainer = SFTTrainer(
        model=model, args=settings, train_dataset=Dataset.from_list(rows), eval_dataset=Dataset.from_list(checks), processing_class=tokenizer, peft_config=lora, callbacks=[Watch()]
    )

    for weight in trainer.model.parameters():
        if weight.requires_grad:
            weight.data = weight.data.float()  # half numbers can't be learned in: the frozen model stays as it is
    chosen = run.work / "steps.json"
    if chosen.exists():
        steps = json.loads(chosen.read_text())
    else:
        room = run.left() - p["seconds_for_the_test"]
        number, a_step = steps_that_fit(trainer, rows, p["batch"], p["at_a_time"], room, p["epochs"], p["measure"])
        if number * p["batch"] < p["least_epochs"] * len(rows):
            raise SystemExit(f"only {number} steps fit into {room:.0f} seconds: too few to learn from, so the card is given back")
        steps = {"steps": number, "seconds_a_step": round(a_step, 3), "tokens_a_second": round(p["batch"] * statistics.mean(len(r["input_ids"]) for r in rows) / a_step)}
        write(chosen, json.dumps(steps))
    trainer.args.max_steps = steps["steps"]
    set_seed(p["seed"])  # measuring has used up some chance
    run.say("learning begins", examples=len(rows), left_out=len(run.examples("train.jsonl")) - len(rows), **steps)
    # A checkpoint counts only if its last file is there
    old = sorted((c for c in folder.glob("checkpoint-*") if (c / "trainer_state.json").exists()), key=lambda c: int(c.name.split("-")[1]))
    trainer.train(resume_from_checkpoint=str(old[-1]) if old else None)
    trainer.save_model(str(run.work / "adapter.new"))
    shutil.rmtree(run.work / "adapter", ignore_errors=True)
    os.replace(run.work / "adapter.new", run.work / "adapter")
    history = [{k: h[k] for k in ("step", "loss", "eval_loss") if k in h} for h in trainer.state.log_history if "loss" in h or "eval_loss" in h]
    done = {**steps, "done": trainer.state.global_step, "epochs": round(trainer.state.global_step * p["batch"] / len(rows), 2), "history": history}
    write(run.work / "learned.json", json.dumps(done))
    shutil.rmtree(folder, ignore_errors=True)
    return done


def main() -> None:
    arguments = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    arguments.add_argument("--work", type=Path, required=True)
    run = Run(arguments.parse_args().work)
    p = run.plan
    if (run.work / "result.json").exists():
        raise SystemExit("This run is finished")
    run.say("starting")

    import peft
    import torch
    import transformers
    import trl
    from transformers import AutoModelForCausalLM, AutoTokenizer

    transformers.set_seed(p["seed"])
    if p.get("threads"):
        torch.set_num_threads(p["threads"])
    cuda = torch.cuda.is_available()
    if p["needs_card"] and not cuda:
        raise SystemExit("There is no card here: nothing is trained on the processor for money")  # a wrong driver must not cost the whole time
    kind = torch.float32 if not cuda else torch.bfloat16 if torch.cuda.is_bf16_supported(including_emulation=False) else torch.float16
    tokenizer = AutoTokenizer.from_pretrained(p["base"], revision=p["revision"], trust_remote_code=False)
    model = AutoModelForCausalLM.from_pretrained(p["base"], revision=p["revision"], dtype=kind, trust_remote_code=False, use_safetensors=True, attn_implementation="sdpa").to(
        "cuda" if cuda else "cpu"
    )
    run.say("model loaded", card=torch.cuda.get_device_name() if cuda else "none", kind=str(kind))

    if (run.work / "learned.json").exists():
        learned = json.loads((run.work / "learned.json").read_text())
        model = peft.PeftModel.from_pretrained(model, str(run.work / "adapter"))
    else:
        learned = train(run, model, tokenizer)
        # Read again from what was saved: the file is what will be used, not what is in memory
        del model
        gc.collect()
        model = AutoModelForCausalLM.from_pretrained(p["base"], revision=p["revision"], dtype=kind, trust_remote_code=False, use_safetensors=True, attn_implementation="sdpa").to(
            "cuda" if cuda else "cpu"
        )
        model = peft.PeftModel.from_pretrained(model, str(run.work / "adapter"))
    run.say("learned", steps=learned["done"], of=learned["steps"])
    answer_all(run, "pupil", model, tokenizer, p["system"], p["most_written"], 20)
    # The untrained model comes last, so that it can never take the time for learning. In a first practice it left one single step
    with model.disable_adapter():
        answer_all(run, "base", model, tokenizer, p["base_system"], p["base_most"], 20)

    val = run.examples("val.jsonl")
    said = [x["said"] for x in lines(run.work / "pupil-val.jsonl")]
    base_said = [x["said"] for x in lines(run.work / "base-val.jsonl")]
    made = [run.work / "adapter" / f for f in ("adapter_config.json", "adapter_model.safetensors")] + [
        run.work / f"{w}-{n}.jsonl" for w in ("base", "pupil") for n in ("exam", "val")
    ]
    result = {
        "run": p["run"], "base": p["base"], "revision": p["revision"], "data": p["data"], "seed": p["seed"],
        "settings": {k: p[k] for k in ("batch", "at_a_time", "learning_rate", "rank", "epochs", "warmup_steps", "most_tokens")},
        "learned": learned, "val": {"pupil": score(val, said), "base": score(val[: len(base_said)], base_said)}, "files": {str(f.relative_to(run.work)): checksum(f) for f in made},
        "seconds": run.times | {"all": round(time.monotonic() - BEGAN)}, "card": torch.cuda.get_device_name() if cuda else "none",
        "most_memory_gb": round(torch.cuda.max_memory_allocated() / 1e9, 1) if cuda else None,
        "versions": {"python": platform.python_version(), "torch": torch.__version__, "transformers": transformers.__version__, "trl": trl.__version__, "peft": peft.__version__},
    }  # fmt: skip
    write(run.work / "result.json", json.dumps(result, indent=1, ensure_ascii=False) + "\n")
    missing = sum(x["said"] is None for w in ("base", "pupil") for n in ("exam", "val") for x in lines(run.work / f"{w}-{n}.jsonl"))
    run.say("done", exact=result["val"]["pupil"]["exact"], unanswered=missing)


if __name__ == "__main__":
    main()
