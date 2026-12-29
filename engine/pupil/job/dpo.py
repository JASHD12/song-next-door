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
"""DPO after the normal training: the pupil answers new wishes, its own mistakes become pairs, and it learns to prefer the right form.

    uv run dpo.py --work /work/<run>

In the folder: run.json, train.py and pairs.py (used from here), sft/ (the adapter of the normal training), ask.jsonl, val.jsonl, fresh.jsonl, exam.jsonl.
Steps, each written down when it is finished: samples.jsonl, pairs.jsonl, one adapter for each of at most two settings, the choice between them on `val`, then
the answers of both versions to `fresh`, and those of the chosen one to the exam. `fresh` is opened after the choice, never before it.
"""

from __future__ import annotations

import argparse
import gc
import json
import math
import os
import platform
import random
import shutil
import statistics
import time
from pathlib import Path

import train as base
from pairs import LEAST, form, meaning, pairs
from train import BEGIN, Run, checksum, lines, write


def right(row: dict, said: str | None) -> bool:
    return meaning(row["plan"]) == meaning(form(said))


def sample(run: Run, model, tokenizer, rows: list[dict]) -> dict[str, list[str]]:
    """Several answers to each wish, at some temperature, until the time for it is over. The wishes come in the order of a dice, so any part of them is fair."""
    import torch

    p, file = run.plan, run.work / "samples.jsonl"
    done = {x["id"]: x["said"] for x in lines(file)} if file.exists() else {}
    rows = random.Random(p["seed"]).sample(rows, len(rows))
    until, tokenizer.padding_side = time.monotonic() + p["sample_minutes"] * 60, "left"
    model.eval()
    if not (run.work / "sampled").exists():
        for at in range(0, len(rows), p["sample_at_once"]):
            some = [r for r in rows[at : at + p["sample_at_once"]] if r["id"] not in done]
            if not some:
                continue
            if time.monotonic() > until:
                break
            torch.manual_seed(p["seed"] + at)  # so that going on gives the same as never having stopped
            texts = [base.prompt(tokenizer, p["system"], r) + BEGIN for r in some]
            read = tokenizer(texts, return_tensors="pt", padding=True, add_special_tokens=False).to(model.device)
            with torch.inference_mode():
                wrote = model.generate(
                    **read,
                    max_new_tokens=p["most_written"],
                    do_sample=True,
                    temperature=p["temperature"],
                    top_p=0.95,
                    top_k=None,
                    num_return_sequences=p["samples"],
                    pad_token_id=tokenizer.pad_token_id,
                )
            said = [BEGIN + t for t in tokenizer.batch_decode(wrote[:, read["input_ids"].shape[1] :], skip_special_tokens=True)]
            done |= {r["id"]: said[i * p["samples"] : (i + 1) * p["samples"]] for i, r in enumerate(some)}
            write(file, "".join(json.dumps({"id": i, "said": s}, ensure_ascii=False) + "\n" for i, s in done.items()))
        (run.work / "sampled").touch()
    run.say("sampled", wishes=len(done), of=len(rows))
    return done


def load(run: Run, kind, cuda: bool, adapter: str, learn: bool = False):
    import peft
    from transformers import AutoModelForCausalLM

    p = run.plan
    model = AutoModelForCausalLM.from_pretrained(p["base"], revision=p["revision"], dtype=kind, trust_remote_code=False, use_safetensors=True, attn_implementation="sdpa")
    return peft.PeftModel.from_pretrained(model.to("cuda" if cuda else "cpu"), str(run.work / adapter), is_trainable=learn)


