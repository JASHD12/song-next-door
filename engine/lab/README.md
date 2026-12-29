# The lab

Here ideas for better picks are tried, one after the other, and each gets the same honest test. The engine that makes today's data (`engine/nextsong/`) is only read and used, never changed.

**What every experiment gets for free**

| | Where |
|---|---|
| Data with a name and a checksum | `data.json`. `data.load` refuses other files |
| Its settings, numbers, time and memory written down | MLflow, in `runs/` on your disk. No server, no account, nothing is sent |
| A result file that anybody can check | `results/<name>-tune.json` or `-check.json`, in git |
| A gate | `gates.py`: the whole range above 0, wider for each idea that was tried. With `least` also a smallest lead |
| A log of every look | `looks.jsonl`, in git |
| A place in the list of models | `models.json` → `docs/MODELS.md` |

## Commands

In `engine/`, after `make -C engine/lab test` has made the environment once. `LAB_DATA` names the folder that holds `world/`.

```bash
export LAB_DATA=/path/to/data
lab/.venv/bin/python -m lab list              # experiments and where they stand
lab/.venv/bin/python -m lab run world         # one experiment, 3 minutes
lab/.venv/bin/python -m lab all               # makes every stored number again and compares
lab/.venv/bin/python -m lab gates             # what the gates say, from the files alone
lab/.venv/bin/python -m lab --help            # the rest
```

## Add an experiment

1. **Copy `experiments/world.py`** to `experiments/<name>.py`. It is found by itself. What to fill in stands beside each field in `experiments/__init__.py`.
2. **Write `run(room)`.** `room.load()` gives plays and facts up to July 2026, `heard.splits()` the five turns: learn from `learners` before `until`, guess the next songs of `strangers`. Use the test that is there: `ruler.py` for Indian songs, `world_pages.Turn` for international ones. Give back the numbers, and for each comparison one difference per listener.
3. **Say what the gate is before you run it.** Compare with today's engine, not only with simple rivals. `least` asks for a lead of so many points, besides the range above 0.
4. **Put everything that you chose into `settings`.** Other settings are another idea, and the log counts it. If one run compares several variants, set `tried`.
5. `python -m lab run <name>`, as often as you like. If the gate says no, stop there and write it down: a careful no is a result.
6. **When nothing will change any more,** add `"check"` to `months` and run `python -m lab run <name> --check "why now"`. That is the one look at August to December. The lab refuses it before the tuning months are passed, and refuses a second one.
7. `python -m lab models add ...` writes the model down, also one that failed. Put the table into `docs/RESULTS.md` and commit the experiment, `results/`, `looks.jsonl` and `docs/MODELS.md` together.

Only the owner decides what goes online. Then: `python -m lab models use <name> <version> --owner "their words, date"`. It changes the list, not the site.

## Traps

- **The shipped lists know the future.** `site/public/data/*/next/` was learned from all months, with the check months and with everybody who is a stranger in the test. The moods were chosen with these lists too. So neither may be an input of a model that is tested on listeners, unless they are made again inside each turn.
- **The number of listeners of a song** in `facts` counts all months too. Take `lesson.reach` or `lesson.recent`.
- **No Apple fields in training** (section 3 of `docs/ML-PLAN.md`). `data.load` leaves them out.
- **The check months are not fresh.** Four ideas had looked at them before the lab began, so the fifth needs a range for 5 or 10 ideas. Months after December 2026 are the cleanest last test.
- **Memory:** a run stops itself above 3 GB. On a machine of your own set `LAB_MOST_GB`. Call `limits.free()` between turns.

## For the next steps

- **Sound facts:** another data set. Lay the files into `$LAB_DATA/<name>/` as `plays.parquet` and `songs.jsonl`, or teach `data.py` a second kind, and write it down with `python -m lab data --add <name> <source> <licence>`. Count first how many songs have sound facts, for each language: that is an experiment without a gate on listeners, so give it a family of its own.
- **Confidence** is done (`experiments/sure.py`): left out, the scores mostly notice that somebody plays an album. A new idea should be judged first where the album changes. `moments.py` has the engine's scores and the place of the next song among all songs of the site, `calibrate.py` reliability and conformal sets.
- **Taste on the own device, and learning together,** are done (`experiments/device.py`, `federated.py`): left out. What it gains are songs that the person knows already. `device_data.py` has the moments with the engine's 100 best songs, made so that the engine never knows the person who is asked, also for learning. `device_model.py` has the logistic model, federated averaging, and the exact sums for epsilon. A new idea about taste should be judged first on songs that the person has not played (`Indian: never played before`).
- **Drift** is done (`experiments/drift.py`): old engines against new ones. `aging.py` makes the engine as it would have been in any month.

## Are the lists on the site getting old?

`python -m lab.drift_report` reads the newest daily files of ListenBrainz (public, CC0, about 5 GB, 0.3 GB of memory) and says how many plays by known Indian singers are songs that the lists do not know. The limits come from `results/drift-tune.json`. `.github/workflows/drift.yml` does it once a month and opens an issue when a limit is reached. It changes no data.

