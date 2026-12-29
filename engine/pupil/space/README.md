# The public demo, prepared and not online

**Nothing here has been uploaded, and no command here uploads anything.** The owner looks first and says yes.

What it makes, for three places at Hugging Face:

| Folder in `out/` | What | Size |
| --- | --- | --- |
| `space` | a page (Gradio): a wish in English, Hindi or Hinglish becomes a form, once before and once after training, and our search finds up to five songs for the trained model's form. For other programs the same as an MCP tool, `songs_for_a_wish` | 74 MB, most of it the LoRA |
| `model` | the LoRA with its model card | 70 MB |
| `dataset` | the made-up wishes that it learned from, with their card | 2 MB |

It stands beside the pupil and not in `engine/lab/`, because prompt, beginning, way of asking and lessons are the pupil's own (`job/train.py`, `data.py`). The demo uses those files and copies none by hand.

## How it works

- `finder.py`: from form to songs. No second search: names, walks and sources come from `assistant/graph/steps.py`, truth checks from `evals/facts.py`. Every reason names its source.
- `model.py`: the base model once in memory. "Before training" is the same one with the LoRA switched off. It gets the long explanation with three examples, the trained one gets a sentence, as in our test.
- `page.py`, `app.py`: what the page shows. Text from outside is escaped.
- `cards.py`: writes both cards from `numbers.json`, which comes from the files of the run.
- `build.py`: copies only what stands on its lists. The 200 golden wishes and all answers to them stay here.

**Nothing that visitors write is stored or logged by us.** An error writes only its kind. Gradio's list of earlier calls in the browser and its counting are off, and the fonts are the device's own. Hugging Face runs the machine and has its own rules.

**No number of Apple goes along.** Song pages of our site have Apple's song number in their address. If those may stand in a public Space is unclear (`docs/SOURCES.md`). So the link opens our site's search with title and singer: `/?find=…`. Tried with the engine's copy of that search: for 796 of 800 songs the first result was the right one.

## Try it here

    cd engine
    python -m pupil.space numbers pupil/runs/20261229-1243    # only after a new run
    python -m pupil.space cards
    python -m pupil.space build pupil/runs/20261229-1243 --name NAME
    cd pupil/space/out/space && DEMO_THREADS=3 python app.py  # needs requirements.txt, and 4 GB for the base model

The run's folder with the LoRA is not in git. Tests without a model: `python -m pytest tests/test_space.py`.

## Tried with the real model on 29 December 2026

On a processor that other work shared (load 5 to 8 on 4 cores), with the files of `out/space`. 18 own wishes, 5 of them in Hindi and 5 in Hinglish, none near the golden wishes (`leak.py`). All forms, songs and times: `tried.json`.

| | Half of the wishes took less than | Range |
| --- | --- | --- |
| Form of the trained model | 14 seconds | 5 to 24 |
| Form of the untrained model | 54 seconds | 48 to 89 |

- The search takes about a tenth of a second at most. Loading took 12 to 20 seconds, the most memory was 4.3 GB.
- One thread was used. With three threads on this busy machine a single layer was slower, not faster. On a machine of its own that can be the other way round.
- Read by the agent that built this, which is no measurement: the trained model's form looked right for 17 of 18. The wrong one: "फ़िल्म स्वदेस के गीत" became a film "Swadishta", which does not exist, and the page said that it knows no such film.
- The page was tried with the real model at 1280 pixels (light) and 360 (dark), with a stand-in at both widths, light and dark: no scrolling sideways, no call to another host, nothing kept in the browser, and no wish in the log. A client called the MCP tool once and got its answer after 21 seconds.
- **Not tried:** ZeroGPU itself, the time there (`SECONDS` in `model.py` is a guess), torch 2.13.0, which ZeroGPU wants while we trained and tried with 2.14.1, and visitors.

## What the owner does later

1. Decide the questions below.
2. **Look at the account.** A free account can host up to 2 Spaces on ZeroGPU if its email is confirmed and it is older than 30 days. A Gradio Space on the free processor needs PRO to be made. Read on 29 December 2026, look again.
3. **Make three empty, private places** by hand on huggingface.co (New Space with Gradio and ZeroGPU, New Model, New Dataset), each set to **Private**: `song-wish-form`, `song-wish-form-qwen3-1.7b-lora`, `song-wishes-made-up`. Private means that others get "not found".
4. **Make a key for only these three:** Settings, Access Tokens, type "Fine-grained". Tick write for the contents of these three places and nothing else: no account, no billing, no jobs. This link fills in the form, with your name for NAME:
   `https://huggingface.co/settings/tokens/new?tokenType=fineGrained&displayName=song-demo&repos=space:NAME/song-wish-form&repos=model:NAME/song-wish-form-qwen3-1.7b-lora&repos=dataset:NAME/song-wishes-made-up&repoPermissions=repo.write`
5. Give the key to an agent only through the secure form (host `huggingface.co`), never in the chat. The agent builds with your name and uploads the three folders.
6. **Try the private Space** while signed in: a wish in each language, the time per wish, the log (no wish may stand in it).
7. If all is well: each place's Settings, "Change visibility", Public. Model and dataset first, because the Space links to them.
8. Delete the key.

To stop: set the Space to private or pause it, in its Settings.

## Questions for the owner

1. **Online at all?** And the code of the demo with it, under MIT like the repo?
2. **Licence of the wishes:** CC0 is proposed. The card has the line switched off until you say yes. Without a yes the dataset is not uploaded.
3. **Licence of the LoRA:** Apache 2.0 is proposed, like the base model.
4. **Links to our song pages:** may they stand there with Apple's song number in the address? Until then the link opens our search.
5. **The names** of the three places.
6. **Free or PRO?** Free on ZeroGPU gives a visitor 2 minutes of the card a day without an account, 5 with a free one.

## Read on 29 December 2026

[ZeroGPU](https://huggingface.co/docs/hub/spaces-zerogpu) · [Spaces](https://huggingface.co/docs/hub/spaces-overview) · [settings of a Space](https://huggingface.co/docs/hub/spaces-config-reference) · [MCP with Gradio](https://www.gradio.app/guides/building-mcp-server-with-gradio) · [Spaces as MCP servers](https://huggingface.co/docs/hub/spaces-mcp-servers) · [model cards](https://huggingface.co/docs/hub/model-cards) · [dataset cards](https://huggingface.co/docs/hub/datasets-cards) · [keys](https://huggingface.co/docs/hub/security-tokens)
