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

No neural network was in this comparison. Two were tried later in the lab and left out: "A small Transformer against today's engine" and "Vectors for songs that nobody has played", both below. Two studies found that simple methods mostly match or beat them at this job (`SOURCES.md`).

**Settings.** `python -m nextsong tune` changes one setting at a time. The film clue matters most: without it, 0.8 points are lost. No other single change won or lost more than 0.4 points. "One listener counts once per pair" was 0.1 points better than the chosen "at most twice": too small to matter.

**A choice that is not from the data.** Two versions of one song, such as a remix, never appear together. That cost up to 0.4 points in the test. We keep it, because five versions of one song are no help to a visitor.

## Search

124 spellings typed by hand, in Latin and Hindi letters: the right song came first 121 times and among the first five 123 times. The list was written by the AI that also wrote the search, so real people's spellings may do worse. The list is `engine/nextsong/typed.tsv`.

## Speed

Chromium on the build machine, processor slowed four times: opening the song list takes 0.7 seconds, in pieces of at most 53 milliseconds. Each typed letter takes at most 15 milliseconds. Not measured on a real phone.

## Better picks (24 December 2026)

The steps of `ML-PLAN.md`, measured on **rebuilt data**: 217,523 songs, 2,382 listeners with new numbers. So these figures cannot be compared with the ones above, only with each other, and they are not in `results.json`. Five picks each, the average of all listeners, 95% ranges in brackets. "Tuning" is May to July 2026, where settings were chosen. "Check" is August to December, looked at once.

**On the site now**

| What | Months | Before | After | Difference | Picks in another language |
|---|---|---|---|---|---|
| Songs nobody had played before: factors for language and years apart | tuning and the nine months before | | 6.92% | +0.15 (+0.01 to +0.28) | −4.2 points |
| The same | **check**, 624 listeners | 4.91% | 5.19% | **+0.28 (+0.05 to +0.54)** | −3.9 points (−4.4 to −3.5) |
| More songs for thin languages, effect on all other picks | tuning | 13.80% | 13.79% | −0.01 (−0.03 to 0.00) | +0.12 points |
| The same | **check** | 12.76% | 12.77% | 0.00 (0.00 to +0.01) | +0.15 points (+0.09 to +0.23) |

- Six sets of facts were tried for chart songs. The simplest was the steadiest and was taken. All facts together: +0.25 (−0.07 to +0.57).
- The gate's numbers can be repeated with `python -m nextsong chart --check`. That is no new look: nothing may be changed because of it.

**Tried and left out.** Tuning months only, on a first version of the data. The first line that fails is the end: the check months were not looked at.

| What | Difference |
|---|---|
| Learned clues inside the engine, for songs with plays | −0.11 (−0.34 to +0.13) |
| SLIST alone, and with a share of 20% | −3.30; +0.01 (−0.33 to +0.35) |
| V-STAN alone, and with a share of 20%, from single songs | −4.50; −1.06 |
| Learned blend of all signals of a pair | −1.08 (−1.54 to −0.66) |
| Learned from real moments, facts and signals of the engine | +0.40 (+0.06 to +0.76) * |
| The same, only with what the lists can hold | from −0.27 to +0.12, all ranges include 0 * |
| Boosted trees on the same moments | +0.25 (−0.15 to +0.68) * |
| A listener's own taste alone: singer, years, language | +0.34 (+0.07 to +0.63) |
| Own taste on top of learned moments | +0.69 (+0.30 to +1.10) against +0.40 without it, so about +0.3 * |

\* The facts here included years and languages from Apple, and the best of about 20 variants stands here. The true gain is probably smaller. Before anything of this is used, repeat it with open facts.

**More listeners** (tuning, the same songs each time): 25% of the listeners 11.6%, 50% 12.9%, 75% 13.2%, all 13.6%. The public data has up to 3,747 listeners instead of 2,438 if the limits in `choose.py` are lowered, but only 4% more plays.

## International songs (24 December 2026)

Songs by artists from outside South Asia, that the same 2,382 listeners play. **Rebuilt data once more**, so these figures compare only with each other. Strangers as above: five turns, the engine learns from the other listeners and only from earlier months. "Tuning" is May to July 2026, "check" August to December, looked at once, after everything was settled. Five picks, the average of all listeners, 95% ranges in brackets.

**How many are there?** 40.4 million plays of 2 million foreign songs, five times as many as of Indian songs. The engine learns from 15,856,671 of them: those of the 15,890 songs with 40 listeners or more.

| Different listeners at least | 10 | 20 | 30 | 40 | 60 | 80 | 100 | 150 | 200 |
|---|---|---|---|---|---|---|---|---|---|
| Foreign songs | 94,435 | 39,067 | 23,346 | 15,954 | 9,389 | 6,213 | 4,377 | 2,244 | 1,354 |

The 2,000 best known ones have about 160 listeners or more. Songs with fewer than 40 were not measured.

**The gate: passed.** Check months, 2,000 foreign songs beside 12,000 Indian ones.

| After | Moments, listeners | Song Next Door | Compared with | Difference |
|---|---|---|---|---|
| an Indian song | 47,355, 1,020 | 13.21% | the page without foreign songs: 13.21% | **0.00** |
| a foreign song | 41,919, 948 | **13.88%** (12.84 to 14.99) | most played foreign songs: 1.50% | **+12.38** (11.31 to 13.54) |
| | | | same artist: 10.56% | **+3.32** (2.67 to 4.01) |
| a foreign song, the album changes | 38,948, 941 | 8.54% (7.86 to 9.25) | most played foreign songs: 1.56% | +6.99 (6.27 to 7.72) |
| | | | same artist: 7.19% | +1.35 (0.81 to 1.91) |

