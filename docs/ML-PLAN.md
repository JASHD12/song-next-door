# Smarter picks with ML, free for India: plan for the next agent

Written on 24 December 2026 from research and from tests on the shipped data. Steps 1, 2 and 6 and the test of step 4 were done the same day on rebuilt listening data. **What came out is in the table below and in `RESULTS.md`, "Better picks". The gains are much smaller than this plan had hoped**, because its first tests asked if picks agree with our own lists, not what listeners play next.

**Owner, copy this for the next agent:**

> Read AGENTS.md, HANDOVER.md and docs/ML-PLAN.md. Do the first open step of the ML plan, check it as the plan says, and tell me the numbers. Ask me only where section 3 of HANDOVER.md says so.

| Step | What it brings | State |
|---|---|---|
| 1. Data and a fair ruler | Trustworthy numbers for everything below | **Done**, 24 December 2026, on rebuilt data. More listeners help slowly: 75% → 100% of them gives +0.38 points |
| 2. Learned clues | Better picks for new and little-played songs | **Done for chart songs**, 24 December 2026: +0.28 points (0.05 to 0.54), 3.9 percentage points fewer picks in another language. **Dropped** for songs with plays: −0.11 (−0.34 to +0.13). **Vectors for new songs from text and facts, 29 December 2026: left out.** +1.00 (+0.58 to +1.43) on songs hidden as if new, but on 471 moments with really new songs the lead was below 0 and nothing is decided (`RESULTS.md`). Open: card 4 |
| 3. Languages and devotional songs | New songs in 14 languages, more songs in thin ones | **Partly done**, 24 December 2026: 634 more songs, and new songs from Apple's charts of 14 languages (sections 8.2 and 8.3 of `HANDOVER.md`; the table is `chart_songs`, not a column in `new_songs`, because a song can be on two charts). Open: devotional songs (Apple's chart mixes languages), a native speaker for Bhojpuri and Gujarati, which have songs but no button (`NOT_JUDGED` in `words.ts`) |
| 4. Taste on the phone | "Ten for today" | Re-ranking **dropped**: about +0.3 points on top of learned clues, the gate asks for +0.5. Tried again on 25 December with sound facts and a model that learns on the device: +0.32 (+0.14 to +0.52), and −0.17 (−0.39 to +0.04) for songs that the person had not played, so **dropped** again. Open: "Ten for today" |
| 5. Wish box | "Sad Punjabi from the 90s, no remix" | **Moods done**, 25 December 2026: two models named them for all songs, 18 of 24 pass gate 2, on 7,922 songs, for 0.71 dollars (`RESULTS.md`, "Moods named by two language models"). Open: gate 1, people look at a list of 60 songs. The box itself becomes the assistant "Ask for a song" (`engine/assistant/HOW-IT-FITS.md`) |
| 6. Better next-song model | A little better everywhere | **Dropped**, 24 December 2026: no model beat today's engine on the tuning months. **The small Transformer too, 29 December 2026:** its lists mixed with the engine +0.12 (−0.17 to +0.44, corrected), learning from the engine's mistakes (DPO, BPR) made it worse. A hint, no proof: a model that reads the whole visit, mixed with the engine, +0.38 (+0.03 to +0.74), but it would have to run in the browser or on a server (`RESULTS.md`) |
| 7. Learn from real taps | The truth about likes and discovery | **Built and switched off**, 29 December 2026: section 9. Works with pretend visitors. Open: the owner's yes, then 20,000 real ratings. "New to you?" is not built |

When a step ends, write "Done" or "Dropped", the date and the measured result into its line.

---

## 1. Why, and what the owner decided

**The wish:** give listeners in India the value they get from Spotify, at a quarter of its price or less, with ML or AI choosing the songs.

