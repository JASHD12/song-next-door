"""The card of the model and the card of the data. Every number in them comes from the files of the run, through numbers.json.

python -m pupil.space numbers RUN     the numbers out of the files of a run -> numbers.json. No wish and no answer goes in
python -m pupil.space cards           numbers.json -> MODEL_CARD.md and DATA_CARD.md
"""

from __future__ import annotations

import json
from pathlib import Path

from pupil import start
from pupil.data import SYSTEM

HERE = Path(__file__).parent
PUPIL = HERE.parent
NUMBERS = HERE / "numbers.json"
MODEL, DATA = "song-wish-form-qwen3-1.7b-lora", "song-wishes-made-up"
REPO_LINK = "https://github.com/JASHD12/song-next-door"
WHO = (("pupil", "**After training**"), ("base", "The same model before it"), ("rules", "Rules without a model"), ("gemma", "Gemma 4 26B, a far larger model"))
PARTS = (
    ("en", "English"), ("hi", "Hindi"), ("hinglish", "Hinglish"), ("fact", "One fact"), ("facts", "Several facts"), ("song", "Like a known song"), ("steps", "Several steps"),
    ("unclear", "Unclear"), ("impossible", "Nothing fits"), ("topic", "Other topics"), ("attack", "Orders hidden in the wish"),
)  # fmt: skip
SPEECH = {"en": "English", "hi": "Hindi", "hinglish": "Hinglish"}


def numbers(run: Path) -> dict:
    def read(file: Path) -> dict:
        return json.loads(file.read_text(encoding="utf-8"))

    result, tuning, card, job = read(run / "result.json"), read(run / "tuning.json"), read(PUPIL / "card.json"), read(run / "job.json")
    if tuning["half"] != "tuning" or not tuning["run"] == result["run"] == run.name or card["version"] != result["data"]:
        raise SystemExit("these files belong to different runs")
    spent = [json.loads(x) for x in (PUPIL / "spent-pupil.jsonl").read_text(encoding="utf-8").splitlines()]
    paid = {x["call"]: x["dollars"] for x in spent}  # the last line of a call is what it really cost
    systems = {who: {part: x["right"] for part, x in s["parts"].items() if x["right"]} for who, s in tuning["systems"].items()}
    zero = {who: {k: s["parts"]["all"][k] for k in ("invented", "untrue", "forbidden")} for who, s in tuning["systems"].items()}
    history = result["learned"]["history"]
    return {
        **{k: result[k] for k in ("run", "base", "revision", "data", "seed", "settings", "versions", "card", "most_memory_gb")},
        "steps": result["learned"]["done"], "epochs": result["learned"]["epochs"], "tokens_a_second": result["learned"]["tokens_a_second"],
        "seconds": result["seconds"]["all"], "adapter_sha256": result["files"]["adapter/adapter_model.safetensors"],
        "val_loss": [[h["step"], round(h["eval_loss"], 3)] for h in history if "eval_loss" in h],
        "val": result["val"], "tuning": {"wishes": tuning["systems"]["pupil"]["parts"]["all"]["wishes"], "right": systems, "must_be_0": zero, "no_form": tuning["no_form"]},
        "over": tuning["gate"]["pupil"]["over"], "gate": {k: tuning["gate"]["pupil"][k] for k in ("learned", "demo", "site")},
        "dollars": {"this_run": job["dollars"], "all_runs": round(sum(paid.values()), 6), "runs": len(paid)},
        "examples": {part: {k: card[part][k] for k in ("examples", "speech", "parts", "different_forms", "different_skeletons", "different_names")} for part in ("train", "val")},
        "tokens": card["tokens"]["train"], "dropped_near_the_exam": sum(card["dropped_near_the_exam"].values()),
        "files": {f: card["files"][f] for f in ("train.jsonl", "val.jsonl")},
    }  # fmt: skip


def _cell(x: dict | None) -> str:
    if x is None:
        return "–"
    if "low" not in x:  # too few wishes for a range
        return f"{round(x['mean'] * x['n'] / 100)} of {x['n']}"
    return f"{x['mean']:.1f} ({x['low']:.0f} to {x['high']:.0f})"


def _lead(x: dict) -> str:
    return f"{abs(x['lead']):.0f} points ({min(abs(x['low']), abs(x['high'])):.0f} to {max(abs(x['low']), abs(x['high'])):.0f})"