def learn(run: Run, name: str, setting: dict, model, tokenizer, made: list[dict], wishes: dict[str, dict], until: float) -> dict:
    import torch
    from datasets import Dataset
    from transformers import TrainerCallback
    from trl import DPOConfig, DPOTrainer

    p, cuda = run.plan, torch.cuda.is_available()
    bf16 = cuda and torch.cuda.is_bf16_supported(including_emulation=False)
    rows = [{"prompt": base.prompt(tokenizer, p["system"], wishes[x["id"]]), "chosen": x["chosen"], "rejected": x["rejected"]} for x in made]
    for weight in model.parameters():
        if weight.requires_grad:
            weight.data = weight.data.float()
    folder = run.work / f"checkpoints-{name}"

    class Watch(TrainerCallback):
        def on_step_end(self, args, state, control, **_):
            if time.monotonic() > until:
                control.should_training_stop = control.should_save = True
            return control

        def on_log(self, args, state, control, logs=None, **_):
            run.say(
                f"learning {name}", step=state.global_step, of=state.max_steps, **{k: v for k, v in (logs or {}).items() if k in ("loss", "rewards/margins", "rewards/accuracies")}
            )

    settings = DPOConfig(
        output_dir=str(folder), max_steps=1, **base.portions(p), learning_rate=setting["learning_rate"], beta=setting["beta"],
        lr_scheduler_type="cosine", warmup_steps=p["warmup_steps"],
        max_grad_norm=1.0, logging_steps=p["log_every"], save_strategy="steps", save_steps=p["save_every"], save_total_limit=1, seed=p["seed"], data_seed=p["seed"],
        fp16=cuda and not bf16, bf16=bf16, use_cpu=not cuda,
        gradient_checkpointing=False, max_length=p["most_tokens"], report_to="none", disable_tqdm=True,
    )  # fmt: skip
    tokenizer.padding_side = "left"
    # The trainer copies the adapter as it is now and holds the copy still: the pupil is compared with itself before DPO, not with the untrained model
    trainer = DPOTrainer(model=model, args=settings, train_dataset=Dataset.from_list(rows), processing_class=tokenizer, callbacks=[Watch()])
    if "ref" not in trainer.model.peft_config:
        raise SystemExit("there is no copy of the first adapter to compare with")
    chosen = run.work / f"steps-{name}.json"
    if chosen.exists():
        steps = json.loads(chosen.read_text())
    else:
        took, some = [], p["at_a_time"]
        longest = sorted(range(len(rows)), key=lambda n: -sum(len(x) for x in rows[n].values()))[:some]  # first, so that too little memory shows now
        for i in range(p["measure"]):
            batch = trainer._prepare_inputs(trainer.data_collator([trainer.train_dataset[n] for n in ([(i * some + j) % len(rows) for j in range(some)] if i else longest)]))
            began = time.monotonic()
            with trainer.compute_loss_context_manager():
                loss = trainer.compute_loss(trainer.model, batch)
            loss.backward()
            trainer.model.zero_grad(set_to_none=True)
            if cuda:
                torch.cuda.synchronize()
            took.append(time.monotonic() - began)
        a_step = statistics.median(took[1:] or took) * p["batch"] / some * 1.2
        whole, fit = math.ceil(p["epochs"] * len(rows) / p["batch"]), int((until - time.monotonic()) / a_step)
        if fit * p["batch"] < p["least_epochs"] * len(rows):
            raise SystemExit(f"only {fit} of {whole} steps fit into the time: too few to learn from")
        steps = {"steps": min(whole, fit), "seconds_a_step": round(a_step, 3)}
        write(chosen, json.dumps(steps))
    trainer.args.max_steps = steps["steps"]
    old = sorted((c for c in folder.glob("checkpoint-*") if (c / "trainer_state.json").exists()), key=lambda c: int(c.name.split("-")[1]))
    trainer.train(resume_from_checkpoint=str(old[-1]) if old else None)
    new = run.work / f"{name}.new"
    trainer.model.save_pretrained(str(new), selected_adapters=["default"])  # not the copy
    shutil.rmtree(run.work / name, ignore_errors=True)
    os.replace(new, run.work / name)
    shutil.rmtree(folder, ignore_errors=True)
    history = [{k: h[k] for k in ("step", "loss", "rewards/margins", "rewards/accuracies") if k in h} for h in trainer.state.log_history if "loss" in h]
    done = {**setting, **steps, "done": trainer.state.global_step, "history": history}
    write(run.work / f"learned-{name}.json", json.dumps(done))
    return done