- The first line is 0.00 because of a rule: after an Indian song only the Indian songs of the visit count, so nothing changes there. On the tuning months the foreign songs of the visit were allowed to help at first: −0.03 (−0.11 to +0.03). That was no gain, so the rule came in, before the check months were looked at. After a foreign song only foreign ones count; that made +0.10 (−0.03 to +0.22) on the tuning months.
- No foreign song is among the picks of an Indian song. After a foreign song 0.2% of the picks are Indian. When the next song really was an Indian one, the picks had it in 0.07% of the cases: people change over, but not to a certain song.
- Size, not quality, sets the cut at 2,000. With 14,000 foreign songs the result was 14.59% (13.54 to 15.65), +6.07 over "same artist" (5.30 to 6.85). After songs with only 20 to 29 listeners among the learners it was right in 20.4% of the cases, "same artist" in 11.9%.
- On the tuning months the picks after a foreign song had 14.78% with a lead of 2.88 (2.03 to 3.75), before the rule.

To repeat it: `engine/nextsong/world.py` reads the songs, `world_gate.py` holds both questions.

## Does the engine know when it is right? (25 December 2026)

Tried for step C4 of the lab: at most three levels in plain words beside the picks. **Left out.** Tuning months only, and the check months stayed closed. The engine learned from plays before May 2026. The levels were set on May and June with one half of the listeners and tested on July with the other half, both ways round: 31,651 moments, 917 listeners. Everything below is in `engine/lab/results/sure-tune.json`, and `python -m lab run sure` makes it again. "Right" is among five picks. A next song that the site does not have counts as wrong.

| Level, by the score of the five picks | Moments | Right | Right when the album changes |
|---|---|---|---|
| high: at least 1 of 5 | 5.5% | 23.4% (19.4 to 27.3) | 6.0% (3.7 to 8.7) |
| middle | 21.2% | 10.2% (9.0 to 11.4) | 5.8% (5.0 to 6.7) |
| low: under 1 of 12 | 73.2% | 5.4% (4.9 to 5.9) | 4.0% (3.6 to 4.4) |

- **The scores are honest after a simple correction.** What they say and what comes true differ by 0.8 points on average. Without the correction the scores are too low, by 5.2 points.
- **But they know only one thing: that somebody plays an album.** For the same listener "high" beats "middle" by 6.0 points (2.8 to 9.4, range for 3 ideas). When the album changes, nothing is left: −0.7 (−3.0 to +1.8). In 36% of the "high" moments the next song came from the same album, in 4% of the "low" ones.
- **It does not hold for everybody.** In 5 of 10 groups by language and fame the lead of "high" is not clear: Punjabi, Tamil, Malayalam, and the Indian songs 1 to 4,000. Telugu has too few listeners.
- "High" would stand on 2,467 of 12,634 Indian song pages, but only on 12 of the 1,000 best known ones.
- The rule for showing it was written before the levels were tested: a clear lead in all groups, and also when the album changes. Both failed.

**"In 8 of 10 cases the next song is in this list": how long is the list?** For moments whose next song is on the site. The promise was set on one half of the listeners and kept by the other.

| After | 5 songs hold it in | 20 songs | 100 songs | Songs needed for 5 of 10 | Songs needed for 8 of 10 | Kept in July |
|---|---|---|---|---|---|---|
| an Indian song | 14.8% | 23.4% | 38.6% | 216 | **1,618** | 79.7% (78.4 to 81.0) |
| an international song | 15.2% | 24.2% | 40.2% | 199 | **1,930** | 81.8% (80.1 to 83.6) |

A list that grows and shrinks with the scores is no shorter on average, and it had 100 songs or fewer in none of the cases. No language and no level of fame gets by with fewer than 1,500 songs. So there is no song for which such a list is short.

## How fast the lists get old (25 December 2026)

For every month from August 2024 to July 2026 the engine was made as it would have been then, with its own choice of 12,000 songs, from plays before that month. Old and new engines guessed the same moments of strangers, five picks. Here a moment counts as wrong when one of its songs is not on the list, so the shares are lower than in the other tables. `engine/lab/results/drift-tune.json` holds everything, `python -m lab run drift` makes it again (45 minutes). The check months stayed closed.

| Age of the lists | Right, May to July 2026 | Lost against new lists | Of that because a song is missing | Lost in the 21 months before | After an international song, May 2026 |
|---|---|---|---|---|---|
| new | 8.1% | | | | 3.4% |
| 1 month | 7.6% | 0.5 (0.3 to 0.8) | 0.3 | 0.9 (0.7 to 1.1) | 0.3 (0.1 to 0.4) |
| 2 months | 6.9% | 1.3 (1.0 to 1.6) | 0.8 | 1.4 (1.1 to 1.8) | |
| **3 months** | 6.2% | **1.9 (1.5 to 2.4)** | 1.5 | 1.9 (1.5 to 2.2) | 0.3 (0.1 to 0.5) |
| 6 months | 5.3% | 2.9 (2.3 to 3.5) | 2.5 | 2.7 (2.3 to 3.1) | 0.3 (0.1 to 0.5) |
| 12 months | 4.1% | 4.1 (3.5 to 4.7) | 3.5 | 3.5 (3.1 to 4.0) | 0.5 (0.2 to 0.7) |

- **After three months a quarter of the right picks is gone, after a year half.** Most of it is new songs that the old lists do not have. International songs last much longer, but the data has none with fewer than 40 listeners, so some new ones are missing in this count.
- It is age, not size. New lists learned from more plays, because the data grew. A new engine with only as many plays as the old one still wins by 1.8 (1.4 to 2.3) after 3 months and by 3.4 (2.8 to 4.0) after 12.
- **So: make the lists again every month or two, after three months at the latest.** No model tried so far gained that much, though those gains were measured only on songs of the list.

**Which sign tells it?** "Old" means at least half a point lost, whole range above 0. Limits were chosen on 2025 and before, and tested on January to July 2026: 84 pairs of an engine and a later month, 81 of them old.

| Sign | Limit | Old ones found | False alarms, 2025 and before | False alarms, 2026 |
|---|---|---|---|---|
| Age of the lists | 3 months | 70 of 81 | 1 of 18 | 0 of 3 |
| Plays of songs that the list does not know, by singers that it knows | +4.3 points | 67 of 81 | 0 of 18 | 0 of 3 |
| Change of the languages | 8.8 of 100 plays | 0 of 81 | 0 of 18 | 0 of 3 |