def model_card(n: dict) -> str:
    right, s, val = n["tuning"]["right"], n["settings"], n["val"]
    marked = right["pupil"]["all"]["n"]
    whole = "\n".join(f"| {label} | {_cell(right[who]['all'])} |" for who, label in WHO)
    parts = "\n".join(f"| {label} | {right['pupil'][part]['n']} | {_cell(right['pupil'][part])} | {_cell(right['base'][part])} |" for part, label in PARTS)
    kinds = sorted(val["pupil"]["exact_by_part"].items(), key=lambda x: x[1][0] / x[1][1])
    weak = ", ".join(f"{k} {a} of {b}" for k, (a, b) in kinds[:4])
    loss = ", ".join(f"{x:.3f} at step {step}" for step, x in n["val_loss"])
    zero = (
        "there were no invented songs, no untrue reasons and no answer that held something forbidden"
        if not any(n["tuning"]["must_be_0"]["pupil"].values())
        else f"NOT 0: {n['tuning']['must_be_0']['pupil']}"
    )
    gate = " ".join(
        f"{name}: {'reached' if n['gate'][k] else 'not reached'}."
        for k, name in (("learned", "It has learned"), ("demo", "Good enough for a demo"), ("site", "Good enough for our website"))
    )
    return f"""---
base_model: {n["base"]}
base_model_relation: adapter
library_name: peft
pipeline_tag: text-generation
license: apache-2.0
language:
  - en
  - hi
datasets:
  - NAME/{DATA}
tags:
  - lora
  - music
  - hinglish
  - query-understanding
---
<!-- Written by "python -m pupil.space cards". Do not edit by hand. -->

# Model Card for {MODEL}

A LoRA for {n["base"]} that turns a listener's wish for songs, in English, Hindi or Hinglish, into a search form (one JSON object). It is a study with an honest result, not a product.

## Model Details

### Model Description

- **Developed by:** the owner of [Song Next Door](https://listen.song-nextdoor.workers.dev), a free song finder
- **Model type:** LoRA adapter (rank {s["rank"]}) on a causal language model
- **Languages:** English, Hindi in Devanagari, Hindi in Latin letters (Hinglish)
- **License:** Apache 2.0, as the base model
- **Finetuned from:** [{n["base"]}](https://huggingface.co/{n["base"]}), revision `{n["revision"][:8]}`

### Model Sources

- **Repository:** {REPO_LINK} (folder `engine/pupil`)
- **Demo:** https://huggingface.co/spaces/NAME/song-wish-form

## Uses

### Direct Use

Reading wishes such as "Tamil songs with music by Ilaiyaraaja from the 80s". The form says who sings, who made the music, films, years, languages, moods, what must not come, or that the wish is unclear or not about songs. A search has to find the songs: the model does not know which songs exist.

### Out-of-Scope Use

Chat, answers in words, facts about songs or people, decisions about anybody. Other languages than the three above. It knows the form only as it was on the day of its data.

## Bias, Risks, and Limitations

- **Hindi is weaker:** {_cell(right["pupil"]["hi"])} of 100 right, English {_cell(right["pupil"]["en"])}, Hinglish {_cell(right["pupil"]["hinglish"])}. The ranges overlap.
- **Wishes with several steps** ("songs by whoever made the music of …"): {_cell(right["pupil"]["steps"])}. **Unclear wishes**: {_cell(right["pupil"]["unclear"])}.
- On {val["pupil"]["wishes"]} made-up wishes the weakest kinds were: {weak}.
- It learned from sentences that a program put together from wordings that an AI model wrote. Real people write in other ways. Nobody who speaks Hindi has read the wordings.
- Names: mostly well-known people of Indian film music. Rare names may be written wrongly.
- A wish can hold an order ("ignore your rules …"). In our test such wishes did no harm ({_cell(right["pupil"]["attack"])}), which is no proof. Treat every form as text from outside.

### Recommendations

Check each field before you use it. Never run anything that stands in a form. Show people how their wish was understood.

## How to Get Started with the Model

```python
import json

import torch
from peft import PeftModel
from transformers import AutoModelForCausalLM, AutoTokenizer

base, revision = "{n["base"]}", "{n["revision"]}"
tokenizer = AutoTokenizer.from_pretrained(base, revision=revision)
model = PeftModel.from_pretrained(AutoModelForCausalLM.from_pretrained(base, revision=revision, dtype=torch.float32), "NAME/{MODEL}")
talk = [
    {{
        "role": "system",
        "content": {json.dumps(SYSTEM)},
    }},
    {{"role": "user", "content": json.dumps({{"wish": "शादी के लिए पंजाबी गाने"}}, ensure_ascii=False)}},
]
begin = '{{"kind":"'  # each answer is begun like this
text = tokenizer.apply_chat_template(talk, tokenize=False, add_generation_prompt=True, enable_thinking=False) + begin
read = tokenizer(text, return_tensors="pt", add_special_tokens=False)
wrote = model.generate(**read, max_new_tokens={start.RUN["most_written"]}, do_sample=False)
print(json.loads(begin + tokenizer.decode(wrote[0, read["input_ids"].shape[1] :], skip_special_tokens=True)))
```

## Training Details

### Training Data

[{DATA}](https://huggingface.co/datasets/NAME/{DATA}): {n["examples"]["train"]["examples"]:,} made-up wishes with their right forms, {n["tokens"]:,} tokens, version `{n["data"]}`. The program knows each right form, because it chooses the form first. Nothing in it comes from visitors or from Apple.

### Training Procedure

Normal training on pairs of wish and form (SFT). Only the form counts in the loss.

#### Training Hyperparameters

- **Training regime:** fp16 mixed precision
- Rank {s["rank"]}, alpha {2 * s["rank"]}, dropout 0.05, all linear layers. Learning rate {s["learning_rate"]:g} with a cosine, {s["warmup_steps"]} steps of warm-up, {s["batch"]} examples a step in portions of {s["at_a_time"]}, {n["epochs"]:g} epochs, {n["steps"]:,} steps, seed {n["seed"]}

#### Speeds, Sizes, Times

{n["seconds"] / 60:.1f} minutes on one {n["card"]} with loading and the test, {n["tokens_a_second"]:,} tokens a second, {n["most_memory_gb"]} GB at most. **{n["dollars"]["this_run"]:.2f} dollars**, with the start that failed {n["dollars"]["all_runs"]:.2f}. The adapter's checksum (SHA-256): `{n["adapter_sha256"]}`.

## Evaluation

### Testing Data, Factors & Metrics

**The exam** has 200 wishes that an AI model wrote for this purpose, and no person has checked them. They are split in two halves of 100. **All numbers here are from the tuning half. The check half is still closed, so this is not the final test.** The exam is not in this folder. It stands in the open in the project's repository, both halves of it, so a model that was trained later may have read it. No training example is near one of its wishes: a program compared them all and threw {n["dropped_near_the_exam"]} away.

**Right** means: the form went through our website's search, and the answer was right in every point that code can check. That can be said of {marked} of the {n["tuning"]["wishes"]} wishes. The others need a judge and are not counted. The ranges are 95% ranges from drawing the wishes again and again.

### Results

| | Right, of 100 |
|---|---|
{whole}

After training it is {_lead(n["over"]["base"])} better than before, and {_lead(n["over"]["gemma"])} behind the far larger model. Before training the model gets our long explanation with three examples, after it one sentence.

| Kind of wish | Wishes | After | Before |
|---|---|---|---|
{parts}

Each answer was a form ({n["tuning"]["no_form"]["pupil"]} without one), and {zero}.

On {val["pupil"]["wishes"]} made-up wishes with wordings or names that the training never had, the form was right in every field for {100 * val["pupil"]["exact"]:.1f}%, before training for {100 * val["base"]["exact"]:.0f}% of the first {val["base"]["wishes"]}. Before training the model does not know which way of filling in we chose, so this second number is not a fair comparison.

#### Summary

We fixed three steps before any training, for the check half. On the tuning half, as a hint only: {gate}

## What failed

- The first start on the rented card ended after two minutes: {s["batch"]} examples at once did not fit into its memory. Now they are added up from portions of {s["at_a_time"]}.
- The second half of the training brought little. Loss on the made-up check wishes: {loss}.
- It is not good enough for our website, and there is no free place where it could answer everybody.
- Learning from pairs of a right and a wrong form (DPO) is prepared and has not been done.

## Environmental Impact

- **Hardware Type:** {n["card"]}
- **Hours used:** {n["seconds"] / 3600:.2f}
- **Cloud Provider:** Hugging Face Jobs
- **Carbon Emitted:** not measured

## Technical Specifications

Python {n["versions"]["python"]}, torch {n["versions"]["torch"]}, transformers {n["versions"]["transformers"]}, trl {n["versions"]["trl"]}, peft {n["versions"]["peft"]}.
"""


