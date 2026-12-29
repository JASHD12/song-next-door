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

<!-- ask: written by python -m assistant report -->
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