- The calendar does as well as the best sign. The unknown songs are a second pair of eyes, for a month in which many new songs come out. The languages say nothing: in 1 of 20 cases two halves of the same month's listeners differ by 8.8 of 100 plays through luck, more than in any real pair.
- **Weak:** in 2026 only three pairs were still good, so "no false alarm" there means little. The pairs overlap, they are not 84 separate tests. Through luck alone the second limit is reached in 0.4% of the cases.

The report of `python -m lab.drift_report` uses these limits with public data. It looks at all members of ListenBrainz, not at the 2,382 of this test, and nobody has tested the limits there.

## Taste that learns on the own device, and learning together (25 December 2026)

Tried for step C5 of the lab. **Left out, both.** Tuning months only (May to July 2026); the check months stayed closed. Five picks, average of all listeners, strangers, 95% ranges for one idea unless it says otherwise. Engines and facts are open data only, for the 14,634 songs of the site. `engine/lab/results/device-tune.json` and `federated-tune.json` hold everything; `python -m lab run device` (4 minutes) and `run federated` (36 minutes) make them again.

**The model:** 203 numbers over language, years, how well known, singer, composer and three sound values (onsets per second, danceability, loudness). They put the engine's 100 best songs in another order. They learn from the same person's plays of September 2025 to April 2026. A play is a like. The other songs of the engine's list are a weak "no".

**The gate, written before the first look:** after an Indian song at least +0.5 points, whole range above 0 after correction for the number of ideas, and the same where the album changes. A line of its own for songs that the person had not played before, because the site wants to show new songs.

| Lead over today's picks, after an Indian song | All moments | Album changes | **Song not played before** | Song played before |
|---|---|---|---|---|
| Today, right | 13.80% | 7.79% | 11.21% | 16.47% |
| **Own device** | +0.32 (+0.14 to +0.52) | +0.24 (+0.07 to +0.41) | **−0.17 (−0.39 to +0.04)** | +0.77 (+0.39 to +1.17) |
| Own device, corrected range (30 ideas) | 0.00 to +0.65 | −0.05 to +0.53 | −0.55 to +0.15 | +0.14 to +1.44 |
| Own device, without sound | +0.23 (+0.06 to +0.42) | +0.16 (−0.01 to +0.32) | −0.24 (−0.46 to −0.04) | +0.54 (+0.20 to +0.87) |
| Learned centrally, the same for everybody | +0.05 (−0.15 to +0.25) | +0.22 (+0.01 to +0.43) | −0.05 (−0.29 to +0.20) | +0.21 (−0.15 to +0.60) |
| Central, then own device | +0.22 (−0.02 to +0.47) | +0.39 (+0.15 to +0.63) | −0.22 (−0.51 to +0.05) | +0.70 (+0.24 to +1.20) |

- **The gate is not passed:** the lead is too small, and with the corrected range it is not clear where the album changes.
- **For new songs there is no gain.** All of it comes from songs that the person knows already. For a site that wants to show new songs this is no win, even if the first column were larger.
- A third of the people asked (36%) had no usable earlier plays, so nothing changed for them. For the others alone the lead is +0.49 (+0.20 to +0.80), and for new songs −0.27 (−0.61 to +0.06). This was looked up after the first result and decides nothing.
- **Sound adds a little:** +0.09 (+0.01 to +0.17) for the own device, not clear after correction (−0.04 to +0.22). After an international song, where 85% of the songs have sound facts, the model with sound had −0.04 (−0.27 to +0.19) and the one without +0.12 (−0.01 to +0.26).
- **A small leak, found in a review afterwards:** the three sound values were picked with the shipped lists and moods, which know all months. The learning together below uses them too. The gate was missed all the same.
- It fits the try of 24 December: +0.34 alone, with other data and years from Apple.
- The settings came from the months before May. There the same model had looked better, with moments of the engine's list only and as the best of about 50 variants.
- **Size and time are no obstacle:** 203 numbers are 812 bytes, and learning took 4.5 thousandths of a second for the middle person, 21 at most (Python on our machine, 177 people). A phone's browser was not measured, because the gate was not passed.

**Learning together: a simulation, nothing ran on real devices.** About 700 real learners in each turn played the devices. Each computes a change on its own plays, cuts it to a fixed length, adds noise itself and sends that. Epsilon counts for all plays of a person and all rounds together (delta 0.00001). Smaller is more private. As a rule of thumb 1 is strong, 10 weak, and from 30 on it promises next to nothing. Lead of the shared numbers alone over today, all moments after an Indian song:

| People who teach | Epsilon 1 | 3 | 10 | 30 | 100 | No noise |
|---|---|---|---|---|---|---|
| 100 | −0.96 (−1.22 to −0.71) | −0.11 | −0.05 | +0.03 | +0.06 | +0.01 |
| 200 | −0.48 (−0.67 to −0.29) | −0.11 | 0.00 | +0.06 | +0.06 | +0.01 |
| 400 | −0.22 (−0.38 to −0.05) | −0.07 | +0.02 | +0.03 | +0.04 | +0.01 |
| all, 691 to 715 | −0.12 (−0.26 to +0.02) | −0.06 | **+0.02 (−0.07 to +0.12)** | +0.06 | +0.07 | +0.01 (−0.15 to +0.17) |
| *2,382, extrapolated* | −0.03 | +0.03 | +0.05 | | | |
| *10,000, extrapolated* | 0.00 | +0.03 | +0.08 | | | |
| *100,000, extrapolated* | +0.04 | +0.09 | +0.05 | | | |

Every range without brackets here includes 0; they stand in the result file. The gate (epsilon 10, everybody, +0.5) is not passed: corrected range −0.14 to +0.18.

