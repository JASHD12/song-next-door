# Measured results

All numbers were measured on 23 December 2026 and belong to data version `bd153cd3b3`. `results.json` holds the final comparison in a form that programs can read.

## The final comparison

**How it was done.** One listener in five was set aside at the start: the strangers. The engine learned only from the other 1,927 people, and only from plays before August 2026. Then it watched 262 strangers from August to December and guessed their next song 13,986 times. A guess is right if the song they really played next is among the picks. Songs that had already come up in the visit do not count. Each stranger gives at most 60 guesses and counts the same. Settings had been chosen on other people and earlier months. This comparison was run once, after everything was settled, and nothing in the engine was changed afterwards.

**What was corrected afterwards, by hand.** Neither correction was chosen for its effect on these numbers.
- *Language labels:* 325 songs on the site showed a wrong language, mostly because films or singers share a name. The list is `engine/nextsong/labels.tsv`. Only what the page shows uses it. The engine keeps the languages it was tested with. Trying the corrected languages in the engine as well gave the same main results: 14.9% with a lead of 7.0, and for the website 12.8% with a lead of 7.8.
- *Nine songs* had the wrong film or the wrong Apple recording in the data. The repeated comparison still gives the numbers below.

The ranges are 95% ranges, from drawing the strangers again and again.

### On the website: 12,000 songs, five picks

Only moments where both songs are on the site: 6,535 guesses, 47% of all.

| Five picks from | Right | Range | Only when the album changes |
|---|---|---|---|
| Popular songs in the same language | 1.8% | 1.3 to 2.3 | 1.7% |
| Popular songs by the same singer | 5.0% | 3.8 to 6.4 | 3.8% |
| **Song Next Door** | **12.8%** | **10.8 to 15.2** | **7.3%** |

The lead over "same singer" is 7.8 points (5.7 to 10.1).

**In one sentence:** among five picks, Song Next Door had the song that a stranger really played next in about 1 of 8 cases, "same singer" in 1 of 20.

### With all 217,546 songs, ten picks

| Ten picks from | Right | Range | Only when the album changes |
|---|---|---|---|
| Popular songs | 1.1% | 0.9 to 1.4 | 1.1% |
| Popular in the same language | 2.0% | 1.6 to 2.4 | 2.0% |
| Same singer (best of three ways) | 7.9% | 6.5 to 9.3 | 5.4% |
| Songs played together, without film and singer clues | 13.4% | 11.2 to 15.6 | 7.3% |
| **Song Next Door** | **14.9%** | **12.7 to 17.1** | **8.8%** |

The lead over "same singer" is 7.0 points (5.4 to 8.7). The rule set before the test was: the whole range must be above zero. It is.

### By language and by how well known the song is (website, five picks)

| Newest song | Strangers | Right | Same singer | Lead |
|---|---|---|---|---|
| Hindi | 205 | 12.4% | 5.7% | 6.7 (4.1 to 9.4) |
| Punjabi | 59 | 9.8% | 4.4% | 5.4 (1.2 to 10.3) |
| Tamil | 45 | 12.6% | 0.8% | 11.8 (7.1 to 17.2) |
| Songs 1 to 1,000 | 199 | 11.5% | 3.6% | 7.9 (5.6 to 10.4) |
| Songs 1,001 to 4,000 | 214 | 11.8% | 5.3% | 6.5 (4.1 to 9.1) |
| Song 4,001 and later | 155 | 14.9% | 5.1% | 9.7 (6.5 to 13.1) |

Telugu, Malayalam, Urdu and all others: fewer than 20 strangers, so we make no statement about them.

### Songs that nobody has played yet

Chart songs are new, so only their clues are known: film, singers, language. To test this, the newest song was treated as if it were new. Right: 6.6% (5.4 to 8.0), "same singer" 5.0%, lead 1.6 (0.5 to 2.7). So picks after a chart song are only a little better than "same singer".

## Other methods

Measured earlier, on other people (those who later taught the engine) and other months (May to July 2026): 45,855 guesses, ten picks. These numbers are higher than the final ones because people and months differ. Compare only within this table.

| Method | Right | Lead over "same singer" |
|---|---|---|
| Same singer (best of three ways) | 9.1% | |
| Linear model ([SLIST](https://arxiv.org/abs/2103.16104), transition half, best of three settings) | 11.4% | 2.3 (1.6 to 2.9) |
| Nearest visits | 13.3% | 4.1 (3.4 to 4.9) |
| Songs played together, without clues | 14.2% | 5.0 (4.3 to 5.9) |
| **Song Next Door** | **16.4%** | **7.3 (6.5 to 8.1)** |

No neural network was tried. Two studies found that simple methods mostly match or beat them at this job (`SOURCES.md`).

**Settings.** `python -m nextsong tune` changes one setting at a time. The film clue matters most: without it, 0.8 points are lost. No other single change won or lost more than 0.4 points. "One listener counts once per pair" was 0.1 points better than the chosen "at most twice": too small to matter.

**A choice that is not from the data.** Two versions of one song, such as a remix, never appear together. That cost up to 0.4 points in the test. We keep it, because five versions of one song are no help to a visitor.

## Search

124 spellings typed by hand, in Latin and Hindi letters: the right song came first 121 times and among the first five 123 times. The list was written by the AI that also wrote the search, so real people's spellings may do worse. The list is `engine/nextsong/typed.tsv`.

## Speed

Chromium on the build machine, processor slowed four times: opening the song list takes 0.7 seconds, in pieces of at most 53 milliseconds. Each typed letter takes at most 15 milliseconds. Not measured on a real phone.

## What these numbers do not show

- **If people like the picks.** A song that somebody did not play next may still have been a good pick. That needs `TASTE-TEST.md` and, later, live ratings.
- **What most Indians listen to.** The 2,382 listeners are ListenBrainz members with 100 or more plays of Indian artists: mostly keen music fans.
- **What people chose themselves.** Some plays were probably chosen by the music apps' own autoplay. The data does not say which.
- **If every clip is the right recording.** Each song's Apple entry was compared with our film and singers. Two known songs still play another song with a similar name: "Jaane Kya" (Zubeen Garg) and "Bhor Bhaye" (Bade Ghulam Ali Khan). Two more are unsure: "Mere Kol" (Prabh Gill) and "Charkha" (Javed Bashir).
- **How often the site has the song.** Its 12,000 songs cover 63% of all plays in the data, and 68% of those in the last twelve months. Search says so when a song is missing.

## How to repeat it

```bash
make -C engine check
```

This fails if a number differs from `results.json`. The other numbers come from these steps, run in `engine/`:

```bash
.venv/bin/python -m nextsong extra
```

```bash
.venv/bin/python -m nextsong tune
```

The first prints the other methods, the typed spellings and how many ratings a live comparison needs. The second prints the settings.
