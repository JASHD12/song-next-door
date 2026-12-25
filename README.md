# Song Next Door

**Pick a song you love. Get the next one.** A free website for people who like Indian songs, with the international ones that they play too. Choose a song, see one that people often play next and four more, each with its reason. Hear a short clip, then open the full song in the app you already use. No login, no adverts.

### ▶ [Open the site: listen.song-nextdoor.workers.dev](https://listen.song-nextdoor.workers.dev)

**Where it stands:** the website has been online since 25 December 2026. It has 12,634 Indian songs in many languages and 2,000 international ones. The phone app is built and has run in two Android emulators, but it is in no store yet. It will come out for Android first. Neither has been through a planned test on real phones. A richer design is in the making.

**What the website can do**
- Find songs, films and singers, also in another spelling or in Hindi letters.
- Show the next five songs, each with its reason. Lists by language, decade, singer and film, and the songs lately on Apple's India chart.
- Keep likes and your own lists **on your own device**, after you say yes. Mixes from your likes, songs that fit a list, your songs in numbers. Your lists and liked songs never reach us.
- Share a song or a whole list by link, bring lists from other apps, and take yours along as a file.
- Full songs in YouTube's own player, with a queue, a radio and a sleep timer. This part is switched off until there is a list of videos. [docs/WHOLE-SONGS.md](docs/WHOLE-SONGS.md) says why it is done this way.

**The phone app** (`app/`, Android and iPhone) searches and picks without a connection too, and has likes, playlists and mixes. Full songs open in the music app that you use.

![The page of the song Tum Hi Ho on a laptop: the next song, Sunn Raha Hai, stands on a wall of the same colour, because both are from one film](docs/shots/song-laptop.png)

![Start page and song page on a phone, by day and by night](docs/shots/phone.png)

*Every song is a painted house, and songs from one film share a colour. The grey squares stand for the song covers, which come from Apple while you use the page.*

## How it works

```
Every few months, on a laptop               On every visit, in the visitor's own browser
public listening file → engine (Python) →   small data files → search and ranking (TypeScript)
                                              └ covers and clips: asked from Apple live, never stored
Every hour, on Cloudflare
Apple's charts for India → new songs → added to search and picks
```

- **Engine** (`engine/`): two songs are close when many different people play them within five songs of each other. For songs with few listeners, the same film, singers and language help. It learned from 6.6 million plays of Indian songs and 15.9 million of international ones, by 2,382 members of [ListenBrainz](https://listenbrainz.org).
- **Page** (`site/`): Preact and TypeScript. The build draws a page for each of the 14,634 songs, so that a shared link shows its title and next songs, and something is there before the script. Search forgives spelling and reads Hindi letters. Search and ranking run in the browser and give the same answers as the engine on 1,110 fixed examples (`check/`).
- **Server** (`worker/`): one small Cloudflare Worker with a database. It stores taps on the five cards, such as Like and Skip, without knowing who sent them, and reads Apple's charts, one language an hour and the Top 100 at night. Without it, search and picks still work.

## Does it work?

The engine learned from other people's listening. Then it guessed the next song of 262 people it had never seen, five guesses each time, on the 12,000 best-known Indian songs of the site.

| Five picks from | The song really played next was among them | 95% range |
|---|---|---|
| Popular songs in the same language | 1.8% | 1.3 to 2.3 |
| Popular songs by the same singer | 5.0% | 3.8 to 6.4 |
| **Song Next Door** | **12.8%** | **10.8 to 15.2** |

**What this does not show:** if people like the picks. A song that somebody did not play next may still be a good one. ListenBrainz members are mostly keen music fans, so Hindi, Punjabi and Tamil are strong and other languages weaker. More in [docs/RESULTS.md](docs/RESULTS.md).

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

That starts the site at http://localhost:8787. This runs every test:

```bash
npm run check
```

The cleaned listening data (`data/`) is not in this repo. To make it again, follow the steps at the top of `engine/nextsong/__main__.py`: about two hours, 12 GB of downloads and 16 GB of memory. The website runs without it.

[docs/OWNER.md](docs/OWNER.md) says how to put a copy online on Cloudflare's free plan, [HANDOVER.md](HANDOVER.md) explains every part of it, and [app/README.md](app/README.md) says how to run the app.

Found a wrong song, a strange pick or a fault? Please [open an issue](https://github.com/JASHD12/song-next-door/issues).

## Thanks and licence

Listening data from [ListenBrainz](https://listenbrainz.org), song data from [MusicBrainz](https://musicbrainz.org) (both by the MetaBrainz Foundation) and [Wikidata](https://www.wikidata.org). Clips and covers come from Apple, provided courtesy of iTunes. The typeface Anek Latin is under the SIL Open Font License. The code is under the MIT licence.

Song Next Door is not connected with Apple, YouTube, Spotify, Amazon or JioSaavn.