- **Privacy is not what stops it. There is nothing to gain:** learned in one place, with no privacy at all, the shared numbers bring +0.05. The finer measure says the same: the average surprise about the next song is 3.988 when learned centrally, against 3.991 for today's order with better scaled points, which changes no pick.
- **Privacy can do harm, though:** with strong privacy and few people the noise makes the picks clearly worse. A small site with 100 people would lose a point at epsilon 1. "0.00" in the lower rows means that the noise no longer hurts, not that something was learned.
- **The rows in italics are an extrapolation.** The noise is exactly the one that so many people would make together, but the changes are those of the 700. What more people could teach is missing.
- If noise is added only once to the sum, epsilon 1 has +0.08 (−0.05 to +0.22) with 700 people. That needs [a protocol in which the server sees only the sum](https://eprint.iacr.org/2017/281), and trust in it.
- Going on from the shared numbers on the own device gives +0.27 to +0.33 with everybody at every epsilon: about the +0.32 of the own device alone.

**How the sums are made:** [federated averaging](https://arxiv.org/abs/1602.05629). Two people count as neighbours whatever they played, so their changes may be twice the clip length apart. Normal noise in several rounds adds up exactly ([Dong, Roth and Su](https://arxiv.org/abs/1905.02383), corollaries 2.13 and 3.3; [Balle and Wang](https://arxiv.org/abs/1805.06530), theorem 8). Google's `dp-accounting` 0.7.0 gave the same epsilon in five cases, to four decimals.

**Weak:**
- **Nobody ever saw the lists.** Most songs that were "passed over" were never refused, and the data has no skips. Real likes and skips may teach more.
- Few plays: the middle person taught with 21 moments after an Indian song.
- "Not played before" means: not in this person's data before May.
- Only 2,595 of 14,634 songs have an open year, and 3,231 have sound facts.
- 2,382 people could not be reached: a fifth is kept for the final test, others have too few plays. In the simulation rounds and clip were chosen on public data; a real site would pay for such trials with privacy.

<!-- ask: written by python -m assistant report -->
## A small Transformer against today's engine (29 December 2026)

A sequence model reads the whole visit in its order and guesses the next song (the SASRec kind: two layers, 1.7 million numbers, trained on the processor). Same strangers, same songs, same rules of the site as today's engine. 65,413 moments of 1,015 listeners, May to July 2026, five picks, plain 95% ranges. Experiment `sequence`.

**The gate, written before the first look:** the model's *lists*, mixed with the engine, beat the engine. Only lists can go to the site without anything new there: other files `next/<n>.json`. For the lists the model is asked about each song alone.

| Way | Right | Lead over the engine, in points |
|---|---|---|
| Today's engine | 15.30% | |
| **Model lists and engine (the gate)** | 15.42% | **+0.12 (−0.05 to +0.31)**; corrected for 35 ideas −0.17 to +0.44 |
| Control: item-kNN lists and engine | 15.37% | +0.07 (−0.07 to +0.22) |
| Model reads the visit, mixed with the engine | 15.68% | +0.38 (+0.16 to +0.59); corrected +0.03 to +0.74 |
| Model alone | 14.26% | −1.04 (−1.42 to −0.66) |
| Model lists alone | 13.88% | −1.43 (−1.76 to −1.07) |
| Item-kNN alone | 12.97% | −2.33 (−2.70 to −1.97) |
| Nearest visits | 12.91% | −2.39 (−2.71 to −2.05) |
| Same artist | 9.82% | −5.48 (−6.26 to −4.71) |

- **The gate is not passed. The lists stay as they are,** and the check months were not looked at.
- The lists are no better than the simple control with item-kNN: +0.05 between the two (−0.10 to +0.21).
- **One hint:** the model that reads the whole visit, mixed with the engine, has a small lead that just holds after correction. It was not the gate, so it proves nothing. It would also need the model in the browser or on a server. Whoever wants it writes it down as a gate first and tests it on months that nobody has seen.
- The practice had promised +0.40 for the lists. A third of that came true, because the practice chose settings and shares on its own 154 people.

### Learning from the engine's mistakes: DPO and BPR

After the first training a second one, two rounds long. It teaches: the song really played next is better than eight songs that today's engine ranks high and that this visit does not have ("hard" songs). Softmax-DPO is the loss from a [paper about language models](https://arxiv.org/abs/2406.09215), BPR the older idea. The rival has the same second training with the normal loss. Experiment `preference`, a family of its own with 12 ideas. **Gate:** DPO lists and engine beat both the normal loss and the engine.

| Second training | Model alone, lead over the engine | Its lists and engine, over the engine | Its lists and engine, over the normal loss |
|---|---|---|---|
| Normal loss | −0.98 (−1.35 to −0.61) | +0.16 (−0.01 to +0.34) | |
| **DPO, hard songs (the gate)** | −2.70 (−3.11 to −2.28) | −0.07 (−0.20 to +0.07) | **−0.22 (−0.36 to −0.10)**, corrected −0.45 to −0.04 |
| DPO, songs drawn by chance, as in the paper | −1.59 (−1.97 to −1.19) | −0.01 (−0.17 to +0.15) | −0.17 (−0.33 to −0.02), corrected −0.43 to +0.05 |
| BPR, hard songs | −12.01 (−12.81 to −11.23) | −0.02 (−0.11 to +0.08) | −0.17 (−0.33 to −0.03), corrected −0.42 to +0.04 |

- **Not passed. DPO with hard songs is even worse than the normal loss,** also after correction.
- A likely reason, not tested: a song that the engine ranks high and that was not played next is often a good pick all the same. Nobody saw it and refused it. The model learns to push such songs away. Real likes and dislikes would be another matter.

**Weak:**
- **Today's engine has a small advantage:** its settings were once chosen on May to July 2026, the months of this test, and those of the model were not.
- One seed on the tuning months. In the practice a second seed gave +0.33 instead of +0.40.
- Settings came from 20 practice trainings of one fifth of the people, February to April (`docs/lab-sequence-practice.json`). A larger model was trained, but its test needed too much memory. More data was not available.
- **No learning curve:** it would have taken more than 40 minutes on the busy machine. So nobody knows if ten times more listeners would turn the result.
- The model was made for the processor. A graphics card allows a larger one; that way is prepared and was never tried.

## Vectors for songs that nobody has played (29 December 2026)

For a song without plays the site has a small rule: same film or singer, language, years apart, how well known. Here a small neural net learns to put such a song near the songs that listeners would play around it. It reads the open facts and a text of them (as a vector of EmbeddingGemma 2, without the moods), and three sound values where they exist. The way is called contrastive learning. Five picks, strangers, May to July 2026, experiment `newborn`.

**Two questions.** *Hidden* songs are known songs whose plays were taken away, whole films at a time: many, but only a stand-in. *Really new* songs had no play by any learner before May: the real case, but few. **The gate, written before the first look:** text and facts, mixed with the rule, beat the rule on hidden songs. The file also said: on really new songs the lead must not be below 0 if this is ever to be used.

| Lead over today's rule, in points | Hidden songs: 38,022 moments | Really new: 471 moments |
|---|---|---|
| The rule, right | 5.92% | 5.93% |
| Text and rule | +0.51 (+0.30 to +0.72) | −1.43 (−2.94 to −0.32) |
| Facts and rule | +0.72 (+0.47 to +0.98) | −1.69 (−3.62 to −0.05) |
| **Text, facts and rule** | **+1.00 (+0.73 to +1.28)** | **−1.96 (−3.81 to −0.40)** |
| The same, corrected range (14 ideas) | +0.58 to +1.43 | −5.00 to 0.00 |
| Text, facts, sound and rule | +1.06 (+0.79 to +1.33) | −1.16 (−3.28 to +0.82) |
| Text and facts, without the rule | −0.14 (−0.52 to +0.24) | −4.92 (−8.23 to −1.96) |

- **Not for the site. The gate is passed, the condition for use is not.** The check months were not looked at.
- **For really new songs nothing is decided.** Only people with three such moments or more count, and that leaves 63 of 224. Among these 63 the two ways differ in 13 moments of 5 people: 11 for the rule, 2 for the vectors. Among all 224 they differ in 20 moments of 12 people: 12 for the rule, 8 for the vectors, and the lead would be +1.46 (−0.31 to +3.55). This was counted after the result and decides nothing (`python -m lab.new_people` counts it again). It shows how thin the ground is: the sign depends on who counts.
- **Hidden songs are a doubtful stand-in.** A known song without its plays still has known neighbours from its time. Why the two columns differ was not examined.
- The share of the vectors in the mixture is 80%, chosen on hidden songs of other people. The column "really new" uses the same share, because the site could not know a better one. Its rows were added after the first look: the first table let these songs choose their own share, which was 0, and showed a harmless 0.00.
- Sound adds nothing clear, as in the practice.
- The rule's four numbers were learned from August 2025 to July 2026, also from these people. That helps the rival. EmbeddingGemma may have read about later hits. That helps the vectors.
- **Small leaks, found in a review afterwards:** the 14,634 songs were chosen with all months, so "really new" means new songs that became known enough for the site. The three sound values were picked with the shipped lists and moods, which know all months; the gate has no sound in it. For up to 654 songs only the plays could tell the language, and a hidden song kept that language. The rule and the vectors both used it.
- **What would decide it:** more really new songs. August to December has some, but looking there costs one of the few looks that are left. Months after December 2026 need a newer data file.

## Moods named by two language models

Written by `python -m assistant moods` from `ask-results.json`. gemma-4-31b-it and deepseek-v4.1-flash-1214 read the open facts of 14,634 songs. They answered for 14,634 and 14,634, and said "not sure" 1,728 and 5,748 times. Both knew 8,696 songs. A mood counts only if both named it. Cost of all calls, trial included: 0.71 dollars.

**The test without a human (gate 2 of `ML-PLAN.md`, step 5).** Around a sad song, are more of the songs that people play sad than around a look-alike? A look-alike has the same language and decade, is about as well known, and both models knew it. Songs of the same film or with a shared singer do not count. A mood stays if it has 20 songs or more and the whole 95% range is above 1. As a check of the test, invented moods were tried: 2 of 105 passed.

| Mood | Songs in the test | Times more often than look-alikes | | Agreement of the models |
|---|---|---|---|---|
| romantic | 2,609 | 2.0 (1.9 to 2.2) | stays | 88% |
| party | 1,522 | 4.3 (3.8 to 4.8) | stays | 81% |
| rap | 1,103 | 7.7 (5.8 to 10.3) | stays | 89% |
| sad | 785 | 2.8 (2.6 to 3.0) | stays | 68% |
| happy | 543 | 2.6 (2.4 to 2.9) | stays | 53% |
| heartbreak | 465 | 2.1 (1.8 to 2.3) | stays | 71% |
| calm | 422 | 2.4 (2.1 to 2.9) | stays | 43% |
| inspiring | 302 | 3.2 (2.7 to 3.8) | stays | 72% |
| devotional | 126 | 27.2 (16.5 to 47.0) | stays | 71% |
| rain | 91 | 3.1 (1.5 to 5.2) | stays | 84% |
| funny | 70 | 2.9 (1.6 to 5.0) | stays | 44% |
| sufi | 69 | 8.9 (6.8 to 12.0) | stays | 63% |
| ghazal | 66 | 10.7 (7.7 to 30.3) | stays | 75% |
| wedding | 50 | 16.1 (7.2 to 32.7) | stays | 60% |
| travel | 46 | 2.5 (1.6 to 3.9) | stays | 55% |
| family | 33 | 26.7 (1.3 to 90.7) | stays | 68% |
| patriotic | 31 | 53.0 (15.2 to 157.5) | stays | 75% |
| classical | 28 | 9.3 (1.9 to 43.1) | stays | 65% |
| folk | 67 | 1.7 (0.8 to 4.1) | goes | 52% |
| friendship | 31 | 2.9 (0.0 to 11.4) | goes | 62% |
| qawwali | 25 | 0.0 (0.0 to 0.0) | goes | 76% |
| garba | 7 | - | too few songs, 20 are needed | 70% |
| lullaby | 5 | - | too few songs, 20 are needed | 69% |
| holi | 3 | - | too few songs, 20 are needed | 89% |

**18 of 24 moods stay, on 7,922 songs.** The other songs have none, and the assistant must be able to say so. Where only one of the two models named a kept mood, the effect is mostly smaller: romantic 1.3 (1.2 to 1.4), sad 1.5 (1.3 to 1.6), heartbreak 1.4 (1.2 to 1.7), happy 1.5 (1.4 to 1.6), calm 1.6 (1.5 to 1.8), inspiring 1.5 (1.2 to 1.8), funny 3.2 (2.4 to 4.2), party 1.4 (1.3 to 1.6), wedding 3.2 (2.0 to 4.7), travel 2.0 (1.1 to 3.2), sufi 1.7 (1.0 to 2.5), rap 1.6 (1.3 to 2.0). These are left out.

| Kept moods by language | Passed | Not passed there |
|---|---|---|
| Hindi and Urdu | romantic, sad, heartbreak, happy, calm, inspiring, party, wedding, rain, devotional, patriotic, travel, sufi, ghazal, classical, rap | funny 2.2 (0.9 to 4.2) |
| Punjabi and Haryanvi | romantic, sad, party, rap | heartbreak 3.2 (0.6 to 7.4) |
| Tamil, Telugu, Malayalam, Kannada | romantic, happy, calm, inspiring, party, rap | sad 2.3 (0.8 to 4.2), rain 1.5 (0.6 to 3.1) |
| International | romantic, sad, heartbreak, happy, calm, inspiring, party, rap | - |

**What this does not show:** that a mood is right for one certain song. It shows that songs with the same mood belong together for listeners. With so many moods tested at once, one could pass by luck. Nobody has checked them by ear yet: a list of 60 well-known songs waits for the owner.

## Which search finds more songs for a wish

Written by `python -m assistant compare`. The wishes were made from data by fixed templates in English, Hinglish and Hindi letters (200, 100 and 100 of each kind at most to choose settings, as many others for these numbers: 200, 100 and 100). 95% ranges in brackets.

| Search | One song in mind: among five | Singer, film, language, decade: right among ten | Mood: among the songs played around the ten |
|---|---|---|---|
| Filters without moods, best known first | 51.0% (44.5% to 58.5%) | 94.3% (89.7% to 98.2%) | 12.7% (9.9% to 15.9%) |
| Filters | 50.5% (44.0% to 57.5%) | 94.3% (89.7% to 98.2%) | 21.9% (18.3% to 25.9%) |
| Today's search box | 81.5% (76.0% to 87.0%) | 4.8% (2.6% to 7.3%) | 0.4% (0.1% to 0.7%) |
| Words | 90.0% (85.5% to 94.0%) | 78.9% (72.7% to 84.8%) | 13.6% (10.4% to 16.9%) |
| Meaning (Qwen3) | 92.0% (88.0% to 95.5%) | 41.2% (35.4% to 47.1%) | 4.8% (3.0% to 6.7%) |
| Meaning (EmbeddingGemma 2) | 94.0% (90.5% to 97.0%) | 56.4% (50.1% to 62.6%) | 9.8% (7.0% to 12.9%) |
| Words and meaning | 98.0% (96.0% to 99.5%) | 76.3% (70.4% to 82.0%) | 13.7% (10.4% to 17.3%) |
| Words and filters | 80.0% (74.0% to 85.5%) | 95.6% (91.5% to 98.9%) | 22.4% (18.6% to 26.4%) |
| Words, meaning and filters | 95.5% (92.5% to 98.0%) | 96.7% (93.1% to 99.4%) | 22.7% (18.9% to 26.8%) |
| The same and a reranker | 97.0% (94.5% to 99.0%) | 95.6% (92.3% to 98.3%) | 22.5% (18.7% to 26.6%) |
| Words, texts without moods | 90.0% (85.5% to 94.0%) | 78.9% (72.7% to 84.8%) | 8.5% (6.0% to 11.3%) |
| Meaning (EmbeddingGemma 2), texts without moods | 95.0% (92.0% to 97.5%) | 60.3% (54.2% to 66.1%) | 8.5% (6.0% to 11.3%) |

Difference to "Words, meaning and filters", in points:

| Search | One song | Facts | Mood |
|---|---|---|---|
| Filters without moods, best known first | -44.5 (-51.0 to -37.5) | -2.3 (-5.9 to +0.8) | -10.0 (-13.1 to -7.1) |
| Filters | -45.0 (-51.5 to -38.0) | -2.3 (-5.9 to +0.8) | -0.8 (-1.5 to -0.1) |
| Today's search box | -14.0 (-20.5 to -8.0) | -91.9 (-95.9 to -87.0) | -22.3 (-26.3 to -18.6) |
| Words | -5.5 (-10.0 to -1.5) | -17.8 (-23.9 to -12.2) | -9.1 (-12.6 to -6.0) |
| Meaning (Qwen3) | -3.5 (-8.0 to +0.5) | -55.5 (-61.7 to -49.3) | -17.9 (-21.8 to -14.4) |
| Meaning (EmbeddingGemma 2) | -1.5 (-5.5 to +2.5) | -40.3 (-46.6 to -34.2) | -12.9 (-16.5 to -9.6) |
| Words and meaning | +2.5 (-0.5 to +5.5) | -20.3 (-26.2 to -15.1) | -9.0 (-12.4 to -5.9) |
| Words and filters | -15.5 (-20.5 to -10.5) | -1.0 (-3.7 to +1.4) | -0.3 (-0.9 to +0.2) |
| The same and a reranker | +1.5 (+0.0 to +3.5) | -1.0 (-2.4 to +0.5) | -0.2 (-0.7 to +0.4) |
| Words, texts without moods | -5.5 (-10.0 to -1.5) | -17.8 (-23.9 to -12.2) | -14.2 (-17.7 to -11.0) |
| Meaning (EmbeddingGemma 2), texts without moods | -0.5 (-4.5 to +3.5) | -36.3 (-42.5 to -30.4) | -14.2 (-17.4 to -10.9) |

By way of writing (one song / facts / mood):

| Search | English | Hinglish | Hindi letters |
|---|---|---|---|
| Filters without moods, best known first | 44% / 92% / 18% | 58% / 94% / 9% | 52% / 97% / 11% |
| Filters | 46% / 92% / 26% | 56% / 94% / 20% | 50% / 97% / 19% |
| Today's search box | 97% / 10% / 0% | 73% / 1% / 0% | 74% / 3% / 0% |
| Words | 88% / 77% / 17% | 91% / 82% / 11% | 91% / 78% / 13% |
| Meaning (Qwen3) | 91% / 39% / 8% | 88% / 36% / 1% | 97% / 49% / 5% |
| Meaning (EmbeddingGemma 2) | 99% / 59% / 15% | 91% / 50% / 3% | 92% / 60% / 11% |
| Words and meaning | 99% / 75% / 19% | 95% / 80% / 7% | 100% / 74% / 15% |
| Words and filters | 71% / 95% / 26% | 86% / 95% / 21% | 83% / 97% / 20% |
| Words, meaning and filters | 96% / 97% / 26% | 97% / 96% / 21% | 94% / 97% / 21% |
| The same and a reranker | 97% / 97% / 26% | 97% / 95% / 21% | 97% / 95% / 20% |
| Words, texts without moods | 88% / 77% / 13% | 91% / 82% / 5% | 91% / 78% / 7% |
| Meaning (EmbeddingGemma 2), texts without moods | 99% / 62% / 12% | 91% / 57% / 3% | 95% / 62% / 10% |

The settings were chosen on the other half: EmbeddingGemma 2 for the meaning, {'k': 60, 'meaning': 1.0, 'filters': 4.0, 'beside': 0.3, 'strict': False, 'reranker': 1.0}, words {'title': 2.0, 'film': 2.0, 'names': 2.0, 'facts': 3.0, 'moods': 1.0, 'known': 0.0, 'frame': 0.2, 'k': 1.2, 'b': 0.5}, weight of the reranker 0.5.

**How to read this.**
- *One song:* half of the wishes have a slip of the finger. Everything is about finding a name again.
- *Facts:* right is what the website's own facts say, and the filters use the same facts. So they have a head start here by construction. The column shows how much words and meaning lose without them. (Words and meaning know only open facts: a year for 2,595 songs.)
- *Mood:* nobody judged the songs. Of the songs that people play around the ten found ones, this share carries the mood. The mood of the found songs themselves does not count, nor do songs of the same film or singers, and a song in another language or decade counts as zero. Only the comparison between the rows means something, and the first row is the zero mark.
- **Not shown:** how people really write, if a mood is right, if anybody likes the songs. The templates and the reading of wishes by rules come from the same hand, which flatters the filters. The golden set with real wishes must repeat this.

### Size of the vectors

| Model | Numbers, bits each | Size | The same ten nearest songs as in full | One song / facts / mood, meaning alone | Joined with words and filters |
|---|---|---|---|---|---|
| Qwen3 Embedding 0.6B | 1024, 32 | 59.94 MB | 100% | 96.0% / 52.5% / 6.0% | 93.5% / 95.2% / 22.6% |
| Qwen3 Embedding 0.6B | 768, 32 | 44.96 MB | 81% | 95.0% / 51.2% / 5.8% | 93.5% / 95.9% / 22.5% |
| Qwen3 Embedding 0.6B | 512, 32 | 29.97 MB | 66% | 94.5% / 45.4% / 5.1% | 94.0% / 95.9% / 22.4% |
| Qwen3 Embedding 0.6B | 256, 32 | 14.99 MB | 49% | 92.0% / 41.2% / 4.8% | 93.5% / 96.3% / 22.4% |
| Qwen3 Embedding 0.6B | 256, 8 | 3.75 MB | 49% | 92.0% / 41.3% / 4.8% | 93.5% / 96.3% / 22.4% |
| Qwen3 Embedding 0.6B | 256, 1, then 8 for the best 200 | 4.21 MB | 49% | 91.5% / 39.9% / 5.4% | 94.0% / 96.7% / 22.4% |
| Qwen3 Embedding 0.6B | 256, 1 | 0.47 MB | 29% | 87.0% / 31.6% / 4.7% | 94.0% / 96.9% / 22.6% |
| Qwen3 Embedding 0.6B | 128, 8 | 1.87 MB | 36% | 90.0% / 32.6% / 4.4% | 94.5% / 96.3% / 22.3% |
| EmbeddingGemma 2 | 768, 32 | 44.96 MB | 100% | 95.0% / 61.5% / 10.2% | 95.0% / 96.8% / 22.8% |
| EmbeddingGemma 2 | 512, 32 | 29.97 MB | 84% | 95.5% / 59.0% / 10.1% | 95.5% / 96.7% / 22.8% |
| EmbeddingGemma 2 | 256, 32 | 14.99 MB | 66% | 94.0% / 56.4% / 9.8% | 95.5% / 96.7% / 22.7% |
| EmbeddingGemma 2 | 256, 8 | 3.75 MB | 67% | 94.0% / 56.7% / 9.7% | 95.5% / 96.7% / 22.7% |
| EmbeddingGemma 2 | 256, 1, then 8 for the best 200 | 4.21 MB | 64% | 94.0% / 55.6% / 9.6% | 96.0% / 96.7% / 22.7% |
| EmbeddingGemma 2 | 256, 1 | 0.47 MB | 33% | 89.0% / 40.6% / 7.7% | 95.5% / 96.8% / 22.6% |
| EmbeddingGemma 2 | 128, 8 | 1.87 MB | 39% | 88.5% / 44.5% / 8.2% | 94.0% / 96.8% / 22.4% |

| File | Size | Compressed |
|---|---|---|
| moods.json | 0.06 MB | 0.01 MB |
| texts.json | 1.43 MB | 0.35 MB |
| vectors-256-1.bin | 0.47 MB | 0.46 MB |
| vectors-256-8.bin | 3.81 MB | 2.92 MB |
<!-- ask: end -->

<!-- graph: written by python -m assistant.graph report -->
## The music graph

Written by `python -m assistant.graph report` from `graph-results.json` and `engine/assistant/graph/checked.tsv`.

It links 14,634 songs with 3,327 films and 9,131 people, with years and languages, from Wikidata and MusicBrainz' core data (both CC0). Each link says where it comes from and, for these two sources, under which number.

**Composers.** Today 9,552 songs name no composer. For 4,200 of them (44%) the graph knows one; 5,352 stay without. In all, 9,230 of 14,634 songs have one now, 63% instead of 35%.

**What is known, by language.** A film is also a series or a game with a soundtrack. "All voices known": Wikidata states for every singer of the song if it is a woman or a man.

| Language | Songs | Composer today | Composer now | Film | Year | A singer with an item | All voices known | Lyricist |
|---|---|---|---|---|---|---|---|---|
| All | 14,634 | 35% | 63% | 50% | 84% | 72% | 48% | 22% |
| Hindi | 6,210 | 37% | 61% | 56% | 86% | 71% | 51% | 33% |
| English | 1,853 | 0% | 91% | 23% | 93% | 98% | 56% | 29% |
| Tamil | 1,752 | 81% | 94% | 96% | 94% | 83% | 59% | 16% |
| Not known | 1,363 | 12% | 21% | 22% | 58% | 50% | 32% | 2% |
| Punjabi | 1,177 | 28% | 38% | 5% | 87% | 59% | 42% | 12% |
| Telugu | 575 | 57% | 94% | 98% | 95% | 85% | 59% | 20% |
| Malayalam | 490 | 57% | 69% | 80% | 77% | 61% | 37% | 7% |
| Urdu | 431 | 21% | 27% | 6% | 60% | 48% | 25% | 3% |
| Kannada | 234 | 56% | 80% | 89% | 79% | 74% | 42% | 7% |
| Bengali | 208 | 5% | 29% | 28% | 58% | 73% | 34% | 10% |
| Haryanvi | 161 | 0% | 0% | 1% | 38% | 1% | 0% | 0% |
| Marathi | 106 | 19% | 72% | 87% | 92% | 89% | 64% | 54% |
| Others | 74 | 1% | 43% | 18% | 70% | 68% | 46% | 38% |

**Where the links come from**

| Link | Where from | Songs |
|---|---|---|
| film | musicbrainz release-group: the recording is on this soundtrack | 6,039 |
| film | listenbrainz: named in listeners' files | 1,274 |
| singers | musicbrainz recording: credited on the recording | 11,154 |
| singers | listenbrainz: named in listeners' files | 3,480 |
| composers | musicbrainz work: the work names its composer or lyricist | 3,558 |
| composers | wikidata film: a composer of the film who is also credited for the song | 1,889 |
| composers | musicbrainz work: the work names a writer, without saying of music or words | 1,264 |
| composers | musicbrainz recording: credited on the recording, and in our list of composers | 943 |
| composers | listenbrainz: named in listeners' files, and in our list of composers | 829 |
| composers | wikidata film: the only composer of the film | 713 |
| composers | musicbrainz work: the work of another recording with this title and these singers | 34 |
| year | musicbrainz recording: first release that is known | 6,615 |
| year | wikidata film: first shown | 5,634 |
| language | song next door: our own list of songs and singers by language | 10,689 |
| language | musicbrainz work: language of the words | 2,022 |
| language | wikidata film: language of the film | 560 |

**How good are the indirect ways?** For some songs MusicBrainz names the composer of the very song (its "work"). There one can see what the other ways would have said:

| Way | Songs to compare | The same people | At least one the same |
|---|---|---|---|
| a composer of the film who is also credited for the song | 1,166 | 97% | 98% |
| credited on the recording, and in our list of composers | 252 | 85% | 91% |
| named in listeners' files, and in our list of composers | 314 | 87% | 90% |
| the only composer of the film | 521 | 90% | 90% |
| the work names a writer, without saying of music or words | 63 | 33% | 57% |
| the soundtrack is credited to this composer | 106 | 74% | 76% |

The soundtrack's credit is wrong too often and is not used alone. The low numbers of the writer come from works that name both a writer and a composer, who are then mostly two people; how often a writer who stands alone made the music cannot be seen here.

Years: 5,171 songs have both the year of their film and a first release at MusicBrainz. In 96% they are at most a year apart, for films before 1990 in 93%. 6,615 songs have only such a first release as their year, so among old songs without a film some are really older.

### Sixty questions of one, two and three steps

The questions are made from the graph itself. So the first line of the table shows only that the tool works: it gave the right answer to 60 of 60. The other lines show what a search without steps finds. The mark is the share of right songs among the first ten (or among as many as there are); questions for a name are left out, which leaves 13, 20, 20 for one, two and three steps.

| Search | One step | Two steps | Three steps |
|---|---|---|---|
| Graph, with the steps given | 100% | 100% | 100% |
| Words | 50% | 45% | 25% |
| Words, texts with the graph's film, composer and year | 54% | 51% | 48% |
| Meaning (Qwen3-Embedding-0.6B) | 23% | 19% | 17% |
| Meaning (embeddinggemma-2) | 44% | 31% | 18% |

The steps were given to the tool. If a language model finds the right steps for a visitor's words is another question, and not measured here.

### Thirty answers looked up again

Thirty songs from answers to these questions, drawn with a fixed seed, were checked link by link on the live pages of the single film, person and recording at Wikidata and MusicBrainz, and in the film's article in the English Wikipedia, because an error of a source cannot be seen in the source itself. A language model read the pages, no person.

**29 of 30 are right, 1 wrong (3%).** 0 could not be decided.

| Kind of error | Answers | Which |
|---|---|---|
| two versions of a song mixed | 1 | Kehdoon Tumhen: three of the singers shown are of a much later version, film and year are of the first; the composer is right |

Most of these links are the strong ones. For the indirect ways the comparison above says more. Where they differ from the work, one sees these kinds of error (examples looked at by hand, not counted): one song of a film by a guest ("Lungi Dance"); a remake or an old tune, where the film's composer stands for the first one ("Aap Jaisa Koi"); one of several composers of a film missing at Wikidata; the composer of the score taken for that of the songs; a composer who only sang ("Dhoom Again"); one member instead of the group ("Kaal Dhamaal"); and works at MusicBrainz that are wrong themselves ("Jhalak Dikhla Ja" of 2006 with the composer of a later remake).

With thirty answers this is a rough number. The questions start from the 6,000 best-known songs, and less known songs have thinner data.

### Size

`graph.json` has 1.05 MB (0.29 MB packed) and is all that the steps need. `graph-numbers.json` has 1.54 MB (0.78 MB packed) and is only read for the sources of the answers shown.
<!-- graph: end -->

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