**What the research says**
- [Spotify India](https://www.spotify.com/in-en/premium/) costs ₹139 a month, so a quarter is ₹35. Its AI features (AI DJ, AI playlists) are only in the ₹299 plan.
- An own player is not possible at ₹35. JioSaavn paid [56% of its revenue](https://www.ril.com/sites/default/files/2026-05/Saavn_Media_Limited.pdf) for licences and still lost about ₹54 crore.
- Many people already have full songs for free. Of those who never paid, [42% say free YouTube has all they need](https://www.musicbusinessworldwide.com/files/2026/08/IMIxEY-final-report-How-India-listens-streams-and-pays-for-music-1.pdf). What we can add is the choosing.
- Our kind of method can compete. In a [study with 250 people](https://arxiv.org/abs/1910.12781), mostly from the US, a simple neighbour method got 5.98 of 7 for "I liked this radio" and Spotify's radio 5.37. Spotify won at "I discovered unknown songs that I liked", 5.22 to 4.06. So discovery is where we must get better.

**Decided by the owner on 24 December 2026**
1. A free song finder. Listeners pay ₹0. Full songs play in the free apps they already have. No own player, no paid plan. (The same day the owner also approved YouTube's own, visible player on the website, behind a switch, and a phone app. We still never stream songs ourselves. `HANDOVER.md` section 3 has the rules that hold for all of it.)
2. Taste memory only on the listener's phone. Off until they turn it on, never sent to us, one tap deletes it.
3. AI may label the 12,000 songs once with moods and occasions, for ₹3,000 at most. People check 200 songs first. No AI-written text on the site.

**What we cannot replace:** ad-free, offline and background playing. Say so honestly, and never claim to be "as good as Spotify".

| At Spotify | Here | Step |
|---|---|---|
| Song radio | Five next songs after any song (works today) | 2 and 6 make it better |
| Release Radar | New songs from 17 more India charts, by language | 3 |
| Discover Weekly, daylist | "Ten for today", from likes kept on the phone | 4 |
| AI playlists (₹299 plan) | Wish box: "sad Punjabi from the 90s, no remix" | 5 |
| "Why this song" | Exact reasons from real plays | 2 |

**How it stays free:** train and label offline, ship small files, choose on the phone. One more visitor costs almost nothing.

---

## 2. Where the picks are weak today

Measured on the shipped data, version `bd153cd3b3`.

- **Songs with few plays.** For songs 1 to 1,000, all first-five picks rest on real plays. For songs 8,001 to 12,000 only half of them do.
- **New songs.** Treated as new, a song gets the right pick in 6.6% of cases, against 12.8% normally (`RESULTS.md`).
- **Languages.** Bhojpuri has [4% of India's streams](https://aidcf.com/wp-content/uploads/FICCI-EY-Media-and-Entertainment-Report-2026_reduced.pdf) but 17 of our 12,000 songs. Kannada: 3%, 54 songs. Marathi: 2%, 42 songs.
- **Charts** (`python -m studies.charts`, 24 December). Of 1,060 places on 14 Apple language charts, we have the song for 320. For 407 of the missing ones we know a singer. Of Apple's 100 devotional songs we have 13.

**The best idea, already tried out** (`python -m studies.new_songs`): let a thin song borrow the lists of similar songs, with weights learned from data. A known song is treated as new, with its whole film hidden. We count how many of its five picks are among its 30 real neighbours. 900 songs:

| Way to choose | Right | Gain (95% range) | Without release years |
|---|---|---|---|
| Today's clues | 35.9% | | |
| Same facts, learned weights | 42.0% | +6.1 (5.0 to 7.2) | +1.3 (0.8 to 1.8) |
| Plus lists of 5 similar songs, strict test | 46.5% | +10.6 (9.3 to 11.9) | +5.0 (4.0 to 6.1) |

- It does not just push famous songs. The strict way shows 1,499 different songs instead of 1,171, and picks in another language fall from 15% to 6%.
- **Release years carry about half of the gain**, and many of ours come from Apple. Section 3 says why those may not train a model. With years from Wikidata's films alone the strict way still gains +6.3 (5.2 to 7.4) and finds 42.2%. They date 3,961 of the 12,000 songs. So more open years bring more gain.
- "Strict" means: borrow only from songs that people did not often play together with the hidden song. Without that rule the result is 53.0%, which is too good: a really new song has no plays at all.
- All this measures agreement with our own lists, not with listeners. **Repeated on real listening, nearly all of the gain is gone** (`RESULTS.md`, "Better picks").

---

## 3. Rules for this work

- `HANDOVER.md` section 2 stays whole. So do `AGENTS.md` and "one thing at a time".
- The owner's decisions reopen only: section 3 "engine, data, search and ranking"; the "Final" marks for `engine/`, `site/src/rank.ts`, `incoming.ts`, `fold.ts`, `site/public/data/` and `check/*.json` (written by the engine, never by hand); section 7.3 "forgets on reload" (now opt-in memory); the privacy text in 7.8.
- **Interface to keep:** `next/<n>.json` holds `[row, score, reason]`. Any better model that writes this ships without a page change.
- `engine/nextsong/rank.py` and `site/src/rank.ts` must agree to the last digit. No `exp` or `log` in the browser: ship whole-number tables.
- **A step ships only if it passes its gate.** If not, write the result into `RESULTS.md` and move on.

**Which data may train a model**
- **Yes:** ListenBrainz plays, MusicBrainz core facts and Wikidata. All three are public domain (CC0).
- **Not Apple's.** [Apple's terms for India](https://www.apple.com/legal/internet-services/itunes/in/terms-en.html) (14 September 2026) forbid using its services "to train, fine-tune, or improve any artificial intelligence model or other software". It is unclear if that covers the open lookup, so stay on the safe side: no Apple years, genres or chart places in training, and no Apple fields in label prompts. Looking up song numbers is [allowed](https://performance-partners.apple.com/search-api) ("to create mappings"), and chart songs are shown with badge and link as today.
- **Never:** data from Spotify, YouTube, [Last.fm](https://www.last.fm/api/tos), [Deezer](https://developers.deezer.com/termsofuse) or [JioSaavn](https://www.jiosaavn.com/corporate/terms/), or lyrics from [Musixmatch](https://about.musixmatch.com/apiterms). Their terms forbid it. MusicBrainz tags and the MLHD+ histories are for non-commercial use only, so leave them out too.

---

## 4. The steps

### Step 1: data and a fair ruler
- Get `data/` from the owner's zip and run `make -C engine check`. Without the zip, rebuild with the steps in `engine/nextsong/__main__.py` (2 hours, 12 GB of downloads, 16 GB of memory; not tried in a cloud container with 15 GB). Then leave `results.json` alone and use `test --rehearse`.
- `evaluate.py`: add `check_splits` next to `tuning_splits`. Same 80% of people, learn before August 2026, guess August to December. These months were never used for this group. One look per step.
- The reserved 20% are used once more, at the very end, with months from January 2027 (needs a newer dump, about May 2027). 262 strangers show only gains of a point or more; the 80% show smaller ones.
- New numbers beside "right": new songs (`Shipped.as_new`), songs 4,001+ and 8,001+, each language, when the album changes, share of picks in another language, number of different songs.
- Learning curve with 25, 50, 75 and 100% of the listeners. If it still climbs steeply, more listeners are worth more than a better model: first more from ListenBrainz (`choose.py` takes only those with 100 or more plays of Indian artists), then perhaps [#nowplaying](https://zenodo.org/records/2594483) (CC BY 4.0, from 2019, Indian share unknown).
- Fix `tools/report.ts`: its question to the database (line 8) counts votes of all data versions together. Keep a small list "version → engine name" and report each engine alone. Do this before any new engine goes live.

### Step 2: learned clues
The largest gain, so the first change to the picks.
- New `engine/nextsong/learned.py`: similar songs by singer, language and year; the facts about each pair; logistic regression with Newton steps in numpy (no random numbers). Start from `engine/studies/new_songs.py`.
- Avoid leaks: helper lists from one half of the listeners, targets from the other half. Never tell the model which songs lend their lists.
- Take languages from `language.guess` and the hand-made lists, and years from open data. Today `match.py` takes some of both from Apple.
  - Films first, from Wikidata (`wikidata.Released`). It knows 5,488 of our 6,561 songs with a sure film. About three in ten of them have a film name that several films share. `Released.year` then picks the film nearest to a year you give it, so do not give it Apple's.
  - Then MusicBrainz, for shared film names and for the 5,439 songs without a sure film. Its core database, [`mbdump.tar.bz2`](https://musicbrainz.org/doc/MusicBrainz_Database/Download) (7 GB), should have the release dates. Nobody has opened it yet. The smaller canonical file (2.4 GB) has none, and the web service answered 503 (too busy) when tried.
  - No open year: leave it out. Never fill the gap with Apple's.
- a) In `Engine.score` (`engine.py`), a learned `guess` matrix (rows add up to 1) replaces the film, singer and language shelves: `clues * (v @ guess)`. Real plays still take over by themselves. Tune `clues` again. No browser change.
- b) `from_clues` / `fromClues`: learned weights with facts only, for chart songs.
- c) Card 4: `new_song` / `newSong` takes the first chart song that shares a singer, else simply the first in the language. Choose the one with the best learned score instead. This is our main tool for discovery.
- d) Only if it beats b) by a point or more: when a chart song is opened, load the lists of its 5 similar songs through `Files.next` (about 24 KB each).
- New reason code 6, "Often played with H, also by S", only if H's list has the song from real plays and H shares singer S. Add its words to section 7.4 of `HANDOVER.md` and to `words.ts`. Otherwise the existing codes.
- **Gate:** new songs better with the whole 95% range above 0, all songs not worse, picks in another language not more often.

### Step 3: languages and devotional songs
- `worker/src/chart.ts`: run every hour (`wrangler.jsonc`), one list per run: today's chart plus 17 lists, `https://itunes.apple.com/in/rss/topsongs/limit=100/genre=<id>/json`. The ids are in `engine/studies/charts.py`. Each list is about 230 KB and already has title, artist, album, date and Apple number.
- These lists rank **store sales, not plays**: good for finding songs, not for judging how popular they are.
- New migration `<next free number>_charts_and_arms.sql`: column `chart` in `new_songs`, column `arm` in `events` (step 7). Look into `worker/migrations/` for the number, because other work may add one first. Never edit a migration that is online.
- `/api/new?chart=…`: at most 60 songs, loaded only for the language on screen. All lists at once would block a cheap phone.
- New `engine/nextsong/regional.py`: grow Kannada, Marathi, Bengali, Bhojpuri, Haryanvi and devotional to about 300 songs each. Take titles from open lists (MusicBrainz' [canonical file](https://metabrainz.org/datasets/derived-dumps), Wikidata films, Wikipedia's film pages), then look up the Apple number as `match.py` does. Add them as rows after the 12,000, with lists from step 2. Open lists are thin for Bhojpuri, Haryanvi and devotional; there the daily charts have to do.
- **Gate:** `songs.json` stays under 450 KB compressed (now 358). A language gets its button only after a native speaker passes it with the method of `TASTE-TEST.md`.

### Step 4: taste on the phone
- Test offline first: does re-ranking by a listener's own earlier months help? **Gate:** at least +0.5 points, range above 0. If not, build only "Ten for today".
- One store on the phone for everybody: `site/src/mine.ts`, which comes with the likes and playlists (step 12 in section 9 of `HANDOVER.md`). If it is not there yet, wait for it instead of building a second one. It keeps nothing before the visitor has answered "Keep this on your phone?" with Yes, and one tap deletes everything.
- New `site/src/taste.ts`: plain functions that read the likes from there. Skips go into the same store, at most 300. No event gets a new field.
- Gentle re-ranking by singer, years and language mix. The random fifth card stays, because the live comparison needs it.
- "Ten for today": ten cards from past likes, the same all day. No autoplay.
- Update the Privacy page and section 7.8 of `HANDOVER.md` in the same commit. Add a browser test that proves nothing is sent.
- Keep it on the phone for another reason too: the main part of [India's privacy rules](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf) starts on 13 May 2027. Before anybody stores taste on our server, the owner should ask a lawyer.

### Step 5: wish box
- About 24 fixed tags (moods, occasions, kinds) with English, Hinglish and Hindi words, in `engine/nextsong/tags.tsv`.
- New `engine/nextsong/label.py`: a language model gets our own facts (title, film, singers, year; no Apple fields, no lyrics) and picks tags from this list only. "Not sure" is allowed. Ask only for lasting qualities, never "is it popular": the model may know later hits, and that would spoil the tests.
- First 200 songs with two or three models, then the cheapest good one for all. Expected cost ₹45 to ₹2,600 by model size; the largest could pass ₹3,000, so stop at the limit. The owner enters the key themself; it never goes into chat, code or logs.
- **Gate 1:** two people judge 200 songs: at least 85% right; tags under 70% go.
- **Gate 2:** songs with the same tag must be played together more often than look-alikes. This check works (`python -m studies.themes`): rain songs 5.8 times (2.5 to 11.4), party songs 6.1 times (4.1 to 9.2), but a poor label (night and moon words) only 0.8 times.
- New `site/src/wish.ts`: reads the wish on the phone with `fold()`, no server and no AI at run time. "No remix" and "without …" are hard filters. Words it does not know are shown as not understood.
- The page says that a computer added the moods and how many of the 200 were right.

### Step 6: better next-song model
- Fair test of the full [SLIST](https://arxiv.org/abs/2103.16104) and of V-STAN. `rivals.linear` is only half of SLIST and knows 8,000 songs.
- Then blend: played together, played directly after, number of listeners, SLIST, V-STAN, same film, singer or composer, years apart. Logistic regression first, boosted trees second. Train on song pairs, judge with five picks on the site's songs.
- Avoid leaks: the scores that the blend learns from must come from the other four fifths of the listeners. Learn on May and June, choose settings on July.
- **Gate:** paired lead on the check months above 0. Expected gain 0.4 to 1.2 points (an estimate from other studies).
- A small Transformer comes last. On [Yandex's public data](https://arxiv.org/abs/2505.22238) simple neighbours beat it at 46 million plays and lost at 467 million. We have 6.6 million.

### Step 7: learn from real taps
- Compare two engines on the same page: two of the three engine cards become a pair, one from each engine, in random places. Record the engine with each tap (`arm`). About 400 page views with both cards rated show a 10-point difference in likes; 5 points need about 1,700 (a simulation).
- Ask "New to you?" after a like, stored in a small table of its own (`events.kind` allows only four words). Likes alone mislead: in the study of section 1, the method with the most likes was the worst in almost every other question.
- No self-learning ranking before about 20,000 ratings.
- How it was built, and why one card is drawn by chance: section 9.

### Against Spotify, privately
About 20 listeners rate five songs from us and five from their own app, without knowing which is which. Write down only counts, no song names: [Spotify's rules](https://www.spotify.com/in-en/legal/user-guidelines/) forbid collecting its content, also by hand. Do not publish the result.

---

## 5. What it costs

| | Listener | Owner |
|---|---|---|
| Steps 1 to 4, 6, 7 | ₹0 | ₹0 on Cloudflare's free plan, up to about 10,000 visitors a month (estimate) |
| Step 5 | ₹0 | once, ₹3,000 at most |
| 100,000 visitors a month | ₹0 | about ₹465 a month (estimate) |

**What the owner does meanwhile**
1. The taste test, then today's site online (`OWNER.md`). Real taps are the best judge, and no model replaces them.
2. Give the next agent the zip with `data/`.
3. For step 5: an API key with a ₹3,000 limit. Not needed before.

## 6. Not doing, and why
- **Learning from Spotify's picks:** its [developer rules](https://developer.spotify.com/policy) forbid training on its content.
- **Audio models:** there is no audio we may use, and Apple's clips may not be saved.
- **Large neural models, or a chatbot at run time:** no music study we found shows a gain at our size, and every visitor would cost money.
- **AI DJ or AI-written reasons:** the owner said no AI text, and Spotify itself [reports factual errors](https://research.atspotify.com/2024/12/contextualized-recommendations-through-personalized-narratives-using-llms) in such texts.

## 7. How to check
- **The numbers of section 2:** in `engine/`, after `make -C engine check` has made the tools: `.venv/bin/python -m studies.new_songs`, `studies.themes` and `studies.charts`. The first two need no network.
- **Each step:** `npm run check`, `make -C engine check` (needs `data/`), the step's gate on the check months, then the page by hand with `npm run dev`.
- **At the very end:** one final test on the reserved 20% of listeners, then 900 live ratings (`npm run report`).

## 8. Not checked
- The gains in section 2 were measured on shipped lists. The table at the top has the ones measured on listeners.
- How much the languages that come from Apple would add. MusicBrainz and Wikidata together date 10,087 of the 12,000 best-known songs.
- How steady small lists are. (Apple's lists by language do not answer Cloudflare. The visitor's browser reads them: section 8.3 of `HANDOVER.md`.)
- Whether Apple's ban on AI training covers its open lookup and chart lists. That needs a lawyer.
- The costs for labels and visitors are estimates. No labelling model was tried.
- Which languages people miss most. The numbers come from an industry report, not from our visitors.

---

## 9. Learning from visitors' likes and skips (step 7, built, switched off)

Written on 29 December 2026, before the first number was seen, and corrected where pretend visitors showed a fault: the places say so. What came out is in 9.7.

**The switch** is `LEARN` in `site/src/learn/settings.ts`. It is `"off"`, and only the owner turns it on. Off: page, requests and files are the same as before.

### 9.1 What is there today, and what is missing
`events` holds the tap, the two songs, the place on the page, why the song was there, the version of the data, the time and a random number of the page load. For a fair judgement two things are missing: **which engine chose the card**, and **how likely it was to stand there**. Our engine always shows its best three, so nobody ever sees what the visitors would have said to its fourth.

### 9.2 Two engines on one page
- Card 1 stays today's engine's best, always. So do the chart song and the well-known song. Only the **two other cards of the engine** take part.
- The **six songs** that today's engine puts behind its best one for the song on screen are the pool. **Votes only change the order inside these six.** A song that today's engine does not have there can never come in by votes.
- **Drawing:** one of the two cards is drawn from the pool, each song with the same chance (`draw`, chance 1 in 6, or 1 in as many as are still free). The other is the best of the rest, for which nothing new is kept. The drawn cards can judge every later version from old votes, because each song had the same chance.
- **Two engines:** once there is a learned version, half of the pages on which the two engines disagree show the next pick of each (`today` and `new`), in places drawn by lot.
- After a like the picks follow another song than the one on screen. Then nothing is drawn.

### 9.3 What is stored
A table of its own, `tries` (`0007_learning.sql`), one row for each like or skip on a card that was drawn or that stands for one of two engines: the hour, a group from 0 to 63, the two songs, the place, the arm, the chance in thousandths, the learned version, the version of the data, liked or not. **Not the number of the page load**, only the group it falls into, which hundreds of others share. (As long as `events` keeps the same tap with that number, the owner of the database could join the two. What a step gets has no hour, so it cannot.) The ranges in the gate need that group, because the votes of one visitor resemble each other. No address, nothing of the visit, no app. Deleted after 180 days, like the other taps, also when the switch is off again.

### 9.4 The step (`python -m learn step`, by hand or as a job at GitHub)
1. From 20,000 ratings on. Then again after 20,000 more, not earlier.
2. The database adds up the votes and hands out **sums only**, without hours.
3. Each song gets the likes that it has above what is usual for its place and rank, divided by its votes and a number of made-up average ones. The same again for each pair of songs. So few votes change next to nothing.
4. A song moves by **two places at most** in one step.

### 9.5 Against false likes
- Two votes an hour and five a day count for each pair, the first ones.
- One song on screen never counts for more than 1% of all votes, nor for more than is usual among songs that are about as well known, plus 3 votes.
- Hours with a wave, by the watchman's rule, are left out.
- Each song in a pool is drawn equally often. A pair or a song with far more votes than its neighbours has false ones: it stays where it is in this step.
- **What is left:** somebody who likes one song and skips its five rivals equally often can lift it by up to two places in a step. No rule here stops that: 9.7.

### 9.6 The gate
Every vote is judged by a version that was learned without it: the 64 groups stand in a line, and each eighth is judged by what the eighths before it have taught. (Judged by all the others, as first planned, the same luck counted twice: 6% false alarms with pretend visitors where 2.5% were promised.) Counted: likes in 100 ratings on the two cards, new order against the order in use. **The version comes in only if the whole 99% range is above 0**, against the order in use and against the engine without votes. Otherwise nothing changes. (First planned: 95% at the first look, 99% at later ones. Six looks together then had 6.3% false alarms in 300 runs, more than the 5% we allow. So the range became wider, and it was tried again with new seeds.) Each look is a line in `engine/learn/steps.tsv`. `python -m learn back` takes the version before, and the switch takes everything back.

### 9.7 What came out: pretend visitors only
**No real visitor has voted yet.** Taste, traffic and attacks below are made up (`engine/learn/pretend.py`), with seeds that were not used for any choice. Points are likes in 100 ratings on the two cards that take part. Repeat: `python -m learn pretend`, about an hour.

**False alarms**, when nothing is better than today's order. Allowed: 5%.

| | A worse or equal version came in |
|---|---|
| One look, 20,000 ratings | 0.4% of 2,000 runs |
| One look, 100,000 ratings | 0.7% of 600 runs |
| One look, 20,000 ratings, today's order is right | 0.3% of 600 runs |
| Six looks, one after the other | 1.8% of 1,000 runs |

**Learning.** How often the version came in, and what the learned order is worth on average over all runs. The best order that one step could reach would be worth +7.1, +3.2 and +6.8 in the three worlds.

| Ratings | Songs and pairs differ | Half as much | Only pairs differ |
|---|---|---|---|
| 20,000 | 3%, +1.2 | 2%, +0.1 | 2%, +0.2 |
| 50,000 | 25%, +1.9 | 2%, +0.3 | 3%, +0.4 |
| 100,000 | 85%, +2.5 | 3%, +0.6 | 3%, +0.8 |
| 200,000 | 100%, +3.1 | 15%, +0.8 | 28%, +1.3 |
| 500,000 | 100%, +3.8 | 77%, +1.1 | 98%, +2.1 |

So a look is allowed from 20,000 ratings on, but it will rarely change anything then. Count on 50,000 to 500,000.

**Ratings to prove a better engine that we already have**, in 80 of 100 cases:

| Better by | From drawn cards | Two engines on one page |
|---|---|---|
| +1 | 500,000 | 100,000 |
| +2 | 100,000 | 35,000 |
| +5 | 20,000 | 10,000 |

**False likes for one song**, beside 50,000 honest ratings: how often the song then stands on the two cards.

| | After the song it was aimed at | In all its pools |
|---|---|---|
| Nobody | 11% | 29% |
| One address, 600 likes an hour for one day | 11% | 29% |
| One address, 5 likes an hour for 30 days | 0% | 29% |
| Many addresses, 5 an hour for 30 days in every pool that has the song | 0% | 29% |
| Careful: as many skips for each of the five others, 90 days, one pool | 25% | 35% |
| Careful, in every pool that has the song | 38% | 60% |

- **A careful attack works, by up to two places in each step.** It skips the five others as often as it likes its song, so the votes look evenly spread. We tried one limit against it: a song on screen counts for no more votes than its neighbours, plus 3, instead of 4 times as many plus 10. While choosing it (40 runs, other seeds) the attack on one pool fell from 38% to 15%, with 5% if nobody cheats, and what is learned from honest votes was worth the same. (A version comes in later, though: at 50,000 ratings in 25% of 60 runs, before in 45% with other seeds.) **In every pool of the song at once it hardly helps** (40% to 38%). That stays an open risk. What stands against it: the song must already be one of the six, a person reads which songs rise most, and `back`.
- Somebody can also **keep** a song from rising: a flood of likes for it holds its pool still.
- Not measured: what the drawn card costs visitors, and whether real taste differs as much as here. The votes go after 180 days, so a site with few visitors may never have enough.