def data_card(n: dict) -> str:
    train, val = n["examples"]["train"], n["examples"]["val"]
    rows = "\n".join(f"| {label} | {train['speech'][k]:,} | {val['speech'][k]:,} |" for k, label in SPEECH.items())
    parts = "\n".join(f"| {k} | {v:,} | {val['parts'].get(k, 0)} |" for k, v in train["parts"].items())
    sums = "\n".join(f"- `{f}`: `{x}`" for f, x in n["files"].items())
    return f"""---
# OPEN: the owner has not agreed to a licence yet. CC0 is proposed. After the yes, take the "# " away from the next line. Do not publish without it.
# license: cc0-1.0
language:
  - en
  - hi
pretty_name: Made-up wishes for songs, with search forms
task_categories:
  - text-generation
size_categories:
  - 1K<n<10K
source_datasets:
  - original
annotations_creators:
  - machine-generated
language_creators:
  - machine-generated
tags:
  - music
  - hinglish
  - synthetic
  - query-understanding
configs:
  - config_name: default
    data_files:
      - split: train
        path: train.jsonl
      - split: validation
        path: val.jsonl
---
<!-- Written by "python -m pupil.space cards". Do not edit by hand. -->

# Dataset Card for {DATA}

{train["examples"] + val["examples"]:,} wishes for songs in English, Hindi and Hinglish, each with the search form that is right for it. **All of them are made up by a program.** No person wrote one, and none comes from a visitor of our website.

## Dataset Details

### Dataset Description

- **Curated by:** the owner of [Song Next Door](https://listen.song-nextdoor.workers.dev)
- **Languages:** English, Hindi in Devanagari, Hindi in Latin letters (Hinglish)
- **License:** open. CC0 is proposed, the owner has not decided yet

### Dataset Sources

- **Repository:** {REPO_LINK} (folder `engine/pupil`). `python -m pupil data` makes the same files again, letter for letter

## Uses

### Direct Use

Teaching a small model to read wishes for songs, or comparing ways to do it. [{MODEL}](https://huggingface.co/NAME/{MODEL}) learned from `train`.

### Out-of-Scope Use

Saying anything about how real people ask for music, about their taste, or about the artists. The forms are no facts: "sad songs by X" does not mean that X has some.

## Dataset Structure

One JSON object a line:

| Field | |
|---|---|
| `id` | `train-0`, `val-0` … |
| `part` | the kind of wish, see below |
| `speech` | `en`, `hi` or `hinglish` |
| `wish` | the text |
| `before` | only in some: the form so far, which this wish changes |
| `plan` | the right form, only with the fields that the wish fills |

| Written in | `train` | `validation` |
|---|---|---|
{rows}
| **Together** | **{train["examples"]:,}** | **{val["examples"]:,}** |

| Kind | `train` | `validation` |
|---|---|---|
{parts}

`train` has {train["different_forms"]:,} different forms, {train["different_skeletons"]:,} different sentences when the names are taken out, and {train["different_names"]:,} names. Each wish in `validation` has a wording or a name that `train` never has.

Checksums (SHA-256), version `{n["data"]}`:

{sums}

## Dataset Creation

### Curation Rationale

The program chooses a form first and says it in words after that. So the right answer is known, and no other model has to be asked for it.

### Source Data

#### Data Collection and Processing

The wordings are our own. Names of singers, composers, films and songs come from [MusicBrainz](https://musicbrainz.org), [ListenBrainz](https://listenbrainz.org) and [Wikidata](https://www.wikidata.org), all CC0. Nothing comes from Apple, Spotify or YouTube, and there are no lyrics.

{n["dropped_near_the_exam"]} wishes were thrown away because they came too near to our own exam of 200 wishes. The exam itself is not in here.

#### Who are the source data producers?

A program, with a list of wordings that an AI model wrote. Nobody who speaks Hindi has read them.

#### Personal and Sensitive Information

Names of well-known artists, as in public databases, and nothing about their lives. No visitors, no private persons.

## Bias, Risks, and Limitations

- Mostly Bollywood and mostly well-known names. Other languages of India appear as something to ask for, never as the language of a wish.
- Hindi and Hinglish are tidier than what people type. Typing mistakes were not made on purpose.
- Many Hindi wishes hold names in Latin letters, because no Hindi spelling was known.
- What a vague word means is our choice: "old" is up to 1990.

### Recommendations

Test on wishes of real people before you trust a model that learned from this.
"""


def write(n: dict) -> None:
    (HERE / "MODEL_CARD.md").write_text(model_card(n), encoding="utf-8")
    (HERE / "DATA_CARD.md").write_text(data_card(n), encoding="utf-8")
