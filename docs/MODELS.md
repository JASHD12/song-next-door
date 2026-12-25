# Models

Written by `python -m lab models` from `engine/lab/models.json`, `docs/results.json` and `engine/lab/results/`. Do not edit it by hand.

A model is everything learned from data that the site or the app could use. A model that nobody uses may stand here too, when it failed.

| Model | Version | State | Data | Licence |
|---|---|---|---|---|
| Clues for chart songs | `2026-12-24` | **in use** | the rebuilt data of 24 December, without a checksum here | MIT, learned from CC0 data |
| Next songs | `30afcf84fc` | **in use** | Indian lists: the owner's pack of 23 December and the rebuilt data of 24 December, both without a checksum here. International lists: world 71a5cfa0c2 | MIT for the code. The plays are CC0 (ListenBrainz), like MusicBrainz and Wikidata. Song numbers, some years and languages come from Apple |
| Next songs | `17e7869f99` | **before** | the owner's pack of 23 December and the rebuilt data of 24 December, both without a checksum here | as above |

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