- **It needs a base.** Soon after new lists are online: start the workflow by hand with "base" ticked, and commit the file that it shows as `drift_base.json`. ListenBrainz keeps the daily files for two weeks only. Without a base the report shows numbers and never says "old".
- **It does not look at the picks.** That would be a look at the months after December 2026, which are kept for the last test.

## The sequence model and the vectors for new songs

Three experiments need PyTorch: `sequence`, `preference` and `newborn`. The other ones, and the tests, run without it.

```bash
lab/.venv/bin/pip install --require-hashes -r lab/requirements-seq.txt      # for the processor, 1 GB on the disk
export LAB_SEQ=/path/with/room LAB_MOST_GB=4                                 # what was trained is kept here, outside git
lab/.venv/bin/python -m lab.seq_run practice epochs=6 each=2000 then.loss=bpr # tries settings, never on the tuning months
lab/.venv/bin/python -m lab.seq_run 1                                       # trains the model of one turn, 1 to 5
lab/.venv/bin/python -m lab run sequence                                    # takes the trained ones, trains what is missing
```

- `seq_data.py` makes the turns, `seq_model.py` is the model, `seq_exam.py` the test, `seq_run.py` trains and asks. A training that was stopped goes on where it was.
- **Settings are chosen in the practice:** learners play the strangers there, in months before May. So it costs no idea on the tuning months. Every practice run stands in `docs/lab-sequence-practice.json`, also the bad ones.
- `new_songs.py` needs three folders more: `LAB_TEXTS` (`texts-without.json`: the texts of the songs without moods), `LAB_VECTORS` (their vectors, made with `assistant.vectors.Kept`), and `SONG_SOUND`.
- A second training (`seq_model.Liked`) goes on from a finished model with another loss: words that begin with `then.`, for example `then.loss=s-dpo`.
- **Memory grows over the five turns of one run:** `sequence` and `preference` stopped at 4 GB in the last turn. Every finished model and turn is kept, so start the same command again and it ends in a few minutes. That is no new look.
- `hidden` songs in `newborn` are a stand-in for new ones, and a poor one. Read the lines `real: ... with the share of hidden songs` first.
- `python -m lab.new_people` counts everybody for the really new songs, also people with one or two moments. It reads the kept turns in `LAB_SEQ`, so it is no look.
- The same seed gives the same model only on the same machine with the same version of PyTorch. On another one `lab all` may find small differences.

### On a graphics card

Nothing here needs one, and nobody has tried it. It is prepared for a larger model:

```bash
docker build -f engine/lab/Dockerfile --target card -t song-next-door-card .
docker run --rm --gpus all --network none --user "$(id -u):$(id -g)" -e LAB_SEQ=/runs/seq -e LAB_MOST_GB=30 \
  -v "$LAB_DATA:/data:ro" -v "$PWD/engine/lab/runs:/runs" song-next-door-card train 1 device=cuda size=256 blocks=4 heads=8 epochs=30
```

Do this for the turns 1 to 5. The settings are part of the name under which a model is kept, `device` is not. So put the same ones into `experiments/sequence.py`, and `lab run sequence` then takes these models on any machine. Listening data on a rented machine: the data is CC0, but the machine is somebody else's. Delete it afterwards.

## On another machine

`make -C engine/lab image` builds the image. It holds no data. Run an experiment in it from the top folder of the repo:

```bash
mkdir -p engine/lab/runs
docker run --rm --network none --cpus 2 --memory 4g --user "$(id -u):$(id -g)" \
  -v "$LAB_DATA:/data:ro" -v "$PWD/engine/lab/runs:/runs" \
  -v "$PWD/engine/lab/results:/app/engine/lab/results" -v "$PWD/engine/lab/looks.jsonl:/app/engine/lab/looks.jsonl" \
  song-next-door-lab run world
```

## What the first experiment proves, and what not

`world` repeats a comparison that `docs/RESULTS.md` has already: today's engine against popular songs and songs by the same artist, after an international song, on the tuning months.

| | `RESULTS.md` | Here |
|---|---|---|
| Right among five picks | 14.78% | 14.84% |
| Lead over "same artist" | 2.88 (2.03 to 3.75) | 2.90 (2.03 to 3.77) |
| Gain by the rule that came after it | +0.10 (−0.03 to +0.22) | +0.09 (−0.04 to +0.22) |

Not the same to the last digit, for two known reasons. The data was written again after that test, with 108 more plays and one more song. And the engine's own copy of the Indian plays is gone: here it is made from the joined data, where a visit goes on while foreign songs are played. A repeat with the same data gives the same digits.

**Not proven:** the main table of `RESULTS.md`, 12.8% on the website. Its data is only in the owner's zip. The check months stayed closed, because a repeat was not needed for this.
