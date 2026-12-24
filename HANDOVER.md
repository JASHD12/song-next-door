# Song Next Door: build handover

Prepared 23 December 2026, changed on 24 December 2026: new look, a page for every song, lists of films and singers. This file is complete on its own. If anything you were told earlier differs, follow this file.

**Status.** Everything is built and tested on one computer: the data, the engine, the page, the server, the report and the launch checks. The code is public at https://github.com/JASHD12/song-next-door, without `data/`, which is only in the owner's zip. The website is not online: there is no Cloudflare account or web address yet. **Next, the owner follows `docs/OWNER.md`.** An agent is needed only for changes, for fresh data, or if something goes wrong at launch.

**New on 24 December 2026.** The owner wants better picks with the help of ML, still free. The plan, with its open steps, is `docs/ML-PLAN.md`. Built so far: learned clues for chart songs, 634 more songs for thin languages, and new songs from Apple's charts of 14 languages. The gain is small, and most other ideas did not help (`docs/RESULTS.md`). The launch does not wait for the rest.

**Start here:** read this file and `AGENTS.md`, then run the two commands in section 4.

---

## 1. The job

Build a free website for people who like Indian songs. A visitor picks a song. The site shows the song that people often play next, and four more, each with a short reason. They tap to hear a 30-second clip from Apple, then open the full song in the app they already use. No login, no adverts, no payment.

**What matters most, in this order**
1. The picks and reasons are true. We show only what we measured.
2. It works on a cheap Android phone with a slow connection.
3. If Apple or our own server is down, search and picks still work.
4. It costs ₹0 a month.

**What the visitor sees**

| Part | What it does |
|---|---|
| Top of the page | Search box, always there |
| Start view | Six example songs, a link for each language |
| The song on screen | Title, film, singers, year, language, clip, Apple Music badge, "Full song", "Share" |
| One large card and four smaller ones | The next songs. Each has a reason, a clip, Like, Skip and "Full song". A tap on its front goes to that song |
| Below the cards | "Five more" |
| Lists | The best-known songs in a language, by a singer, or from a film |
| Other pages | About, Privacy. Linked from the bottom of every page |

**Words used here**
- *Row*: a song's place in `songs.json`, starting at 0. Rows are in order of popularity.
- *Apple song number*: Apple's number for one song, for example 1635014240. It is the song's name in links and in everything we store.
- *Visit*: the songs this visitor chose or liked since the page was opened, newest last.
- *Card*: one of the five suggested songs. Card 1 is the large one.
- *Wall*: the coloured area on which a song stands. Songs from one film have the same colour (section 7.7).
- *Chart song*: a song from one of Apple's charts for India, the Top 100 or that of a language, that `songs.json` does not know yet.

---

## 2. Rules that never bend