def answers(run: Run, who: str, what: str, model, tokenizer, rows: list[dict], system: str = "", most: int = 0) -> list[str | None]:
    file = run.work / f"{who}-{what}.jsonl"
    if not file.exists():
        said = base.ask(model, tokenizer, system or run.plan["system"], rows, most or run.plan["most_written"], run.plan["ask_at_once"], run, 20)
        write(file, "".join(json.dumps({"n": r["id"], "said": s}, ensure_ascii=False) + "\n" for r, s in zip(rows, said, strict=True)))
        run.say(f"{who} asked: {what}", wishes=len(rows), unanswered=sum(s is None for s in said))
    return [x["said"] for x in lines(file)]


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

    transformers.set_seed(p["seed"])
    if p.get("threads"):
        torch.set_num_threads(p["threads"])
    cuda = torch.cuda.is_available()
    if p["needs_card"] and not cuda:
        raise SystemExit("There is no card here: nothing is trained on the processor for money")
    kind = torch.float32 if not cuda else torch.bfloat16 if torch.cuda.is_bf16_supported(including_emulation=False) else torch.float16
    tokenizer = transformers.AutoTokenizer.from_pretrained(p["base"], revision=p["revision"], trust_remote_code=False)
    model = load(run, kind, cuda, "sft")
    run.say("model loaded", card=torch.cuda.get_device_name() if cuda else "none", kind=str(kind))

    asked = {r["id"]: r for r in lines(run.work / "ask.jsonl")}
    made, count = pairs(list(asked.values()), sample(run, model, tokenizer, list(asked.values())), p["seed"])
    write(run.work / "pairs.jsonl", "".join(json.dumps(x, ensure_ascii=False) + "\n" for x in made))
    write(run.work / "pairs.json", json.dumps(count, indent=1, ensure_ascii=False) + "\n")
    run.say("pairs", **count)
    val = lines(run.work / "val.jsonl")
    on_val = {"sft": answers(run, "sft", "val", model, tokenizer, val)}
    if len(made) < p.get("least_pairs", LEAST):
        raise SystemExit(f"only {len(made)} pairs: the pupil makes too few mistakes to learn from. Nothing was trained")

    learned = {}
    for i, setting in enumerate(p["settings"][:2]):
        name = f"dpo{i + 1}"
        if (run.work / f"learned-{name}.json").exists():
            learned[name] = json.loads((run.work / f"learned-{name}.json").read_text())
        else:
            del model
            gc.collect()
            model = load(run, kind, cuda, "sft", learn=True)
            room = (run.left() - p["seconds_for_the_test"]) / (len(p["settings"][:2]) - i)
            learned[name] = learn(run, name, setting, model, tokenizer, made, asked, time.monotonic() + room)
        del model
        gc.collect()
        if cuda:
            torch.cuda.empty_cache()
        model = load(run, kind, cuda, name)
        on_val[name] = answers(run, name, "val", model, tokenizer, val)
    on_val = {who: sum(right(r, s) for r, s in zip(val, said, strict=True)) for who, said in on_val.items()}
    best = max(learned, key=lambda n: on_val[n])  # equal: the first one, which has the values of the documentation
    write(run.work / "choice.json", json.dumps({"chosen": best, "right_on_val": on_val, "of": len(val)}))
    run.say("chosen", which=best, right_on_val=on_val)

    # From here on nothing is decided any more
    exam = [{"id": r["n"], "wish": r["text"]} for r in lines(run.work / "exam.jsonl")]
    fresh = lines(run.work / "fresh.jsonl")
    for who in (best, "sft"):
        del model
        gc.collect()
        model = load(run, kind, cuda, who)
        said = answers(run, "dpo" if who == best else "sft", "fresh", model, tokenizer, fresh)
        run.say(f"{who} on fresh", right=sum(right(r, s) for r, s in zip(fresh, said, strict=True)), of=len(fresh))
        if who == best:
            answers(run, "dpo", "exam", model, tokenizer, exam)
    with model.disable_adapter():
        answers(run, "base", "fresh", model, tokenizer, fresh[: p["base_fresh"]], p["base_system"], p["base_most"])

    made_files = [run.work / best / f for f in ("adapter_config.json", "adapter_model.safetensors")] + [
        run.work / f"{w}.jsonl" for w in ("samples", "pairs", "dpo-fresh", "sft-fresh", "dpo-exam", "base-fresh", *(f"{n}-val" for n in ("sft", *learned)))
    ]
    result = {
        "run": p["run"], "kind": "dpo", "base": p["base"], "revision": p["revision"], "data": p["data"], "from": p["from"], "seed": p["seed"], "adapter": best,
        "learned": learned, "pairs": count,
        "val": on_val, "files": {str(f.relative_to(run.work)): checksum(f) for f in made_files}, "seconds": run.times | {"all": round(time.monotonic() - base.BEGAN)},
        "card": torch.cuda.get_device_name() if cuda else "none",
        "versions": {"python": platform.python_version(), "torch": torch.__version__, "transformers": transformers.__version__, "trl": trl.__version__, "peft": peft.__version__},
    }  # fmt: skip
    write(run.work / "result.json", json.dumps(result, indent=1, ensure_ascii=False) + "\n")
    run.say("done")


if __name__ == "__main__":
    main()
