# Models

Written by `python -m lab models` from `engine/lab/models.json`, `docs/results.json` and `engine/lab/results/`. Do not edit it by hand.

A model is everything learned from data that the site or the app could use. A model that nobody uses may stand here too, when it failed.

| Model | Version | State | Data | Licence |
|---|---|---|---|---|
| Clues for chart songs | `2026-12-24` | **in use** | the rebuilt data of 24 December, without a checksum here | MIT, learned from CC0 data |
| Next songs | `30afcf84fc` | **in use** | Indian lists: the owner's pack of 23 December and the rebuilt data of 24 December, both without a checksum here. International lists: world 71a5cfa0c2 | MIT for the code. The plays are CC0 (ListenBrainz), like MusicBrainz and Wikidata. Song numbers, some years and languages come from Apple |
| Next songs | `17e7869f99` | **before** | the owner's pack of 23 December and the rebuilt data of 24 December, both without a checksum here | as above |
| Order of a playlist | `1` | **failed** | order a93778bbf3 | MIT for the code. The plays are CC0 (ListenBrainz), like MusicBrainz and Wikidata |
| Sequence model | `1` | **failed** | world 71a5cfa0c2 | MIT for the code. The plays are CC0 (ListenBrainz), like MusicBrainz and Wikidata |
| Sequence model | `1-dpo` | **failed** | world 71a5cfa0c2 | MIT for the code. The plays are CC0 (ListenBrainz), like MusicBrainz and Wikidata |
| Taste learned together | `1` | **failed** | order a93778bbf3 | MIT for the code. The plays are CC0 (ListenBrainz), like MusicBrainz, Wikidata and AcousticBrainz |
| Taste on the own device | `1` | **failed** | order a93778bbf3 | MIT for the code. The plays are CC0 (ListenBrainz), like MusicBrainz, Wikidata and AcousticBrainz |
| Vectors for new songs | `1` | **failed** | order a93778bbf3 | MIT for the code. The plays are CC0 (ListenBrainz), like MusicBrainz, Wikidata and AcousticBrainz. EmbeddingGemma 2 is Apache 2.0 |

## Clues for chart songs 2026-12-24

One factor for the language and one for each distance in years, learned with logistic regression (`engine/nextsong/learned.py`, `chart.py`). For songs from the charts that nobody has played yet.

- **State:** in use, since 2026-12-24
- **Made by:** commit `b9f658d`
- **Files:** `engine/nextsong/chart_clues.json`
- **Checksum:** `83a8d2645fc813cc7700dc92f1d0187a2dcf42d6038c5a01a7ee7bb740789659`
- **Gate:** older than the lab, see `docs/RESULTS.md`
- **Numbers:** right before it, when the newest song is treated as new, strangers from August to December: 6.6%
- **Limits:** The gain, +0.28 points (+0.05 to +0.54), stands only in `docs/RESULTS.md`, not in a file that programs read. With a range for the ideas tried since, it might not pass.
- **Way back:** Nobody has done it yet. The shipped `songs.json` holds the same factors under `clues`; without that key page and engine use fixed parts (`from_clues`). So: take the key out, and write the site data as a new version

## Next songs 30afcf84fc

The lists of next songs for 14,634 songs: what listeners played around each song, filled up with clues from film, singers and language (`engine/nextsong/engine.py`). Not a neural network. The site and the app read these files.

- **State:** in use, since 2026-12-24
- **Made by:** commit `8d32783`, experiment `world`
- **Files:** `site/public/data/30afcf84fc`
- **Checksum:** `741891fb1c64bb00c5fcc17a7c5623fd1c01b332b2712a006e89fec3380e29a0`
- **Gate:** passed on the tuning months, with a range for 5 ideas
- **Numbers:** right among five picks, Indian songs, strangers from August to December: 12.8%; lead over the same singer: +7.80 points; right after an international song: 13.9%
- **Limits:** It learned from 2,382 keen members of ListenBrainz up to December 2026. The Indian number was measured on the 12,000 songs of the first version. Nobody has measured if people like the picks. The lab's experiment `world` repeats the test after an international song on the tuning months. The gate on the check months is in `docs/RESULTS.md`, "International songs".
- **Way back:** `git checkout 8762513 -- site/public/data/version.json check` brings back 17e7869f99, whose files are still there. Texts and tests that name the international songs came with bba394b and f582caa and have to go back too. Then `npm run check`. Nobody has done this yet

## Next songs 17e7869f99

The same lists for 12,634 Indian songs, before the international ones came in.

- **State:** before, since 2026-12-24
- **Made by:** commit `8762513`
- **Files:** `site/public/data/17e7869f99`
- **Checksum:** `63d2e1870f83553f99485aceccb39a5c00081a40761c2a8b9c3f348d05784fd0`
- **Gate:** older than the lab, see `docs/RESULTS.md`
- **Numbers:** right among five picks, strangers from August to December: 12.8%; lead over the same singer: +7.80 points
- **Way back:** c83044a has the site data before the 449 corrections

## Order of a playlist 1

A search for the browser (`engine/lab/order.ts`) with prices learned from the steps of real visits: years, language, film, singer, place in the lists of next songs. No singer twice in a row. The prices of the five turns stand in the result file.

