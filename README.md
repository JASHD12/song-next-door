# Song Next Door

**Pick a song you love. Get the next one.** A free website for people who like Indian songs, with the international ones that they play too. Pick a song and see five that may come next, each with a true reason. Hear a short clip, then open the full song in the music app you already use. No login, no adverts.

### ▶ [Open the site: listen.song-nextdoor.workers.dev](https://listen.song-nextdoor.workers.dev)

![The start page on a laptop: a search box, buttons for the languages, and six songs to start with](docs/shots/start-laptop.webp)

**Where it stands:** online since 25 December 2026, for the whole world, with 12,634 Indian songs in many languages and 2,000 international ones. It has not been through a planned test on real phones yet.

## Five ways to find a song

| Way | What you get |
|---|---|
| **Pick one song** | The next five songs, each with its reason. Like or skip one, and the five after that change |
| **Ten for today** | Ten songs a day that go with your likes or with singers you choose |
| **Song finder** | Choose language, years, singer and how well known the songs should be |
| **Mix songs** | Choose 2 to 5 songs, get 30 that go with them |
| **From song to song** | Choose two songs, and see how one leads to the other, step by step |

Search forgives other spellings and reads Hindi letters. There are also lists by language, decade, singer and film. You can keep likes and lists on your own device, share a list by link, and bring lists from other apps.

![The page of the song Tum Hi Ho on a laptop: five next songs, four of them "Often played with Tum Hi Ho", one "Popular in Hindi"](docs/shots/song-laptop.webp)

![From song to song: four steps lead from Lag Ja Gale Se Phir, 1964, to Kesariya, 2022, and each step says why](docs/shots/way-laptop.webp)

![On a phone: the start page, a song in the dark look, and the same song in the light look](docs/shots/phone.webp)

*The pictures show our own drawn tiles. On the site, the start page and the song pages also have covers from Apple, each with Apple's badge and credit, which are left out here. On a page, songs from one film share a colour.*

## How the picks are made

The engine learned from 22 million public plays by 2,382 members of [ListenBrainz](https://listenbrainz.org), people who share their listening openly: 6.6 million plays of Indian songs and 15.9 million of international ones.

- **Played together.** Two songs are close when many different people play them within five songs of each other.
- **Clues for songs with few listeners.** The same film, singers and language help.
- **Your visit counts.** The last five songs that you picked or liked steer the next five, the newest most.
- **True reasons.** "Often played with Tum Hi Ho" stands there only if at least three different listeners did that. A tap on the reason explains it.
- **One of the five is drawn by chance** from well-known songs in the same language, and says "Popular in Hindi". So we can later compare our own picks with popular songs, fairly.

It is counting and weighting, not a neural network. The picks are worked out in your own browser.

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

The figures and their ranges are in [docs/RESULTS.md](docs/RESULTS.md), "Better picks".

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
- **Server** (`worker/`): one small Cloudflare Worker with a database, on the free plan. If it is down, search and picks still work. Once a day it looks for new songs in Apple's Top 100 for India. The charts by language are read by the visitor's browser, because Apple does not give them to our server.
- **Phone app** (`app/`): built, and tried in two Android emulators, but in no store yet. It is planned for Android, in India only. Everybody else has the website.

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
