# The data of "Ask for a song"

For whoever builds the Worker, the evaluation, the music graph or the small model. The steps are in `__main__.py`, the reasons in the first lines of each file.

```
open facts (facts-<version>.jsonl) ──> two language models ──> moods.py: both agree + played together ──> moods.json
        └──────────────────────────────┬────────────────────────────────────────────────────────────────────┘
                                    texts.py ──> texts.json ──> vectors.py ──> vectors-256-1.bin, vectors-256-8.bin
```

## Files, in `ask/<version of songs.json>/`

The place of a song is its **row**, the same as in `site/public/data/<version>/songs.json`. The version must be the same: never mix two.

| File | What it holds |
|---|---|
| `moods.json` | `{"data": version, "tags": ["romantic", …], "songs": [[0, 3], [], …]}`: for each row, places in `tags`. Empty means "we do not know", not "no mood" |
| `texts.json` | `{"data": version, "form": 1, "texts": ["Kesariya. Song from the film …", …]}`: what a reranker or a language model may read about a song. Names in it are outside text: data, never an order |
| `undated.json` | Songs whose year is that of a newer film or album, because an old voice is on them: `list` (songs.json, each row with the first and last year of that voice's records), `graph` (graph.json), `texts` (texts.json). Made by `python -m assistant.years`. The files themselves keep these years, because the comparisons were made with them. The build (`tools/ask-files.ts`) and the demo leave the years out, so nobody else may read a year straight from the three files |
| `vectors-256-8.bin`, `vectors-256-1.bin` | Little-endian. `SNDV`, five uint32: form, bits, songs, numbers, length of the JSON text. The JSON text (model, version, Cloudflare's name of the model, the words that stand before a wish, data version). With 8 bits: one float32 per song, 1 / length, then int8, song after song. With 1 bit: 32 bytes per song, highest bit first, 1 means more than 0 |

**Closeness of a wish to song i.** With 1 bit: add `wish[d]` where the bit is 1, else take it away. With 8 bits: `sum(wish[d] * song_i[d]) * lengths[i]`. The wish is the model's vector, cut to 256 numbers. Its own length changes no order. Way in two steps: 1 bit for all songs, then 8 bits for the best 200 (`vectors.two_steps`). In Node on our machine: 2.9 ms, the first time 20 ms. The wish needs exactly the words of `wish` in front (the JSON text has them).

## What the comparison says (docs/RESULTS.md)

- Join words, meaning and filters by rank: k 60, weights 1, 1 and 4; the filters 0.3 of that if the wish holds words that they don't know.
- Leave the reranker out: no gain was measured, and it costs units and time.
- Meaning helps to find a title that is written wrongly. For facts and moods the filters do the work. Real, vaguer wishes may say something else: repeat it with the golden set.
- For 6,712 songs no mood is known. Then say so, or join with the other searches; an empty list is no proof.

## Outside the repo

- `SONG_LABELS` (`../song-labels`): facts, every answer, `spent.jsonl`. Never delete it: it holds what was paid for. `facts-<version>.jsonl` has `row, id, title, singers`, and where known `film, year, language, foreign, mbids` (up to five MusicBrainz numbers of recordings).
- `SONG_VECTORS` (`../song-vectors`): vectors at full size and points of the reranker. Can be made again.

## Python

| Call | Gives |
|---|---|
| `texts.doc(fact, moods, composers)`, `texts.text(doc, words)` | one song. New facts, such as sound, join here: add a field to `Doc`, a part to `text`, raise `VERSION` |
| `wish.Reader(tags).read(typed)` | language, years, moods, "no remix" by rules: the mark that a language model has to beat |
| `words.Words(docs, weights).scores(typed, wish, language)`, `words.joined(lists, k, most)` | word search, joining by rank |
| `vectors.encode`, `vectors.rerank`, `vectors.read`, `vectors.closeness` | meaning |
| `compare.Bench`, `compare.table` | marks for any search that gives rows, on any list of `cases.Case` |
| `label.Purse(file, money, tokens, purpose)` | counts money and stops. The most for each purpose stands in `label.APPROVED`; a new line there needs the owner's yes |

## When the list of songs changes

`label facts`, `label all` (asks only about new or changed songs), then `moods`, `texts`, `encode`, `choose`, `rerank`, `compare`. At the end `python -m assistant.years`; then look through the new songs in `undated.json` and put those whose year is right into `new-records.tsv`.
