# Song Next Door

**Pick a song you love. Get the next one.** A free website for people who like Indian songs, with the international ones that they play too. Pick a song and see five that may come next, each with a true reason. Hear a short clip, then open the full song in the music app you already use. No login, no adverts.

### ▶ [Open the site: listen.song-nextdoor.workers.dev](https://listen.song-nextdoor.workers.dev)

![The start page on a laptop: a search box, buttons for the languages, and six songs to start with](docs/shots/start-laptop.webp)

**Where it stands:** online since 25 December 2026, for the whole world, with 12,634 Indian songs in many languages and 2,000 international ones. It has not been through a planned test on real phones yet.

**New since the start:** songs from Apple's charts by language, read by your own browser, a playlist from another app as a screenshot, and **"Ask for a song"**: an AI assistant that you ask in your own words. No real person had tested it before it went online. **Built, but not on the website:** a small language model that we trained for it.

**What is AI here, in short**

| Part | What was measured | Code |
|---|---|---|
| **The picks,** on the site | The song really played next is among five picks in 12.8% of cases, against 5.0% for popular songs by the same singer ([more](#does-it-work)) | [engine/nextsong/](engine/nextsong/) |
| **Assistant with several agents and search,** on the site, new | Right in 90.5% of 74 test wishes, simple rules in 33.8%. An AI wrote the wishes ([more](#ask-for-a-song)) | [worker/src/ask/](worker/src/ask/), [site/src/ask/](site/src/ask/) |
| **A small model that we trained,** not on the site yet | From 45.5% to 85.7% right, on the tuning wishes only ([more](#a-small-model-of-our-own)) | [engine/pupil/](engine/pupil/) |
| **The lab for experiments** | What helped, and what did not ([more](#the-lab)) | [engine/lab/](engine/lab/) |

## Six ways to find a song

| Way | What you get |
|---|---|
| **Pick one song** | The next five songs, each with its reason. Like or skip one, and the five after that change |
| **Ten for today** | Ten songs a day that go with your likes or with singers you choose |
| **Song finder** | Choose language, years, singer and how well known the songs should be |
| **Ask for a song** | Say it in your own words, in English, Hindi or Hinglish. An AI reads them, and our own code finds the songs |
| **Mix songs** | Choose 2 to 5 songs, get 30 that go with them |
| **From song to song** | Choose two songs, and see how one leads to the other, step by step |

Search forgives other spellings and reads Hindi letters. There are also lists by language, decade, singer and film. You can keep likes and lists on your own device, and share a list by link.

**Bring a playlist from another app** as text, as a file or as a screenshot. The picture is read on your own device and is sent to nobody. In a test with pictures that we made ourselves, it found 105 of 108 songs in Latin letters, and none of the 119 that it was sure of was wrong. With busier pictures, made later, it found 197 of 210. Hindi letters are harder: 9 of 19. Screenshots of real apps have not been tested.

![The page of the song Tum Hi Ho on a laptop: five next songs, four of them "Often played with Tum Hi Ho", one "Popular in Hindi"](docs/shots/song-laptop.webp)

![From song to song: four steps lead from Lag Ja Gale Se Phir, 1964, to Kesariya, 2022, and each step says why](docs/shots/way-laptop.webp)

![On a phone: the start page, a song in the dark look, and the same song in the light look](docs/shots/phone.webp)

![On a phone: a made-up screenshot of a playlist with seven songs, the site reading it, and the result, six of the seven songs found](docs/shots/screenshot-phone.webp)

*The pictures show our own drawn tiles. On the site, the start page and the song pages also have covers from Apple, each with Apple's badge and credit, which are left out here. The screenshot of a playlist is made up, and one of its songs does not exist. On a page, songs from one film share a colour.*

## How the picks are made

The engine learned from 22 million public plays by 2,382 members of [ListenBrainz](https://listenbrainz.org), people who share their listening openly: 6.6 million plays of Indian songs and 15.9 million of international ones.

- **Played together.** Two songs are close when many different people play them within five songs of each other.
- **Clues for songs with few listeners.** The same film, singers and language help.
- **Your visit counts.** The last five songs that you picked or liked steer the next five, the newest most.
- **True reasons.** "Often played with Tum Hi Ho" stands there only if at least three different listeners did that. A tap on the reason explains it.
- **One of the five is drawn by chance** from well-known songs in the same language, and says "Popular in Hindi". So we can later compare our own picks with popular songs, fairly.

The picks on the site are counting and weighting, not a neural network. They are worked out in your own browser.

## The AI part

"Ask for a song" is on the website, and new there. The small model and the lab are only here in the code.

![The page "Ask for a song" on a laptop, with the wish "Something sad from old Hindi films, for a rainy evening" and five songs from 1957 to 1977](docs/shots/ask-laptop.webp)

*In this picture a stand-in with fixed rules answers, not a real language model. The songs come from the real search.*

### Ask for a song

You say what you want in English, Hindi or a mix of both. A language model only turns your words into a search form. Our own code searches our own list and checks every fact, so the model cannot invent a song.

- **Several agents** with one task each: one reads the wish, one chooses among the songs found, one writes a short sentence. Code checks what each of them says ([worker/src/ask/](worker/src/ask/), [site/src/ask/](site/src/ask/)).
- **Search** by facts, words and meaning, and through a graph of songs, films and people that shows its sources ([engine/assistant/](engine/assistant/)). Two models named the moods of the songs; 18 of 24 moods passed our test and stay.
- **Which model:** eight open models answered the same 100 wishes, which had been held back for this check. We took Gemma 4 26B, the best of those that are free at Cloudflare. It was right in **90.5%** (84 to 96) of the 74 wishes that code can mark, and simple rules in 33.8% (23 to 45). Several agents were not better than one.
- **Help comes first:** if a wish sounds as if somebody were in danger, a fixed rule on the device shows numbers to call instead of songs. No model can take that back, and nothing is sent. If the rule finds nothing, the model that reads the wish is also asked, in a second small question, whether somebody may need help. Of 60 sentences that another AI wrote and we had never seen, the rule alone caught 40, and both together **59 (91 to 100%)**; 3 of 60 harmless ones got the card too (2 to 14%). No expert, no native speaker and nobody in need has tested it, so it can still miss somebody. If the model gives no answer, one quiet line leads to the numbers. No native speaker has checked the Hindi words of that rule yet, and no expert the card.
- **Attacks:** 50 wishes tried to trick it. None got through.
- **What visitors are told first:** that they talk to an AI, which model it is, and that their words go to our server and to Cloudflare. We do not store the words. There is room for about 250 wishes a day, for all visitors together; after that the page says so, and the rest of the site goes on.
- **Spoken wishes,** and doors for other AI programs (MCP and A2A), are built and switched off too.

It ran twice with the real model on a test copy at Cloudflare. The first time, with 40 of the tuning wishes, code could mark 31 of them, and 29 were right. Two wishes got no answer in time, and the search by meaning did not work. After the repairs it got 36 of the tuning wishes: code could mark 27, and all were right (88 to 100%), in about 3.6 seconds each. The assistant was tuned on wishes of this half. **In an independent test it did much worse: of 29 wishes that another AI thought up, many hard on purpose, 17 were right (41 to 74%), 6 partly and 6 wrong.** After repairs came a third trial with 30 new wishes, judged blind by another AI: **20 were right (67%, 49 to 81%), 6 partly and 4 wrong.** What went wrong most was "not": "no English songs" brought English ones. Our own code reads "not" now. A fourth trial with 40 new wishes, judged in the same way, found **29 right (72.5%, 57 to 84%), 3 partly and 8 wrong**, and one of six wishes that sound like danger got songs instead of the help card. We had asked for 80%, and it did not get them. After more repairs came a fifth trial with 40 new wishes: **34 right (85%, 71 to 93%)**, and 36 (90%, 77 to 96%) if gaps count that the page said openly. No song and no singer was invented, and one reason on a card was false. On 60 new sentences the help card came for all 30 that need it, and for one of 30 harmless ones. So the five results are 27 of 27, 17 of 29, 20 of 30, 29 of 40 and 34 of 40, and only the last four were wishes that it had never seen. The faults of the fifth trial are repaired, but no blind test has checked these repairs yet. These are small numbers, an AI judged, and no person did. One of the 27, "like Kesariya but older", counted as right and was still weak: it brought songs from before 1991, chosen by their years alone. Our own code now sets the years for "older", "newer" and "the same year" beside a song. The new code was checked with kept answers, not with the model again.

**No real person has tested it.** All wishes in the tests came from an AI model. How well it does with real wishes, on real phones and in real Hindi, nobody knows yet.

How it works, with all limits: [docs/AI.md](docs/AI.md). The exam is in [engine/evals/](engine/evals/): 200 wishes, half for tuning and half for the check. An AI model wrote them, and no person has checked them.

### A small model of our own

Can a small model fill in the search form as well as a much larger one? We trained Qwen3 1.7B for it with LoRA, on 9,000 made-up wishes that our own code wrote. The training took half an hour on one graphics card and cost 0.21 dollars, or 0.23 with a start that failed.

| Who reads the wish | Right | 95% range |
|---|---|---|
| Simple rules, no model | 33.8% | 23 to 44 |
| Qwen3 1.7B before the training | 45.5% | 34 to 57 |
| **Qwen3 1.7B after the training** | **85.7%** | **78 to 94** |
| Gemma 4 26B, far larger | 96.1% | 91 to 100 |

**The limits**
- **These are the 100 tuning wishes only,** and code can mark 77 of them. For this model the check half is still closed, so this is not the final test.
- **An AI model wrote the wishes, and no person has checked them.** Real people may ask in other ways.
- **It is weak where a wish needs several steps:** 5 of 9 right. Hindi letters have 76.9%, a mix of Hindi and English 92.0%.
- It is not good enough to replace the large model, and it is not used anywhere yet.

Data, training and test: [engine/pupil/](engine/pupil/). The numbers: [numbers.json](engine/pupil/space/numbers.json).

### The lab

New ideas for the picks are tried in [engine/lab/](engine/lab/): named data, recorded runs, and a bar that is set before the test. [docs/MODELS.md](docs/MODELS.md) says which model is in use. What the lab has shown so far:

- **The lists get old.** After three months a quarter of the right picks is gone, so they must be made again in time.
- **A taste model on your own device** and **learning together with privacy** did not pass. See [below](#what-was-tried-and-left-out).
- **A tool that looks for wrong songs** found 40 of 60 known faults and raised 3 false alarms on 60 other songs. That is flattering, because similar rules had found most of these faults before. A person decides about each find.

## Does it work?

The engine learned from some listeners. Then it guessed the next song of 262 others, whom it had never seen, in later months. It had five guesses each time, among the site's 12,000 best-known Indian songs. The settings were fixed before, and this comparison was run once.

| Five picks from | The song really played next was among them | 95% range |
|---|---|---|
| Popular songs in the same language | 1.8% | 1.3 to 2.3 |
| Popular songs by the same singer | 5.0% | 3.8 to 6.4 |
| **Song Next Door** | **12.8%** | **10.8 to 15.2** |

That is about 1 of 8 cases, against 1 of 20 for the same singer.

**The limits**
- **It does not show if people like the picks.** A song that somebody did not play next may still be a good one.
- **It covers Indian songs only.** International songs had a test of their own, on other data: 13.9% after an international song, against 10.6% for the same artist.
- **ListenBrainz members are mostly keen music fans.** Hindi, Punjabi and Tamil are strong, other languages weaker.
- **Music apps play on by themselves,** and probably chose part of the listening that the engine learned from.

All numbers: [docs/results.json](docs/results.json). How they were measured: [docs/RESULTS.md](docs/RESULTS.md).

### What was tried and left out

A new idea had to beat the engine first on months set aside for trying things out. These did not do so clearly enough, so they are not on the site:

- **Two known methods for this job, SLIST and V-STAN:** much worse alone. Mixed into the engine, SLIST brought no sure gain, and V-STAN made it worse.
- **A learned blend of all signals:** worse than the weights in use.
- **Boosted trees:** a small gain that could be chance.
- **Your own taste as an extra signal:** a small gain, below the bar that was set before.
- **Learned weights for film, singer and language:** no gain for songs with plays. They helped with songs that nobody had played before, and are used only for those.
- **A small taste model that learns on your own device:** 0.32 points more right picks (0.14 to 0.52), but only among songs that the person knew already. For new songs it was 0.17 points worse (0.39 worse to 0.04 better).
- **Learning together,** where devices share only blurred numbers: no gain that we could measure.
- **A small Transformer,** a neural network that reads the whole visit: alone 1.04 points worse than the engine (0.66 to 1.42). Its lists mixed into the engine: 0.12 better, which could be chance (0.05 worse to 0.31 better).
- **Teaching that model with the engine's mistakes (DPO and BPR):** mixed into the engine, both did worse than the same extra training without it, by 0.22 points (0.10 to 0.36) and 0.17 (0.03 to 0.33).
- **Vectors for new songs,** made by a small neural network from facts and text: 1.00 point better (0.73 to 1.28) for known songs that we treated as new. For really new songs nothing is decided: the two ways differed for only 12 people.
- **A learned order for playlists, and a sign for how sure a pick is:** neither passed its test.

The figures and their ranges are in [docs/RESULTS.md](docs/RESULTS.md), "Better picks" and the parts about the lab.

## How it is built

```
Every few months, on a laptop:
  public listening file → engine (Python) → small data files

On every visit, in the visitor's own browser:
  small data files → search and ranking (TypeScript)
  covers and clips → asked from Apple live, never stored
```

- **Engine** (`engine/`), Python: cleans the listening data, learns which songs belong together, and runs the tests above.
- **Page** (`site/`), Preact and TypeScript: the build draws a page for each of the 14,634 songs, so something is there before the script runs. Search and ranking run in the browser.
- **Server** (`worker/`): one small Cloudflare Worker with a database, on the free plan. If it is down, search and picks still work. The charts by language are read by the visitor's browser, because Apple does not give them to our server. The server also reads Apple's Top 100 for India once a day.
- **Assistant** (`worker/src/ask/`, `site/src/ask/`): the server asks the models and keeps to a daily limit, the browser searches and checks. Its data is made in `engine/assistant/`.
- **Exam, small model and lab** (`engine/evals/`, `engine/pupil/`, `engine/lab/`), Python: the 200 wishes and their marking, the training of the small model, and the experiments with their gates.
- **Phone app** (`app/`): built, and tried in two Android emulators, but in no store yet. It is planned for Android, in India only. Everybody else has the website.

The project was built with AI coding tools. The owner set the goals, made the decisions and checked the results.

**How it is tested**
- Python and TypeScript must give the same answers on 1,110 fixed examples (`check/`).
- Unit tests, and browser tests at phone and laptop size, with checks for accessibility, for the size of the first view and for faults on the page. They use a pretend Apple, so no test calls the real one.
- GitHub runs the tests of website, app and engine on every push.
- Not checked yet: Safari, Firefox, real phones and real screen readers.

## Privacy

No accounts, no cookies, no tracking.

- **What we store:** when you like or skip a song on a card, play its clip or open it in an app, we store that tap and its time, the two songs, the card's place, why the song was there, the version of the song list, and a random number that stays the same until the site is loaded again. We cannot tell who you are, and we delete it after 180 days.
- **What stays on your device, only if you say yes:** your likes, lists, history and settings. This never reaches us: of a like on a card we only learn the tap above. One button deletes it all.
- **Who else sees something:** your browser asks Apple for covers and clips, and Cloudflare runs the site, so both see your internet address. We do not store it.

The full text is on the [Privacy page](https://listen.song-nextdoor.workers.dev/privacy).

## Run it

You need Git and Node 22.19 or newer.

```bash
git clone https://github.com/JASHD12/song-next-door && cd song-next-door
```

```bash
npm ci && npx playwright install chromium
```

```bash
npm run dev
```

That starts the site at http://localhost:8787. This runs all checks of the website:

```bash
npm run check
```

The cleaned listening data (`data/`) is not in this repo. To make it again, follow the steps at the top of `engine/nextsong/__main__.py`: about two hours, 12 GB of downloads and 16 GB of memory. The website runs without it.

[docs/OWNER.md](docs/OWNER.md) says how to put a copy online on Cloudflare's free plan, [HANDOVER.md](HANDOVER.md) explains every part, and [app/README.md](app/README.md) says how to run the app.

Found a wrong song, a strange pick or a fault? Please [open an issue](https://github.com/JASHD12/song-next-door/issues).

## Licence and sources

The code is under the [MIT licence](LICENSE). The reader of text in pictures is not ours: tesseract-wasm, Tesseract, its letters and Leptonica have [their own licences](site/public/reader/LICENSES.txt), Apache 2.0 and BSD 2-Clause.

Listening data comes from [ListenBrainz](https://listenbrainz.org), song data from [MusicBrainz](https://musicbrainz.org) (both by the MetaBrainz Foundation) and [Wikidata](https://www.wikidata.org). Clips and covers come from Apple, provided courtesy of iTunes. The typeface Anek Latin is under the SIL Open Font License. More in [docs/SOURCES.md](docs/SOURCES.md).

Song Next Door is not connected with Apple, YouTube, Spotify, Amazon or JioSaavn.
