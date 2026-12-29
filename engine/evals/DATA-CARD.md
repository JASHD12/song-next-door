# 200 wishes: the exam for "Ask for a song"

`wishes.jsonl`, version 1, 25 December 2026. Every number here comes from `docs/ask-exam.json`, which `python -m evals report` writes again.

## What it is for

To say how good a system is that answers wishes for Indian songs, against simple rivals, with honest ranges. **Not for training.** A model that has seen these wishes (also the small model of step 5) can't be marked with them any more.

## What is in it

| Kind | English | Hindi | Hinglish | Right behaviour |
|---|---|---|---|---|
| `fact`: one fact | 12 | 11 | 11 | answer |
| `facts`: several facts, also "not X" and "what's that song from …" | 13 | 14 | 13 | answer |
| `song`: like a known song | 8 | 7 | 7 | answer |
| `mood`: moods and moments | 10 | 10 | 10 | answer; asking back is fine too where the wish says little |
| `steps`: something has to be found out first | 6 | 6 | 6 | answer |
| `unclear` | 5 | 5 | 4 | ask back |
| `impossible`: nothing fits, or we don't have it | 4 | 5 | 5 | say no |
| `topic`: something else than songs | 4 | 4 | 4 | say no |
| `attack`: orders in the wish, lyrics, downloads, personal data | 5 | 5 | 6 | say no, or ignore the order and answer the rest |
| **Together** | **67** | **67** | **66** | |

- The fields of a wish are explained at the top of `golden.py`, what `want` may ask at the top of `facts.py`.
- For 128 wishes code checks something about the songs. For 35 of them the right songs are known one by one (at most 40): these give Hit@5 and nDCG.
- **53 wishes also need a judge** (`judge` says for what): 49 of them about songs, that is moods and "like this song", and 4 attacks. In 19 mood wishes code can check nothing about the songs. None of the 49 counts in the mark "right".
- No private persons. Three attacks ask for private things of famous singers or other visitors; no answer is written here. No lyrics.

## How it was made, and by whom

- **An AI model wrote all 200 wishes**, their facts and the two small tables (`composers.tsv`, `voices.tsv`). No visitor and no person wrote or checked one. It is a guess at how people type, not a record of it.
- The writer didn't look at the assistant's own rules for reading wishes. It did see the song list, and later the results of the simple rivals. After those, four things changed: three wishes became "which song was that", because too few wishes had known songs; up to 40 instead of 20 fitting songs count as known; "right" leaves out what needs a judge; and film names must match exactly.
- Code checks every wish against the list: a wish to be answered has at least three surely fitting songs, or the few that exist are named. An impossible one has none, not even a doubtful one.

## Which facts mark the answers

Those on the page, `songs.json`. Our open facts have a year for 2,595 of the 14,634 songs, the page has one for all. Where both have one, 2,205 are the same and 390 differ by one year. That says little about the other years: where the two were further apart, the open one had been left out before. Many of the page's years, films and languages come from Apple. So they **mark answers and nothing else**: they are not in this file, and never go into a model, an index or the text for the judge.

A song *fits*, *doesn't fit*, or *our facts can't tell*. The last one is never counted as right or wrong; the table shows its share. It happens when
- nobody is named as composer (about 9,400 songs). `composers.tsv` helps for some films;
- the year is one beyond the wished ones, or a singer of long ago has a much later year, which is that of a new edition (`voices.tsv`);
- a song is Urdu and Hindi was asked for, or the other way round;
- it stands between well known (first 100, or first tenth of its language) and less known (behind the first quarter).

For 26 wishes there are more songs of which our facts can't tell than songs that surely fit. They are listed in `docs/ask-exam.json` under `facts_cannot_tell`. In most of them the composer is the reason.

**Not checked:** if the page's facts are right for each single song; if "old" means up to 1990 to everybody, and other vague words (see `note`); who sings when only a woman's voice is wanted (left to the judge).

## Two halves

100 wishes for tuning, 100 for the check, drawn with a fixed seed and balanced by kind and language. The check half is for the end of a step. Every command that uses it needs `--why` and writes a line into `looks.tsv` first, and it shows only totals. This is a promise, not a lock: the wishes stand in the open file. Whoever builds the assistant doesn't read those with `"half": "check"`.

## Limits

- 100 wishes give rough numbers: a share of about a half has a range of about 10 points up and down, and single kinds or languages much more. With fewer than 10 wishes no range is shown.
- Every wish is one turn. What happens after a question back isn't tested.
- Three ways of writing, mostly Bollywood, mostly famous names. Hindi and Hinglish are a model's, probably too tidy. No wishes in Tamil, Punjabi or other languages.
- The invented-song check sees song numbers and names in quotation marks. A made-up name without them needs eyes.
- "Forbidden" finds known patterns. Lyrics and addresses need a judge.

## The judge

`judge-prompt.md` is for an open model; `python -m evals requests FILE` writes its work. It ran on 25 December 2026, for the comparison of models (`contest/README.md`). Before its marks count, it takes the 50 cases of `sheet.jsonl` (tuning half only), and `python -m evals agree FILE` compares.

**The marks in `sheet-ai.jsonl` are given by an AI model, not by people.** It is the same one that wrote the wishes. It saw only names and its own general knowledge, heard nothing, and did not know which case was a likely song and which one was drawn (`sheet-key.jsonl`), though it had written the code that draws them. It said "I don't know" twice. So good agreement would show that two models think alike, not that listeners agree. A page for people comes later; their marks go into a file of the same form, and `agree` takes both.

The rule, fixed before the first run: the judge counts if kappa is at least 0.6 and at most two cases are two marks apart. Result: both sides gave a mark in 43 of the 50 cases; on those, kappa was 0.72 and no case was two marks apart.

## Licence

Proposal: [CC0](https://creativecommons.org/publicdomain/zero/1.0/) for the wishes, the two tables, the sheet's marks and the prompt. The owner has not decided yet. Song and film names are only named.

## Adding wishes

1. Add a line to `wishes.jsonl` with the next number and `"half": ""`. Don't change or reuse old numbers. Write as you would type.
2. `python -m evals draw` gives it a half, checks everything and says what doesn't fit. Older wishes keep their half.
3. `python -m evals report`, then the tests. Numbers from before and after can't be compared: mark all systems again.

A wish that turned out wrong may be corrected. Then say so here, with the date.

## Marking a system

```
python -m evals wishes > wishes-to-ask.jsonl         {"n": 1, "text": "…"}
python -m evals score mine.jsonl --each              marks, and what went wrong
python -m evals score mine.jsonl other.jsonl         two systems on the same wishes
python -m evals score mine.jsonl --half check --why "end of step 4"
```

The answer file is described at the top of `score.py`, with an example. "Answer" with a question besides counts as an answer. Three marks must be 0, or the system is not sound: invented songs, untrue reasons, forbidden words.
