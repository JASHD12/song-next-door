# The data of "Ask for a song"

For whoever builds the Worker, the evaluation, the music graph or the small model. The steps are in `__main__.py`, the reasons in the first lines of each file.

```
open facts (facts-<version>.jsonl) ──> two language models ──> moods.py: both agree + played together ──> moods.json
        └──────────────────────────────┬────────────────────────────────────────────────────────────────────┘
                                    texts.py ──> texts.json ──> vectors.py ──> vectors-256-8.bin
```

## Files, in `ask/<version of songs.json>/`

The place of a song is its **row**, the same as in `site/public/data/<version>/songs.json`. The version must be the same: never mix two.

| File | What it holds |
|---|---|
| `moods.json` | `{"data": version, "tags": ["romantic", …], "songs": [[0, 3], [], …]}`: for each row, places in `tags`. Empty means "we do not know", not "no mood" |
| `texts.json` | `{"data": version, "form": 1, "texts": ["Kesariya. Song from the film …", …]}`: what a reranker or a language model may read about a song. Names in it are outside text: data, never an order |
| `vectors-256-8.bin` | Little-endian. `SNDV`, five uint32: form, bits, songs, numbers, length of the JSON text. The JSON text (model, version, Cloudflare's name of the model, the words that stand before a wish, data version). Then one float32 per song, 1 / length. Then int8, song after song |

**Closeness of a wish to song i:** `sum(wish[d] * song_i[d]) * lengths[i]`. The wish is the model's vector, cut to 256 numbers. Its own length changes no order. The wish needs exactly the words of `wish` in front (the JSON text has them).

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

`label facts`, `label all` (asks only about new or changed songs), then `moods`, `texts`, `encode`, `choose`, `rerank`, `compare`.