1. **Apple's clips and covers** ([Apple's rules](https://performance-partners.apple.com/search-api)): play only after a tap. Stream only, never save or cache them. When a clip ends, nothing else starts. Wherever a clip or cover is shown, the same card or panel also has the untouched Apple Music badge, linked to that song, and the words "provided courtesy of iTunes".
2. **Apple's clips and covers may not promote another service.** The other music apps sit behind their own button, on a panel without Apple's clip or cover.
3. **No adverts**, no sponsored songs, no affiliate links.
4. **No claim we did not measure,** on the site or in the README. Numbers come only from `docs/results.json`. Nothing about live visitors before 900 ratings (section 8.4).
5. **Reasons are exact.** Use the reason that the ranking returns, in the words of section 7.4. Never write "people like you" or anything similar.
6. **No accounts, cookies or tracking.** Never store or log a visitor's internet address, and never send anything about a visitor to another company. (Their browser does ask Apple for clips. The Privacy page says so.)
7. **Song, film and singer names are outside text.** Show them as text, never as page code.
8. **The folders `data/` and `raw/` never go into a public repo.** `.gitignore` already leaves them out.
9. **No secrets in chat, code, commits or logs.** This project needs none except the owner's own Cloudflare login.
10. **Never weaken a test or a fixed example to make something pass.**
11. **Say what you did not check.**

---

## 3. Who decides what

| Decided. Do not reopen | You choose | Ask the owner first |
|---|---|---|
| The name, the one-line description, free, no adverts | Layout, colours and wording, within sections 2 and 7 | Spending any money |
| The engine, the data, search and ranking (section 6), except for the steps of `docs/ML-PLAN.md` | How you split files and components | Putting anything online, or making a repo public |
| Preact, Vite, TypeScript, one Cloudflare Worker with D1 | Extra tests | Writing to anyone |
| Apple for clips and covers | Order of work inside a step | Any new outside service or library that runs in the visitor's browser |
| No login, no cookies | | Changing anything in section 2 |

**Do not build:** accounts, playlists, full-song playback, a player that runs on by itself, a phone app, an admin page, comments, chat, or anything with AI-written text.

**Decided by the owner on 24 December 2026**
1. The site stays a free song finder. Listeners pay ₹0, and full songs play in the free apps they already have. No own player, no paid plan.
2. A memory of the listener's taste is allowed, but only on their own phone: off until they turn it on, never sent to us, deleted with one tap.
3. A language model may label the 12,000 songs once with moods and occasions, for ₹3,000 at most. People check 200 songs first. It writes no text for the site.

Decision 2 changes two places of this file, once step 4 of the plan is built: "A reload forgets them" in 7.3 and the privacy text in 7.8. "Ten for today" in that step is a set of cards, not a playlist. Section 2 stays whole.

If this file is silent or contradicts itself, take the cautious reading, write your assumption in `docs/NOTES.md`, and go on. Ask the owner only about the right-hand column.

---

## 4. What is in this folder

You need Node 22.19 or newer, Python 3.12 or newer with `venv`, `make`, and Chromium for the browser tests.

```bash
npm ci && npx playwright install chromium && npm run check
```

```bash
make -C engine check
```

Each takes less than three minutes. The second needs about 3 GB of memory and ends with "same numbers as docs/results.json". If your machine already has a Chromium, skip the `playwright install` and set `CHROMIUM_PATH` to it. If the second cannot run on your machine, say so and go on: the website needs no Python.

The local Cloudflare tools send usage statistics to Cloudflare and fetch one small file. To stop that, set `WRANGLER_SEND_METRICS=false`, `WRANGLER_SEND_ERROR_REPORTS=false` and `CLOUDFLARE_CF_FETCH_ENABLED=false`.

| Path | What it is | State |
|---|---|---|
| `engine/` | The song engine in Python: fetch, clean, match, learn, test, export | Final |
| `engine/studies/` | Three small tests behind `docs/ML-PLAN.md`. They read only the website's files, so they run without `data/` | Add to it |
| `data/` | Cleaned listening data and Apple song numbers | Final. Not public |
| `site/public/data/` | What the website reads. Written by the engine | Final. Never edit by hand |
| `check/*.json` | Fixed examples: typed text → songs, visits → picks | Final. Never edit by hand |
| `site/src/fold.ts`, `search.ts`, `rank.ts`, `incoming.ts`, `library.ts`, `types.ts` | Search and ranking in the browser | Final. `site/test/check.spec.ts` proves they equal the engine |
| `site/src/settings.ts` | Name, switches, example songs, contact | Add to it, keep the names |
| `site/index.html`, `site/src/draw.tsx`, `tools/song-pages.ts` | The empty page, and the build step that draws the start page and 12,634 song pages with the same code as the browser. About 6 seconds | Built. Browser test 3d compares what the build drew with what the script begins with |
| `site/src/page.ts`, `memory.ts`, `files.ts`, `events.ts` | What is on the page and what a tap does; the visit; loading; telling the server about taps | Built |
| `site/src/address.ts`, `lists.ts`, `lost.ts` | The addresses of songs and lists; the lists; the way from an old address of a song to today's | Built |
| `site/src/sign.ts`, `wall.ts` | How large and wide a title is painted; the colour of its wall | Built |
| `site/src/apple.ts`, `player.ts`, `apps.ts`, `share.ts` | Calls to Apple and their limits; the one clip player; links to other apps; sharing | Built |
| `site/src/app.tsx`, `search-box.tsx`, `start.tsx`, `list.tsx`, `song.tsx`, `cards.tsx`, `apple-parts.tsx`, `panel.tsx`, `words.ts`, `style.css` | How it looks and what it says | Built |
| `site/about.html`, `privacy.html`, `404.html`, `tools/pages.ts` | The plain pages. The build puts in contact, address and the parts about clips | Built |
| `site/public/icon.svg`, `icon-192.png`, `icon-512.png`, `touch-icon.png`, `sharing.png`, `manifest.webmanifest` | The sign of the site, the sharing picture, and what a phone needs for its home screen. `node tools/pictures.cjs` draws the PNG files again | Built |
| `site/public/_headers` | Security and caching | Final, unless a browser test shows a fault |
| `site/public/apple-music-badge.svg` | Apple's own badge file | Never change or redraw it |
| `site/public/fonts/` | Anek Latin at one weight, from narrow to wide letters, for titles. `sign.ts` knows the width of each letter, so a new font file needs new numbers there | Final |
| `worker/src/body.ts`, `env.ts` | Safe reading of a request body; the names of the server's tools | Final |
| `worker/src/index.ts`, `event.ts`, `chart.ts`, `reply.ts` | The server: its addresses, votes, chart songs and the jobs that read the charts | Built |
| `tools/compare.ts`, `report.ts`, `ready.ts`, `launch-check.ts` | The report and the launch check | Built |
| `worker/migrations/0001_start.sql` | Database tables | Final. Once online, never edit it; add `0002_….sql` |
| `e2e/run.cjs`, `fake-apple.cjs` | Browser tests with a pretend Apple | Built. Add a test for every new behaviour |
| `wrangler.jsonc`, `vite.config.ts`, `vitest.config.ts`, `package.json` | Tested settings and exact versions | The database id is made up |
| `docs/RESULTS.md`, `results.json` | Measured numbers and how to repeat them | Final |
| `docs/ML-PLAN.md` | The plan for better picks with ML: steps, gates, which data may train a model | Open. Write each result into its table |
| `docs/SOURCES.md` | Every outside fact, with its link | Add to it |
| `docs/OWNER.md` | What only the owner does | Keep it correct |
| `docs/TASTE-TEST.md` | A sheet on which people judge the picks. Made by the engine | Not your job |
| `docs/NOTES.md` | Your own notes: assumptions, things not checked | Yours |

"Final" means: change it only for a real bug, with a test that fails first, or for a step of `docs/ML-PLAN.md`, whose section 3 names the files it may change. If you change `engine/`, export again with `make -C engine site`.

**Take care with a new export.** `make -C engine site` makes the whole site from `data/`. A rebuilt `data/` never has exactly the same songs, because Apple's answers change: on 24 December 2026 it lacked 295 songs of the site, among them "Softly" from the start page. To add songs without moving any, use `python -m nextsong add` in `engine/`. It works on files that have no `clues` yet, so for a second time it needs a small change (`extend.py`).

`npm run dev` builds the site and starts it with a local database at http://localhost:8787. Wrangler prints an advert for a tool called `cf`; ignore it.

---

## 5. File shapes

`site/src/types.ts` has the exact types.

- **`/data/version.json`** → `{"version": "…"}`. Browsers keep it for five minutes. Everything else sits under `/data/<version>/` and never changes, so a page never mixes two versions. The engine keeps the version before the newest one for visitors who still have it open.
- **`/data/<version>/songs.json`** (910 KB, 378 KB compressed): 12,634 songs, 6,695 films and albums, 4,803 singers. The first 12,000 are the best known; the 634 behind them belong to languages that have few. `clues` holds the learned factors for chart songs, in thousandths. Films and singers are lists; each song points to places in them. Year 0 means unknown. Language `""` means "Other".
- **`/data/<version>/next/<n>.json`** (about 25 KB compressed), where n is the Apple song number modulo 256: the 100 best next songs of each song, as `[row, score, reason]`.

---

## 6. The recommender

**Do not rewrite this.** Call these functions:

```ts
const file: SongFile = …;                          // songs.json
const lib = await openLibrary(file, new Map(), () => new Promise((done) => setTimeout(done)));
lib.index.find("tumhi ho");                         // up to 5 rows, best first
lib.shop.rowOf.get(1635014240);                     // row of an Apple song number, undefined if unknown
lib.shop.song(row);                                 // title, film, singers, year, language, explicit
lib.places.films[song.film]; lib.places.singers[k]; // names (film is -1 when there is none)
lib.file.films[song.film]?.[1];                     // 1: surely a film. 0 or undefined: call it an album
lib.shop.popular("ta");                             // rows of Tamil songs, best known first
addChart(lib, chartSongs.slice(i, i + 20));         // after GET /api/new: adds them to search and picks
five(lib.shop, visit, skipped, shown, Math.random()); // the five cards
```

**Before `five` can work,** `lib.shop.next` must hold the lists of the last five songs of the visit (`NEWEST` in `rank.ts`): `next.set(row, list)`. Load the files you need, each once. Chart songs have no file: `addChart` works out their list.

**Add the chart songs in pieces of 20,** each song once, with a short rest after each piece, as for `openLibrary`. All 200 at once would block a cheap phone for about half a second. The result is the same.

**How it picks,** so that you can explain it on the About page:
- It learned from 6.6 million plays by 2,382 members of [ListenBrainz](https://listenbrainz.org), who share their listening history publicly.
- Two songs are close if many different people play them within five songs of each other. One person counts at most twice for a pair.
- Songs from the chart have no plays yet. Their picks start from film, singers and language; then a small learned table raises songs in the same language and from about the same years (`engine/nextsong/chart.py`).
- Clues from the song itself fill the gaps: same film, shared singers, same language. The fewer listeners a song has, the more the clues count.
- "Often played with" is only said when at least three different listeners did it, and "Fans of … also play …" only when at least five play both.
- The last five songs of the visit count, the newest most.
- The engine never picks more than two songs from one film or two by one main singer in one set. Two versions of the same song never appear together.
- Of the five cards, the first three are the engine's best. The fourth is a chart song in the same language, or the engine's fourth. The last is one of the 50 best-known songs in that language, drawn at random: a fair comparison for the engine.

`docs/RESULTS.md` has the test and the numbers.

---

## 7. The page

### 7.1 Loading
1. Every page is complete before any script runs: the start page, and for each song its page with the song and card 1. What a page was drawn from stands in it as JSON (`id="ready"`), and the script goes on from there. Until the songs are loaded, links work as plain links, and whoever types reads "Loading songs…". Clip, "Full song", Like and Skip on card 1 already work; a vote is sent at once and counts for the visit when the songs are there.
2. Load `version.json`, then `songs.json`, then open the library as in section 6. Then run the search for whatever was typed meanwhile.
3. Ask `/api/new` in the background. If it answers, call `addChart`. If not, carry on without a word. A search that is open then gets the new songs below those already listed. When a song is on screen and its five cards are there, ask for the chart of its language too (`/api/new?chart=kn`), once for each language. The cards on the page stay; the next five can have a song from it.
4. If the songs cannot be loaded: "Could not load the songs. Check your connection." and a "Try again" button.
5. While a `next` file loads: empty cards for those that will come, and "Loading the next songs…". If it cannot be loaded, in place of the cards: "Could not load the next songs." and "Try again".

### 7.2 Search and start view
- Show the five results of `find` on every letter typed: title, film or album, main singer, year. Tapping one picks it, and so does Enter for the first one.
- After a pick the box is empty again, and the keyboard's place moves to the title of the song on screen.
- Nothing found and at least two letters left after `fold`: "We don't have this song yet. Try the film or singer." (`fold` turns "aa" into "a", so somebody who types "aashiqui" does not see this too early.)
- `fold` knows Latin and Hindi letters only. If letters were typed and it returns nothing, as for Tamil or Telugu letters, show the same two sentences and add: "Search works with English and Hindi letters."
- It must work with the keyboard alone and with a screen reader.
- Six example songs from `EXAMPLES`.
- A link for every language with at least 20 songs, most songs first: its own name in its own letters, and the English name from `languages`.
- **Lists:** the best-known songs in a language, by a singer, or from a film, 24 at a time, with "More songs". On the song on screen, the film and each singer lead to their list, if it has another song.

### 7.3 What happens when
The page keeps four things in memory only: the song on screen, `visit`, `skipped` and `shown` (every song that was on a card). A reload forgets them.

| The visitor | On screen | Cards | Sent to the server |
|---|---|---|---|
| picks a search result, an example or a song from a list; opens a shared link; uses the browser's Back or Forward | that song | five new | nothing |
| taps the front of a card, or its arrow | that song | five new | nothing |
| taps Like on a card | no change | that card is marked "Liked" and says "More like this next." Nothing else moves | `like` |
| taps Skip on a card | no change | that card is marked "Skipped" and says "Less of *main singer* and *film* next." Its text and background fade. Nothing else moves | `skip` |
| taps "Five more" | no change | five new | nothing |
| starts a clip on a card | no change | no change | `clip` |
| taps the badge or an app link of a card | no change | no change | `open` |

- **Any song that comes on screen or is liked** goes to the end of `visit`. If it is already there, it moves to the end. If it was skipped, it leaves `skipped`.
- **"Five new"** means: call `five`, shuffle cards 2 to 5, show them, and add all of them to `shown`.
- After Like or Skip, both buttons of that card are off. There is no undo. Use `aria-disabled`, not `disabled`, so that the keyboard does not lose its place.
- A skipped card's Apple badge does not fade (rule 1 in section 2).
- **Picking the song that is already on screen** gives five new cards, but no new step in the browser's history.
- **Back to the start view or a list** shows it as it was left: as many songs, at the same height. Back to a song shows five new cards, so it begins at the top. `visit`, `skipped` and `shown` stay.
- If `five` returns fewer than five cards, show those. If it returns none: "That is all we know after these songs. Search for another one."
- Nothing on the page moves by itself. Only a tap on "Five more", which stands below the cards, takes the page up to the first new card.
- **Taps on the song on screen itself** (clip, badge, other apps, share) are never sent to the server.
- **Addresses:** a song is at `/song/<its title>-<Apple song number>`, for example `/song/tum-hi-ho-1073359419`. Only the number counts: an old title in the address leads to the right page (`lost.ts` on the "not found" page). Links of the first kind, `/?song=<number>`, keep working and turn into the new address. Chart songs have no page of their own and keep that kind. Lists are at `/?language=Tamil`, `/?singer=<name>` and `/?film=<name>&of=<number of one of its songs>`, because 275 film names belong to more than one film. Picking a song or a list adds a step to the browser's history. Back and Forward do not.
- **A song from the chart of a language** has the link `/?song=<number>&chart=kn`. Then wait for that chart instead of `/api/new`.
- **A number that `songs.json` does not have** may be a chart song: wait for `/api/new`, three seconds at most. If it is still unknown, show the start view with "We don't have this song any more." The address stays, so that a reload can still find a chart song later.
- **"Share"** uses the phone's own share window (`navigator.share`). Without one, it copies the link and says "Link copied".
- **The page title** is "<song title> | Song Next Door". Lists put their own title there. A shared link of a song shows "<song title> by <main singer>" and "Songs next door:" with the three best picks; other pages show the site's name and line. The picture is always the same one, made for the site, never a song cover. That picture needs the site's full address, `ADDRESS` in `settings.ts`. The owner knows it only after the first deploy. While it is empty, leave the picture out.

### 7.4 Reasons

`five` returns a reason, a row called `because` (a song of the visit, or -1) and `src`. X is the title of `because`.

| Reason | Text |
|---|---|
| 0 | Often played with X |
| 1 | Same film: *film* — or Same album: *album*, when the film mark is not 1 |
| 2 | Also by *singer* — the first singer in X's list who is also in the list of this song |
| 3 | Fans of *main singer of X* also play *main singer of this song* |
| 4 | Popular in *language of the song on this card* — or only "Popular" when it has none |
| 5 | You might like this |

When `src` is `new`, the text is instead "Lately on Apple's India chart", or for a song from the chart of a language "Lately on Apple's chart of Kannada songs" (Hindi: "Bollywood songs", because that is what Apple's chart holds). If the reason is 2, add ", also by *singer*".

### 7.5 Apple: covers, clips and badge
- One call per set of cards, straight from the browser. (Whoever lands on the page of a song makes two: one for the song and card 1 at once, one for the other four.) The address: `https://itunes.apple.com/lookup?id=<numbers, separated by commas>&country=IN`. Ask only for songs you have not asked about yet: the song on screen and the five cards, six at most.
- Apple allows about 20 calls a minute. Make at most 15 in any 60 seconds. Only requests to `/lookup` count; covers and clips come from other machines of Apple's. If the 15 are used up, wait; if the visitor moves on meanwhile, drop the call. After an error or a 403, make no call for 60 seconds, also not for cards that come meanwhile. Do not ask again by yourself: the first set of cards after that does. A reload or a second tab counts from zero, because counting across them would mean storing something.
- Send the call with `cache: "no-store"`.
- Use from each result: `trackId`, `trackViewUrl` (the badge's link), `artworkUrl100` (the cover; the page asks for the same picture at 264 pixels by changing the end of the address, which Apple does not document, and falls back to the address that Apple gave), `previewUrl` (the clip). Keep them in memory only.
- Accept only `https` addresses on `music.apple.com` or `itunes.apple.com` for the badge, `*.mzstatic.com` for covers and `*.itunes.apple.com` for clips. Treat anything else as missing. Without a good badge link, cover and clip are dropped too: they may not stand without the badge.
- Keep the room for cover, clip button and badge free from the start, so that nothing jumps when Apple answers.
- **A song Apple does not return,** or any call that fails: the card stays, without cover, clip and badge. No error message.
- **Clip:** one `<audio>` for the whole page, `preload="none"`. The button says "Hear a clip", then "Stop". Starting one stops the other. It also stops when its card leaves the page, when another app's panel opens, and when the page is hidden. A clip that does not play goes back to "Hear a clip" without a message.
- **Badge:** the file `/apple-music-badge.svg`, at least 30 pixels high, with some empty space around it, alternative text "Listen on Apple Music". It opens in a new tab.
- With `CLIPS` off, the page makes no call to Apple and shows none of this. "Full song" then also lists Apple Music, as a plain text link to `https://music.apple.com/in/search?term=<title and main singer>`.

### 7.6 Other apps
"Full song" is on the song on screen and on every card. It opens a sheet at the bottom of the screen with the title, the main singer and five links that open in a new tab. The text to search for is the title, a space and the main singer, encoded with `encodeURIComponent`.

| App | Address |
|---|---|
| YouTube | `https://www.youtube.com/results?search_query=<text>` |
| Spotify | `https://open.spotify.com/search/<text>` |
| YouTube Music | `https://music.youtube.com/search?q=<text>` |
| Amazon Music | `https://music.amazon.in/search/<text>` |
| JioSaavn | `https://www.jiosaavn.com/search/song/<text>` |

Gaana is missing because it refused our test machine, so nobody could see if its link finds the song.

Plain names, no logos. The panel never shows a cover or a clip, and while clips are on it does not mention Apple. The area behind it is filled completely, so that no other service stands next to Apple's covers.

### 7.7 How it looks
- **A street of painted houses.** Every song stands on a wall of one of six colours. Songs from one film or album share a colour, and two different ones on a page never do, so a repeated cover makes sense at first sight. A house keeps its colour when the visitor enters it.
- Yellow is only for the site's own voice: the start block, the head of a list, "Five more", and in the dark the clip buttons.
- Titles in Anek Latin: short ones in wide letters, long ones in narrow letters, each as large as its wall allows. The phone's own font for everything else.
- Light and dark, following the phone. Dark is the same street at night.
- Nothing scrolls sideways from 320 pixels up. Every button is at least 44 pixels high; a name within a line of text is as high as its line. Nothing may lie over a button.
- **On a phone of 360 × 650 pixels the next song's clip button is in sight without scrolling, and the page is under 1,900 pixels long.** Of 190 songs measured with one random card each, 189 meet the first and all meet the second. The random card can make a page 39 pixels longer, so the test always draws a tall one.
- Cards 2 to 5 look alike in every way, because the report compares how people like them (section 8.4).
- Nothing moves by itself. The only movement is the ring while a clip loads, and not even that for people who ask for less movement.
- The security header blocks `style="…"` in HTML and any outside script or font. Use the style sheet.
- Songs marked `explicit` show a small "Explicit" label.
- Do not show a language called "Other".
- It works in Chrome 111 and Safari 16.4 (both from 2023) and newer. That is what Vite builds for by default. Do not use newer functions.

### 7.8 About and Privacy
Two plain pages, `/about` and `/privacy`, with the same header and footer, which the build puts in. (Cloudflare serves `about.html` and `privacy.html` without the ending.)

**About** says: what the site does; how it picks (section 6, in simple words); the main result (the line "In one sentence" in `docs/RESULTS.md`); that the members of ListenBrainz are mostly keen music fans, so Hindi, Punjabi and Tamil are strong and other languages weaker; that part of their listening was probably chosen by the music apps' own autoplay. Credits: ListenBrainz and MusicBrainz (MetaBrainz Foundation) and Wikidata for data, Apple for clips and covers "provided courtesy of iTunes", Anek Latin (SIL Open Font License). And: "Song Next Door is not connected with Apple, YouTube, Spotify, Amazon or JioSaavn."

**Privacy** says, in this order:
- We have no accounts and set no cookies.
- When you like, skip, play a clip or open a song from a card, we store: that tap, the two song numbers, the card's place, the time, and a random number made for this page view. We cannot tell who you are. We delete it after 180 days.
- Your browser asks Apple for covers and clips, so Apple sees your internet address, as with any website.
- Cloudflare runs the site. It uses your internet address to deliver the page and to stop abuse. We do not store it.
- How to reach us: `CONTACT`.

---

## 8. The server

One Cloudflare Worker (`worker/src/`). Everything outside `/api/` is a plain file and never reaches your code.

### 8.1 `POST /api/event`

Body, at most 1,024 bytes of JSON:

```json
{"sid": "6f1c2f5e-3f0b-4a55-9d53-0d6b1c1f7a11", "kind": "like", "from": 1635014240, "to": 1073359419, "card": 3, "src": "engine", "version": "bd153cd3b3"}
```

- `sid`: a random UUID, made once per page load and kept in memory only. Made with `crypto.getRandomValues`: browsers have `crypto.randomUUID` only on https addresses.
- `kind`: `like`, `skip`, `clip` or `open`. `src`: `engine`, `new` or `popular`, as returned by `five`.
- `from`: the song on screen. `to`: the song on the card. `card`: its place on the page, 1 to 5, after shuffling.
- The browser sends it with `fetch(…, {method: "POST", keepalive: true})` and ignores the answer.

Checks, in this order:

| What must be true | Otherwise |
|---|---|
| The `Origin` header is missing, or it is this site's own address (`new URL(request.url).origin`) | 403 `{"error":"origin"}` |
| This internet address is within its limit (`PER_ADDRESS`, key: header `cf-connecting-ip`, or `none` if it is missing, as in tests) | 429 `{"error":"busy"}` |
| The body states its size and is not too large (`readBody`) | 411 or 413 `{"error":"size"}` |
| The body is a valid JSON object; `sid` is a lower-case UUID; `kind` and `src` are allowed words; `from` and `to` are whole numbers from 1 to 999,999,999,999; `card` is a whole number from 1 to 5; `version` is ten characters of 0-9 and a-f | 400 `{"error":"bad_event"}` |
| This page load is within its limit (`PER_TAB`, key: `sid`) | 429 `{"error":"busy"}` |

Then `INSERT OR IGNORE` and answer 204, also when the same vote was already there. Unknown extra fields are ignored. If the database fails: 503 `{"error":"later"}`, and log the reason without the body. Other methods: 405.

### 8.2 `GET /api/new`

Answers `{"songs": [ChartSong, …]}`: every song in `new_songs` last seen in the past 60 days, newest `last_seen` first, then by `place`, 200 at most. Header `cache-control: public, max-age=3600`. If the database fails: 503. The browser drops the songs it already has (`addChart` does that).

**`GET /api/new?chart=kn`:** the songs of Apple's chart of one language, in the same form: seen in the past 60 days, today's chart first, 60 at most. With `&song=<Apple number>` that song comes first, if this chart ever had it in those 60 days: a shared link must open after the song has left the chart. A language without a chart: 400 `{"error":"chart"}`. The languages are in `site/src/charts.ts`; a test compares them with the server's.

### 8.3 The jobs (`scheduled`)

At 21:23 UTC, the Top 100 and the cleaning:


1. Read the chart: `https://rss.marketingtools.apple.com/api/v2/in/music/most-played/100/songs.json`. The numbers are in `feed.results[].id`, as text, best first.
2. Read the details of all of them in one call: `https://itunes.apple.com/lookup?id=<numbers>&country=IN`. Keep results with `kind` = `song`. Both calls send `User-Agent: song-next-door/1.0`: without one the chart answers 400, and Cloudflare sends none by itself.
3. If either call fails, takes longer than 15 seconds, or gives fewer than 50 usable songs: keep yesterday's list and write one line to the log with the reason.
4. Otherwise save each song: `trackId`, `trackName`, `artistName` → credit, `collectionName` → album (empty if missing), year of `releaseDate`, `primaryGenreName` → genre, `trackExplicitness` = `explicit`, place on the chart, last seen now. A song that is already there gets the new place and `last_seen`; `first_seen` stays. Cut every text at 300 characters.
5. In every case, also when step 1 or 2 failed: delete songs last seen more than 60 days ago and events older than 180 days.

Try it locally: start `npx wrangler dev --test-scheduled --host song-next-door.workers.dev`, then `curl "http://localhost:8787/cdn-cgi/handler/scheduled?cron=23+21+*+*+*"`. That makes two real calls to Apple. (`/__scheduled` does not work here, because everything outside `/api/` is a plain file. Without `--host`, the local tool says it is `example.com`, which Apple's chart refuses.) Tests must use made-up answers instead.

**The charts by language.** The same job runs at minute 23 of the hours 0 to 13 UTC and then reads the chart of one language: the hour is its place in `GENRES` (`chart.ts`), so hour 4 is Kannada. Each language is new once a day.
1. Read `https://itunes.apple.com/in/rss/topsongs/limit=60/genre=<number>/json`. The numbers of the songs are in `feed.entry[].id.attributes["im:id"]`.
2. Read the details as above and save them the same way, in the table `chart_songs`, which also has the language. The list itself does not say which songs are explicit.
3. Fewer than 20 usable songs, or a failed call: keep yesterday's songs and write one line to the log.
4. The daily job deletes songs last seen more than 60 days ago.

Try one locally with `&time=<milliseconds since 1970, in the hour of that language>` after the address above. These charts rank sales in Apple's store, not plays: use them to find songs, not to judge how popular they are, and never to train anything.

It is not known if Apple answers calls that come from Cloudflare's machines. If it refuses, the site works without chart songs. Tell the owner; do not look for a way around it.

### 8.4 The report

`npm run report` reads the votes from the live database (`wrangler d1 execute DB --remote --json`) and compares the engine with popular songs.

- **Each engine alone.** Votes carry the data version. `tools/engines.ts` says which engine made which version, and every engine gets its own comparison and its own count of 900. After an export, add the new version there; a test fails until you do.
- **Counted:** `like` and `skip` on cards 2 to 5 whose `src` is `engine` or `popular`. If one `sid` has both a like and a skip for one song, leave out both.
- **Fewer than 900 counted ratings:** print only "Not enough yet: N of 900 ratings." No shares, no preview.
- **900 or more:** print the share of likes for each side, the difference, and its 95% range. The range comes from drawing page loads (`sid`) again 2,000 times with a fixed start number.
- **Verdict:** whole range above 0: "Visitors like the engine's picks more often than popular songs." Whole range below 0: "Visitors like popular songs more often than the engine's picks." Otherwise: "No clear difference."
- Look once at 900. If there is no clear difference, look once more at 1,800, and stop there. Looking again and again finds a "winner" by luck.

Why 900: in simulations with four or five ratings per visitor, 900 ratings found a real difference of 15 points (60% against 45%) in 96 of 100 cases and one of 10 points in 76 of 100.

Put the sums in one function without network or files, and test it with made-up votes.

---

## 9. Steps

**All seven steps are built** (23 December 2026). The list stays here because it says what each part must do and which test proves it. For a change, work the same way. The next steps are in `docs/ML-PLAN.md`.

One step at a time. After each: run `npm run check`, commit locally, and write the owner three lines: what works now, what you did not check, what comes next. If nobody reads along, collect them in `docs/NOTES.md`.

| Step | Build | Done when |
|---|---|---|
| 1. Start | Run both commands of section 4. Start a local git repo if there is none | Both pass, or you have said why the second cannot run |
| 2. Search and song | Loading, start view, search, the song on screen, links, Back, Share | Browser tests 1 to 5 and 21. The parts about cards and `next` files wait for step 3 |
| 3. Cards | The five cards, reasons, Like, Skip, Go, Five more | Browser tests 3 and 5 to 9. A unit test for every row of the table in 7.4 |
| 4. Apple and other apps | Covers, clips, badge, limits, the panel | Browser tests 10 to 15 |
| 5. Server | 8.1 to 8.3, and the page sends events | Tests for every row of the table in 8.1, a repeated vote, both limits, a broken chart, a short chart, old rows deleted. Browser tests 16 and 17 |
| 6. Launch checks | About, Privacy, site icon, sharing picture, README, `npm run launch-check`, both deploy commands | Browser tests 18 to 20. The launch check fails until the owner has filled in contact and database id, and says so |
| 7. Report | 8.4 | Tests: 899 ratings refuse; a clear win; no difference; double votes; card 1 ignored |

- **`npm run launch-check`** fails with a clear message for each of: `CONTACT` is empty; the database id in `wrangler.jsonc` is still the made-up one; `data/` or `raw/` is tracked by git. An empty `ADDRESS` is only a reminder, not a failure.
- **`npm run deploy`** runs `check`, then `launch-check`, then the database migrations on the live database, then `wrangler deploy`.
- **`npm run deploy-without-clips`** is the owner's emergency switch in case Apple objects. It must be quick: `launch-check`, build with `VITE_CLIPS=off`, `wrangler deploy`.
- Never run these two yourself. `docs/OWNER.md` tells the owner how.
- **README:** what it is, a picture, how it works, how to run it, the measured results with their limits, credits, licence. It says that `data/` is not included and how to make it.

### Browser tests

They are in `e2e/run.cjs`. After a build, `E2E_ONLY=3,4b npm run e2e` runs only those. Run each at 360 and 1280 pixels, unless it says otherwise. `fake-apple.cjs` stands in for Apple. Never call the real one from a test.

1. Typing `tumhi ho`, `तुम ही हो` and `aashiqui` each shows "Tum Hi Ho" among the five results. Tapping it puts it on screen and into the address.
2. `xqzt` has no result and shows the sentence from 7.2.
3. With `songs.json` delayed by two seconds, letters typed meanwhile give results as soon as it is there. With `songs.json` failing, "Try again" works. The same for a `next` file.
4. Opening `/?song=1073359419` shows that song and turns into its new address. So does an address with an old title. An unknown number shows the sentence from 7.3. So does one while `/api/new` hangs, after three seconds. Back returns to the song before.
5. Search, choose a song and reach a card with the keyboard alone.
6. A picked song gets five cards with five different songs, and each has a reason.
7. Like and Skip mark their own card only. "Five more" gives five songs that were not shown before.
8. A tap anywhere on the front of a card, or on its arrow, puts that song on screen, with new cards.
9. A test song with the title `<img src=x onerror=alert(1)>` (change the answer for `songs.json` in the test) appears as text.
10. Nothing plays before a tap. One clip at a time. After a clip ends, nothing starts.
11. Every cover and clip has the badge with the right link and the words "provided courtesy of iTunes" in the same card.
12. The panel for other apps has five right links, no cover, no clip and no badge. Opening it stops a clip.
13. Apple down, and Apple busy (403): cards, reasons and links to other apps still work, no cover or clip shows, and no second call within 60 seconds.
14. Moving quickly through many songs makes at most 15 calls to Apple in 60 seconds.
15. A build with `VITE_CLIPS=off` makes no call to Apple. (Once is enough, at 360 pixels.)
16. Like, Skip, clip and open each arrive in the local database once, with the right fields.
17. A chart song (put one into the local database) is found by search, opens from its link, and gets five cards. With every `/api/` call failing, everything else works and nothing looks broken.
18. axe finds no serious or critical fault: start, search results, a list, song with cards, panel, About, Privacy; in light and in dark.
19. The first view, and the page of a song (19b), without anything under `/data/`, transfer less than 200 KB.
20. With the processor slowed 4 times (`Emulation.setCPUThrottlingRate`), each typed letter shows its results within 50 ms, once the songs are loaded. (At 360 pixels only.)
21. On a phone of 360 × 650 pixels the next song's clip button is in sight, and the page is under 1,900 pixels long. On tablets and laptops (21b) the song on screen stays low, and no text leaves its wall.
22. Songs from one film share a colour, songs from two films never do, and a house keeps its colour when it is entered.
23. Nothing lies over a button or a link.
24. Nothing moves by itself, and nothing turns for people who ask for less movement.
25. All songs have a page with the right title for sharing.

With a letter: 2b lists of languages and Back, 2c lists of films and singers, 3b a song page before the songs are loaded, 3c the same when loading fails, 3d what the build drew equals what the script begins with, 4b "Share", 11b nothing moves when Apple answers, 11c covers when Apple drops the sharper ones, 16b an address without https, 17b our own server down, 17c a search before the chart songs have come, 18b About and Privacy.

The test already there also fails on any call to an unknown address, any error in the console and any sideways scrolling. Keep it that way for all tests.

---

## 10. What nobody has checked yet

- Real phones: how clips play on an iPhone, and how each music app opens from a link.
- If people like the picks. The test used past listening. The owner's taste test (`docs/OWNER.md`) comes before launch, the live comparison after.
- If Apple answers Cloudflare's machines (8.3).
- Apple's own view of this use. We read the rules; nobody here is a lawyer.
- How a link looks in WhatsApp. The pages say what WhatsApp's documents ask for, but nobody has sent one yet.
- If Gaana's search link works (section 7.6).
- The gains in `docs/ML-PLAN.md`. They were measured on the shipped lists, not on `data/`, and not with listeners.

**Search engines.** Every song page says `noindex` for now (`draw.tsx`). Two reasons: a later move from `workers.dev` to an address of our own would need redirects for at least a year, and Google punishes masses of pages that hardly differ. When the site has its own address, open only about 1,500 pages first: the 1,000 best-known songs and the 100 best-known of each language. Then watch what Google does with them before opening more.
