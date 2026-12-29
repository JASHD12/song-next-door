# The pupil

A small open model that turns a wish ("sad songs by Kavita Seth from the 90s") into the site's search form. Our own code makes its lessons. The big model that answers today is never its teacher.

**29 December 2026: the first start ended after 114 seconds (2 cents).** 16 examples at once need about 19 GB beside the weights, the card has 15. Measured with the real shape of the model: 7.45 MB a token. Now a step of 16 is added up from 4 portions of 4, which is the same step, and the longest examples are tried first.

**Trained on 29 December 2026** (run 20261229-1243, 2 epochs, 1,125 steps, 29.5 minutes on a T4, 8.6 GB, 0.21 dollars; `results/`). On the tuning half, 77 wishes that code can mark:

| | Right | Range |
|---|---|---|
| Gemma 4 26B (the big model of the assistant) | 96.1 | 91 to 100 |
| **The pupil after training** | **85.7** | 78 to 94 |
| The same model before it | 45.5 | 34 to 57 |
| Rules without a model | 33.8 | 23 to 44 |

The lead over the untrained model is 40 points (29 to 53). It is 10 points behind the big one (1 to 20). By language: English 88.5, Hinglish 92.0, Hindi 76.9. Weak: wishes with several steps (5 of 9) and unclear ones (4 of 7). No answer without a form, nothing invented. **This is not the final test:** the check half stays closed until DPO is done, so that all versions are looked at together, once.

Before that, on 25 December: Data, scripts, test and gate are ready. A practice with a much smaller model (SmolLM2-135M) ran on the processor, which proves the way through the code and nothing about quality.

**A public demo is prepared, not online:** `space/` ([README](space/README.md)), with a page, a model card and a data card. The owner decides.

## The base model