- **State:** failed, since 2026-12-25
- **Made by:** commit `586044b85c`, experiment `order`
- **Files:** `engine/lab/results/order-tune.json`
- **Checksum:** `47ebf83f5c49dbdc7581b3995a22a9de98729d57cd4040667af25b7c806b864d`
- **Gate:** not passed on the tuning months, with a range for 31 ideas
- **Numbers:** visit: lists over today, tuning months: +0.51 points; visit: lists over chance, tuning months: +6.51 points; mix: lists over today, tuning months: -2.27 points; mix: lists over chance, tuning months: +33.71 points
- **Way back:** Nothing to take back: it was never on the site

## Sequence model 1

A small Transformer (two layers, about 1.7 million numbers) that reads the songs of a visit in their order and guesses the next one. Its lists, mixed with today's, would only be other files for the site. The weights are not in git; `engine/lab/seq_run.py` makes them again in 7 to 23 minutes a turn on two threads.

- **State:** failed, since 2026-12-29
- **Made by:** commit `0ea2938d4f`, experiment `sequence`
- **Files:** `engine/lab/results/sequence-tune.json`
- **Checksum:** `938ced4edb939126e68e9e997776b99235e68a227cd612fef24f2626a757136d`
- **Gate:** not passed on the tuning months, with a range for 35 ideas
- **Numbers:** model lists and engine over engine, tuning months: +0.12 points; item-kNN lists and engine over engine, tuning months: +0.07 points; model and engine over engine, tuning months: +0.38 points; model over engine, tuning months: -1.04 points
- **Limits:** One seed, and no learning curve. The mixture that reads the whole visit was not the gate and would need the model in the browser or on a server.
- **Way back:** Nothing to take back: it was never on the site

## Sequence model 1-dpo

The same model after a second training against songs that today's engine ranks high and that were not played next, with Softmax-DPO. BPR and the normal loss were its rivals.

- **State:** failed, since 2026-12-29
- **Made by:** commit `0ea2938d4f`, experiment `preference`
- **Files:** `engine/lab/results/preference-tune.json`
- **Checksum:** `7befc6bad51f3fcf84ef8f658f2ee3c3c831b1c890d12b2566f3b6fdd28b9980`
- **Gate:** not passed on the tuning months, with a range for 12 ideas
- **Numbers:** s-dpo lists and engine over normal lists and engine, tuning months: -0.22 points; s-dpo lists and engine over engine, tuning months: -0.07 points; bpr lists and engine over normal lists and engine, tuning months: -0.17 points
- **Way back:** Nothing to take back: it was never on the site

## Taste learned together 1

The same numbers, shared by everybody and learned with federated averaging. A simulation with public listeners, with and without noise for privacy. Even without any privacy the shared numbers bring no gain.

- **State:** failed, since 2026-12-25
- **Made by:** commit `a20ff2fdce`, experiment `federated`
- **Files:** `engine/lab/results/federated-tune.json`
- **Checksum:** `c0b5febe05796034f1dae0de1af36699b8c8de9e3ecc90c8bcb64c38255d90b0`
- **Gate:** not passed on the tuning months, with a range for 43 ideas
- **Numbers:** Indian: all people epsilon 10 over today, tuning months: +0.02 points
- **Way back:** Nothing to take back: it was never on the site

## Taste on the own device 1

About 200 numbers for singer, composer, years, language, how well known and sound, learned from the person's own earlier plays. They put the engine's 100 best songs in another order. No numbers of any listener are kept; the code is `engine/lab/device_model.py`. What it gains are songs that the person knows already.

- **State:** failed, since 2026-12-25
- **Made by:** commit `a20ff2fdce`, experiment `device`
- **Files:** `engine/lab/results/device-tune.json`
- **Checksum:** `601c38f2355e38808531da9fd1bc2b08881c7a955db6a8924b8ad1888c058931`
- **Gate:** not passed on the tuning months, with a range for 35 ideas
- **Numbers:** Indian: own device over today, tuning months: +0.32 points; Indian: album changes: own device over today, tuning months: +0.24 points
- **Way back:** Nothing to take back: it was never on the site

## Vectors for new songs 1

A small net that puts a song without plays near the songs that would be played around it. It reads open facts and a text of them (vectors of EmbeddingGemma 2, without moods). Mixed with today's rule for chart songs, 80% vectors. No net is kept; `engine/lab/new_songs.py` makes it again in about 25 minutes a turn.

- **State:** failed, since 2026-12-29
- **Made by:** commit `5d9e007`, experiment `newborn`
- **Files:** `engine/lab/results/newborn-tune.json`
- **Checksum:** `5e0dce8e13790ce93fc02ca3f858160a64f00664fa03a4f1ab80b680b49bcd31`
- **Gate:** passed on the tuning months, with a range for 14 ideas
- **Numbers:** hidden: text and facts and rule over rule of today, tuning months: +1.00 points; real: text and facts and rule with the share of hidden songs over rule of today, tuning months: -1.96 points
- **Limits:** It passed its gate on songs that were hidden as if new. The condition for use was a second one, no loss on really new songs, and it is not met there: 63 listeners who count, nothing decided. So it is listed as failed and never went to the check months.
- **Way back:** Nothing to take back: it was never on the site
