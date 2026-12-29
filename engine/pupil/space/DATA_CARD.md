---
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

# Dataset Card for song-wishes-made-up

9,300 wishes for songs in English, Hindi and Hinglish, each with the search form that is right for it. **All of them are made up by a program.** No person wrote one, and none comes from a visitor of our website.

## Dataset Details

### Dataset Description

- **Curated by:** the owner of [Song Next Door](https://listen.song-nextdoor.workers.dev)
- **Languages:** English, Hindi in Devanagari, Hindi in Latin letters (Hinglish)
- **License:** open. CC0 is proposed, the owner has not decided yet

### Dataset Sources

- **Repository:** https://github.com/JASHD12/song-next-door (folder `engine/pupil`). `python -m pupil data` makes the same files again, letter for letter

## Uses

### Direct Use

Teaching a small model to read wishes for songs, or comparing ways to do it. [song-wish-form-qwen3-1.7b-lora](https://huggingface.co/NAME/song-wish-form-qwen3-1.7b-lora) learned from `train`.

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
| English | 3,151 | 104 |
| Hindi | 2,947 | 99 |
| Hinglish | 2,902 | 97 |
| **Together** | **9,000** | **300** |

| Kind | `train` | `validation` |
|---|---|---|
| facts | 3,060 | 102 |
| mood | 900 | 30 |
| like | 720 | 24 |
| same | 720 | 24 |
| change | 630 | 21 |
| scene | 630 | 21 |
| title | 450 | 15 |
| name | 450 | 15 |
| words | 360 | 12 |
| other | 360 | 12 |
| vague | 270 | 9 |
| order | 270 | 9 |
| film composer | 180 | 6 |

`train` has 6,910 different forms, 7,757 different sentences when the names are taken out, and 3,399 names. Each wish in `validation` has a wording or a name that `train` never has.

Checksums (SHA-256), version `076a4a0e09`:

- `train.jsonl`: `eef75fe89f6f404032efef0d4d32bcad8c6dfd8969c23018c2a9ba7a09324a6f`
- `val.jsonl`: `e830fdb946fec05c1ac0e4df5e576c154c205a2cd184f2dc663f0da470a2bc76`

## Dataset Creation

### Curation Rationale

The program chooses a form first and says it in words after that. So the right answer is known, and no other model has to be asked for it.

### Source Data

#### Data Collection and Processing

The wordings are our own. Names of singers, composers, films and songs come from [MusicBrainz](https://musicbrainz.org), [ListenBrainz](https://listenbrainz.org) and [Wikidata](https://www.wikidata.org), all CC0. Nothing comes from Apple, Spotify or YouTube, and there are no lyrics.

140 wishes were thrown away because they came too near to our own exam of 200 wishes. The exam itself is not in here.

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