[Qwen3-1.7B](https://huggingface.co/Qwen/Qwen3-1.7B), Apache 2.0, revision `70d244cc`. Trained with LoRA, so what we make is one small file on top of it.

| Other | Why not |
| --- | --- |
| Qwen3.5-2B | without extra kernels its linear attention falls back to slow Python loops |
| Gemma 4 E2B | 5.1 billion parameters: over our limit of 4 |
| SmolLM3, Granite | their lists of languages have no Hindi |
| Llama, Gemma 3, sarvam-1 | licences with conditions of their own, not Apache 2.0 or MIT |

How well it reads Hindi and Hinglish before training is **not checked**. The test asks the untrained model too, so we will see it.

**Where could it run for free?** Honestly: nowhere that a site for everybody could count on.
- Cloudflare Workers AI takes our own LoRA only on four models, none of them with 1–4 billion parameters and Apache 2.0 or MIT ([read 24 December 2026](https://developers.cloudflare.com/workers-ai/features/fine-tunes/loras/)).
- [ZeroGPU](https://huggingface.co/docs/hub/spaces-zerogpu) at Hugging Face gives a visitor 5 minutes a day with a free account there, 2 without. Good for a demo.
- In the visitor's browser it would be a download of about 1.1–1.4 GB. That is an estimate.

So the aim is an experiment with an honest result and maybe a demo, not a saving on the site.

## The data

    python -m pupil hindi      names in Hindi letters from Wikidata, slowly
    python -m pupil facts --world …/songs.jsonl
    python -m pupil data
    python -m pupil leak       must say "none"
    uv run --with tokenizers==0.23.3 python -m pupil count

The code picks a form first and says it in words after that, so every right answer is known. Names, films and titles come from MusicBrainz, ListenBrainz and Wikidata (CC0). There is nothing in it from visitors, from Apple, or from the kept answers of big models.

| | wishes | English / Hindi / Hinglish | different forms | different sentences without the names | names | tokens |
| --- | --- | --- | --- | --- | --- | --- |
| `train` | 9,000 | 3,151 / 2,947 / 2,902 | 6,910 | 7,757 | 3,399 | 1,082,790 |
| `val` | 300 | 104 / 99 / 97 | 277 | 297 | 269 | 36,812 |
| `ask` | 4,000 | 1,396 / 1,310 / 1,294 | 3,220 | 3,580 | 2,099 | 482,900 |
| `fresh` | 1,000 | 353 / 326 / 321 | 840 | 927 | 402 | 123,625 |

Data version `076a4a0e09`. Left out because they came too near to the exam: 140. Hindi spelling is known for 281 of 1,400 singers, 128 of 494 composers and 642 of 1,500 films: Wikidata was asked for the most frequent 2,062 of 5,758 names, more did not fit into 40 minutes. The other names stand in Latin letters inside Hindi wishes.

- `train`: what the normal training learns.
- `val`: each wish has a wording or a name that `train` never has. For watching the training, and for choosing between two settings of DPO.
- `ask`: like `train`. The trained pupil answers them, and its mistakes become the pairs for DPO.
- `fresh`: judges DPO. A second book of wordings (`wording_fresh.py`) and names that no other file has. Same kinds of forms, and written by the same author: it shows less than wishes of real people would.

**The wall to the exam.** `leak.py` compares each example with all 200 golden wishes: same text, same letters, same words, same content words in another order, one inside the other. Hindi and Latin letters are compared by sound. The code compares, and prints only counts. `tests/test_pupil.py` repeats it, and listens which files the making of data opens.

The checksums in `card.json` were committed before any training. Whoever makes the data again must get the same ones: a test does it.

## The gate, fixed before any training

On the 74 wishes of the check half that code can mark, through the site's own code, as in the contest of the big models:

1. **It has learned**: at least 10 points of 100 better than the untrained model, and the whole 95% range of the difference is above 0, against the untrained model and against the rules.
2. **Good enough for a demo**: also 70 of 100 right, 55 in each of the three languages, at most 2% answers without a form, and 0 in all that must be 0.
3. **Good enough for the site**: also the lower end of the range against Gemma 4 26B not under −5, and 80 of 100 in each language. Even then it needs a place to run.

With 74 wishes the ranges are wide. "Not proven" is a likely answer, and it counts as no.

    python -m pupil test runs/RUN                          the tuning half, as often as needed
    python -m pupil test runs/RUN --half check --why "…"   once. It is written into evals/looks.tsv

If DPO will follow, wait with the check half: then all versions are looked at together, once.

## DPO with a checker (January at the earliest)

Not "RLHF": no person judges. The trained pupil answers the 4,000 `ask` wishes, 4 times each, with some chance in it. `pairs.py` puts the right form against the wrong ones that it wrote itself. Forms that mean the same are dropped, a wish gives at most 2 pairs, no kind of mistake is more than a quarter, no language more than two fifths. With fewer than 500 pairs the run stops and gives the card back.
Then `job/dpo.py` goes on with the adapter of the normal training and compares it with a frozen copy of itself. Two settings (beta 0.1, learning rate 1e-5 and 3e-5). `val` chooses, then `fresh` is opened.

**Gate:** on the 1,000 `fresh` wishes, DPO minus normal training: the whole 95% range above 0, and not more answers without a form. After that the check half once, for untrained, normal, and normal with DPO together.

    python -m pupil start --after RUN --bucket NAME/song-next-door-lab     locked: label.APPROVED["pupil-dpo"] is 0
    python -m pupil fetch DPORUN
    python -m pupil fresh runs/DPORUN
    python -m pupil test runs/RUN --half check --dpo runs/DPORUN --why "…"

## What it costs

A T4 small at Hugging Face Jobs costs 0.40 dollars an hour, paid by the minute ([price list](https://huggingface.co/docs/hub/jobs-pricing)). The time limit is the limit of the money. `start` reads the price of the day first and stops if it is higher.

| | speed | time | dollars |
| --- | --- | --- | --- |
| normal training, at most | the limit | 50 min | **0.34** |
| slow | 700 tokens a second, 1.1 rounds | 45 min | 0.30 |
| likely | 1,500, 2 rounds | 38 min | 0.26 |
| fast | 2,200, 2 rounds | 28 min | 0.19 |
| DPO, at most | the limit | 72 min | **0.48** |
| DPO, likely, with 2,000 pairs | 900 written, 1,500 read | 42 min | 0.28 |

One round through `train` is 1,082,790 tokens. At 1,500 a second that is 12 minutes, two rounds 24, and 14 minutes for installing, loading and the test: 38 minutes × 0.40 / 60 = 0.26 dollars.

The speeds are estimates: nobody has measured this model on this card. The script measures at the start, learns only as long as there is time, and gives up if less than half a round through the data would fit.

## What the owner has to do

Read on 29 December 2026 in Hugging Face's documentation. We can't see the pages behind the login, so a button may be called a little differently.

1. **Look at the money.** Profile picture, *Settings*, *Billing* (huggingface.co/settings/billing). The card *Credits* must show at least 0.50 dollars: Jobs run only with credit. *Automatic recharge* must be off, or an empty balance is filled from the bank card.
   It is right when there is an amount under *Credits* and recharge is shown as off.
2. **Make the bucket.** Open huggingface.co/new-bucket. *Owner*: your own name. *Bucket name*: `song-next-door-lab`. Leave all four switches under *CDN Pre-warming* off, they cost money. Choose **Private**: *Public* is chosen at first. Then *Create Bucket*.
   It is right when a page opens with "Buckets: NAME/song-next-door-lab", "Getting started with your bucket" and 0 files.
3. **Make the key**, after the bucket. Put your name in the place of NAME and open this link. It fills the form in and creates nothing yet:

       https://huggingface.co/settings/tokens/new?tokenType=fineGrained&displayName=song-pupil&ownUserPermissions=job.write&repos=bucket:NAME/song-next-door-lab&repoPermissions=repo.write

   Look at the form: type *Fine-grained*, one right for Jobs, write for the one bucket (read is ticked along with it). Nothing else. Then *Create token*. Without the link: *Settings*, *Access Tokens*, *New token*.
   It is right when the key (it begins with `hf_`) is shown and `song-pupil` stands in the list under *Access Tokens*.
4. **Hand it over** only in the secure form that the session opens: host `huggingface.co`, header `Authorization` with `Bearer` before the key. Never in the chat, never in a file. The first key is for another host, `router.huggingface.co`, and stays as it is.

After the training the key can be deleted: *Access Tokens*, *Manage*. It works for every program in this environment that talks to huggingface.co, so don't keep it longer than needed.

Then one command starts it, and one fetches it:

    uv run --no-project --python 3.13 --with huggingface_hub==2.8.0 --with-requirements requirements.txt python -m pupil start --bucket NAME/song-next-door-lab
    uv run --no-project --python 3.13 --with huggingface_hub==2.8.0 --with-requirements requirements.txt python -m pupil fetch RUN

The key stays outside of the rented card. The card gets the bucket as a folder and has no key at all.

## Read for this

TRL 1.20.0: [SFT](https://huggingface.co/docs/trl/sft_trainer), [DPO](https://huggingface.co/docs/trl/dpo_trainer), [KTO](https://huggingface.co/docs/trl/kto_trainer). [PEFT, LoRA](https://huggingface.co/docs/peft/package_reference/lora). Hugging Face [Jobs](https://huggingface.co/docs/hub/jobs-configuration), [buckets](https://huggingface.co/docs/hub/storage-buckets), [keys](https://huggingface.co/docs/hub/security-tokens). Papers: [DPO](https://arxiv.org/abs/2305.18290), [KTO](https://arxiv.org/abs/2402.01306).
