# Song Next Door: build handover

Prepared 23 December 2026, brought up to date on 25 December 2026, with the new design. This file is complete on its own. If anything you were told earlier differs, follow this file. Where the code differs, the code is right, except for the rules in section 2: then ask.

**Status.** The website is built: steps 1 to 13 of section 9, then the new design, five more ways to find a song (7.14) and the watchman (8.6). **It is online since 25 December 2026** at https://listen.song-nextdoor.workers.dev, without full songs, and since that day with the new design. Cloudflare builds it from `main`. Something new goes there only with the owner's yes. The phone app is built too, without songs by artists, and is in no store. All tests use a pretend Apple and a pretend YouTube, and nobody has tested site or app on a real phone (section 10).

**What waits for the owner** is in `docs/OWNER.md`: the tables of the watchman (section 4 there), a Google key for the list of videos, and the open questions. Without that list (section 5) the build leaves full songs out by itself. The code is public at https://github.com/JASHD12/song-next-door, without `data/`, which is only in the owner's zip.

**Better picks with the help of ML,** still free: the plan with its open steps is `docs/ML-PLAN.md`. Built so far: learned clues for chart songs, 634 more songs for thin languages, and new songs from Apple's charts of 14 languages. The gain is small, and most other ideas did not help (`docs/RESULTS.md`). The site does not wait for the rest.

**The assistant "Ask for a song", a small model of our own and a lab** are built since 25 to 29 December 2026 and stand on `main` by the owner's decision, there **all switched off**. In the branch `ask-fix` (30 December 2026, made from `ask-live` and repaired after two tests) the assistant alone is **switched on**, for the owner to decide about: whoever puts that version on `main` puts the assistant online. First the owner's steps in `docs/OWNER.md`, section 4, "Put 'Ask for a song' online". The way back is `ASK = "off"`. Speaking, MCP, A2A and learning stay off. `docs/AI.md` explains the assistant, `engine/pupil/README.md` the small model, `engine/lab/README.md` the lab. The switches are `ASK` and `ASK_MIC` in `site/src/ask/settings.ts`, `MCP` and `A2A` in `worker/src/mcp/settings.ts`: turn none on without the owner's yes.

**The phone app** for Android and iPhone is in `app/`, and everything about it is in `HANDOVER-APP.md`. This file is about the website. Its sections 2, 5 and 6 hold for the app too, and the app uses many files of `site/src/`. So a change there needs the app's tests as well.

**Start here:** read this file and `AGENTS.md`, then run the two commands in section 4.

---

## 1. The job

Build a free website for people who like Indian songs, and the international ones that they play too. A visitor picks a song. The site shows the song that people often play next, and four more, each with a short reason. They tap to hear a 30-second clip from Apple, play the full song in YouTube's player on the page, or open it in the app they already use. The next song can start by itself. Likes and playlists stay on their own device. No login, no adverts of ours, no payment.

**What matters most, in this order**
1. The picks and reasons are true. We show only what we measured.
2. It works on a cheap Android phone with a slow connection.
3. If Apple, YouTube or our own server is down, search and picks still work.
4. It costs ₹0 a month.

**What the visitor sees**

| Part | What it does |
|---|---|
| Top of the page | Search box, always there |
| Start view | A link for each language, six example songs, what the site is for, more ways to find a song, the chart, decades, singers, films. For who has said yes: where they stopped, and their songs |
| The song on screen | Title, film, singers, year, language, clip, Apple Music badge, "Full song", Like, "Share" and ⋯ ("More": add to a list, other apps, radio) |
| One large card and four smaller ones | The next songs. Each has a reason, a clip, Like, Skip, "Full song" and ⋯. A tap on its front goes to that song, a tap on the reason explains it |
| Below the cards | "Five more" |
| Lists | The best-known songs of a language, decade, singer or film, songs from the chart, all songs that a search finds |
| Your songs | Liked songs, history, own lists, mixes, numbers. Only on this device |
| More ways to find a song | Ten for today, a song finder, a mix of chosen songs, the way from one song to another |
| The dock, at the bottom of the window | YouTube's player with the song that plays, Back, Next, "Up next" and "More". Only there while the visitor listens |
| Other pages | About, Privacy, the app's Privacy, Terms |

**Words used here**
- *Row*: a song's place in `songs.json`, starting at 0. Rows are in order of popularity.
- *Apple song number*: Apple's number for one song, for example 1635014240. It is the song's name in links and in everything we store.
- *Visit*: the songs this visitor chose or liked since the page was opened, newest last.
- *Card*: one of the five suggested songs. Card 1 is the large one.
- *Wall*: the coloured area on which a song stands. Songs from one film have the same colour (section 7.7).
- *Chart song*: a song from one of Apple's charts for India, the Top 100 or that of a language, that `songs.json` does not know yet.
- *Full song*: the whole song, in YouTube's player on our page. A *clip* is Apple's 30 seconds.
- *Dock*: the place at the bottom of the window with YouTube's player. It opens with the first full song and goes when the visitor closes it.
- *The record*: what stays on the visitor's device after a yes (section 5).
- *Queue*: the full songs heard since the dock opened, the one that plays, and those to come.
- *Site with full songs*: one that was built with the switch `FULL` on (section 7.9). A site without them has no dock and never calls YouTube.

---

## 2. Rules that never bend

1. **Apple's clips and covers** ([Apple's rules](https://performance-partners.apple.com/search-api)): play only after a tap. Stream only, never save or cache them. When a clip ends, nothing else starts. Wherever a clip or cover is shown, the same card or panel also has the untouched Apple Music badge, linked to that song, and the words "provided courtesy of iTunes".
2. **Apple's clips and covers may not promote another service.** The other music apps sit behind their own button, on a panel without Apple's clip or cover. **While the dock is open, nothing from Apple is on the page,** and Apple is asked nothing. "Full song" stands next to Apple's cover, so it does not name YouTube. The dock does.
3. **No adverts of ours**, no sponsored songs, no affiliate links. YouTube's player may show YouTube's adverts. Never hide, skip or change them, and never earn with them.
4. **No claim we did not measure,** on the site or in the README. Numbers come only from `docs/results.json`. The README may also use the result files of the assistant, the small model and the lab (`docs/ask-*.json`, `docs/graph-results.json`, `engine/pupil/space/numbers.json`, `engine/lab/`) and measurements written down in `docs/NOTES.md` and `docs/AI.md`, each with its limits. Nothing about live visitors before 900 ratings (section 8.4).
5. **Reasons are exact.** Use the reason that the ranking returns, in the words of section 7.4. Never write "people like you" or anything similar.
6. **No accounts, cookies or tracking.** Never store or log a visitor's internet address, and never send anything about a visitor to another company. (Their browser does ask Apple for clips. The Privacy page says so.) Likes, lists and settings stay in the visitor's own browser and never reach us. Nothing from YouTube loads before the visitor has read what that means and agreed.
7. **Song, film and singer names are outside text.** Show them as text, never as page code.
8. **The folders `data/` and `raw/` never go into a public repo,** and neither does the list of videos, because YouTube lets us keep it for 30 days only. `.gitignore` already leaves them out.
9. **No secrets in chat, code, commits or logs.** This project needs two: the owner's own Cloudflare login, and one Google key for `npm run videos`. The key lives in the environment variable `YOUTUBE_KEY` and nowhere else: not in a file, a log, a web address or the page.
10. **Never weaken a test or a fixed example to make something pass.**
11. **Say what you did not check.**
12. **YouTube's player** ([its rules](https://developers.google.com/youtube/terms/developer-policies), and how we keep each one: `docs/WHOLE-SONGS.md`): always in sight, at least 200 by 200 pixels, nothing in front of it, its buttons, links and adverts untouched. One player at a time. Only documented ways to steer it. No new song starts while the page is hidden. Only official uploads, none made for children. What YouTube's data service tells us is never older than 30 days. Playing is never behind a payment, a login, a task or a reward. No sound without the picture, no downloads.
13. **The site stays useful without YouTube.** Picks, reasons, search and lists are our own and work without it. The page offers no YouTube search, charts, comments or numbers of views.
14. **Our own player plays no song without written proof.** It exists only in the phone app, and a full song plays there only if every owner of the song has agreed in writing (`HANDOVER-APP.md`, sections 9 and 10).

**Where the code and a rule do not fully meet. The owner decides, and until then neither changes.** Rule 6 says that likes never reach us. The list of liked songs never does. But a tap on Like, Skip, a clip or an app link **on a card** is sent to our server (8.1), without a name, with a random number for this page load. The Privacy page says so. The report of 8.4 needs these taps. Either the rule gets the words "the list of likes", or the page stops sending, and then there is no comparison with popular songs.

---

## 3. Who decides what

| Decided. Do not reopen | You choose | Ask the owner first |
|---|---|---|
| The name, the one-line description, free, no adverts of ours | Layout, colours and wording, within sections 2 and 7 | Spending any money |
| The engine, the data, search and ranking (section 6), except for the steps of `docs/ML-PLAN.md` | How you split files and components | Putting anything online, or making a repo public |
| Preact, Vite, TypeScript, one Cloudflare Worker with D1 | Extra tests | Writing to anyone |
| Apple for clips and covers, YouTube's player for full songs | Order of work inside a step | Any new outside service or library that runs in the visitor's browser |
| No login, no cookies of ours. Likes and lists stay on the visitor's device | | Changing anything in section 2 |

**Do not build:** accounts, payments, downloads, song words (lyrics), playing on with the screen off (only the phone app may do that, with songs whose owners agreed in writing), any unofficial source of music, an admin page, comments, chat, or anything with AI-written text, except the one or two checked sentences of "Ask for a song" (decided on 25 December; online only with the owner's yes). There is no paid plan now. What a subscription could hold later is at the end of `docs/WHOLE-SONGS.md`.

**Decided by the owner on 24 December 2026**
1. The site stays a free song finder. Listeners pay ₹0.
2. Full songs on the website play in YouTube's own player, always in sight (rule 12), or in the free apps that people already have. We never stream a label's songs ourselves. The player stays switched off until there is a list of videos, which needs the owner's Google key (step 11).
3. A phone app is allowed. It plays in full only songs whose owners have agreed in writing, and it has no YouTube player. Its plan is `HANDOVER-APP.md`.
4. Likes, lists and a memory of the listener's taste are allowed, but only on their own phone. Nothing is kept there before they say yes, it is never sent to us, and one tap deletes it. There is one store for all of it: `site/src/mine.ts`.
5. A language model may label the 12,000 songs once with moods and occasions, for ₹3,000 at most and only with the owner's own key. People check 200 songs first. It writes no text for the site. **Replaced on 25 December,** see there.
6. International songs belong on the site: the best known ones among our listeners, if they pass their own test and take nothing from the picks of Indian songs (`docs/RESULTS.md`, "International songs"). "Forever" by HUGEL and Diplo is there because the owner asked for it.

**Decided by the owner on 25 December 2026**
1. The site goes online on Cloudflare's free plan at `https://listen.song-nextdoor.workers.dev`. No domain for now, so search engines stay out. The project at Cloudflare is called `listen`, so that the address does not say the name twice; the database is still called `song-next-door`.
2. It stays free: no payments. No login, no visitor analytics or error reports by other companies, and no second host or database (Vercel, Supabase, Clerk, Stripe, Resend, Pinecone, PostHog and Sentry were looked at and left out).
3. The website is for the whole world. The phone app comes out for Android only, and in India only. No iPhone app in Apple's store for now, because Apple's account costs $99 a year. Its code stays, and iPhone users have the website.
4. No login, also not for the listener's own settings: they stay on the phone, and "Save a copy" takes them to a new one.

**Decided by the owner on 25 December 2026, about AI**
1. "Ask for a song" may be built, with free models at Cloudflare. It goes online only with the owner's own yes.
2. Models named moods for all songs, for 1 dollar in all, without people checking first. `APPROVED` in `engine/nextsong/label.py` holds the limits: 0.60 for the contest of models (0.53 used), 0.37 for the small model (0.23 used).
3. The second way of training (DPO) may cost up to 0.50 dollars, not before January 2027. `engine/pupil/start.py` refuses it earlier, and its line in `APPROVED` is still 0. Look first if January's credit is really there.

**Decided by the owner on 29 December 2026**
1. Songs from a screenshot: Tesseract may run in the visitor's browser.
2. README and the switched-off AI code go on `main`. One sentence in the README says that the project was built with AI coding tools.
3. The demo of the small model is prepared. Nothing goes to Hugging Face without the owner's yes.

**Not confirmed by the owner yet:** how points 1 and 2 fit together. That day the owner approved "no own player" in the plan for ML, and YouTube's player on the page in the plan for full songs. We read "own player" as one that streams songs itself. Then both hold.

"Ten for today" in the ML plan is a set of cards, not a playlist.

**The phone app may have** playlists, and full songs with a player that runs on, but only for songs under rule 14. Its own list of what not to build is in section 3 of `HANDOVER-APP.md`.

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

The first takes a while, because it runs all browser tests one after another, the second less than three. The second needs about 3 GB of memory and ends with "same numbers as docs/results.json". If your machine already has a Chromium, skip the `playwright install` and set `CHROMIUM_PATH` to it. If the second cannot run on your machine, say so and go on: the website needs no Python.

The local Cloudflare tools send usage statistics to Cloudflare and fetch one small file. To stop that, set `WRANGLER_SEND_METRICS=false`, `WRANGLER_SEND_ERROR_REPORTS=false` and `CLOUDFLARE_CF_FETCH_ENABLED=false`.

| Path | What it is | State |
|---|---|---|
| `engine/` | The song engine in Python: fetch, clean, match, learn, test, export | Final |
| `engine/studies/` | Three small tests behind `docs/ML-PLAN.md`. They read only the website's files, so they run without `data/` | Add to it |
| `engine/pupil/space/` | The demo of the small model for Hugging Face: page, MCP tool, two cards. Prepared, **not uploaded**. Its README has the owner's steps and open questions | Upload nothing without the owner's yes |
| `data/` | Cleaned listening data and Apple song numbers | Final. Not public |
| `site/public/data/` | What the website reads. Written by the engine | Final. Never edit by hand |
| `check/*.json` | Fixed examples: typed text → songs, visits → picks. `learn.json`: pools, new orders, waves | Final. Never edit by hand. After an export of the songs: `python -m learn examples` |
| `site/src/fold.ts`, `search.ts`, `rank.ts`, `incoming.ts`, `library.ts`, `types.ts` | Search and ranking in the browser | Final. `site/test/check.spec.ts` proves they equal the engine |
| `site/src/settings.ts` | Name, switches, example songs, contact | Add to it, keep the names |
| `site/.env.without-clips`, `.env.without-full-songs` | The switches of the owner's two emergency builds (section 9) | Built |
| `site/.env.pages`, `site/src/folder.ts`, `test-copy.css`, `tools/test-copy.ts` | The test copy for GitHub Pages (section 9): its switches and its folder, which is named only there; the one place that adds the folder to an address and takes it away; what its files need | Built. **Every address that goes to the browser past `page.link()` needs `placed()`,** or it leads out of the folder. Not in `address.ts`, which the app uses |
| `site/index.html`, `site/src/draw.tsx`, `tools/song-pages.ts` | The empty page, and the build step that draws the start page and 14,634 song pages with the same code as the browser. About 6 seconds. It gets the switches from `vite.config.ts`, because it reads no `.env` file | Built. Browser test 3d compares what the build drew with what the script begins with |
| `site/src/page.ts`, `memory.ts`, `files.ts`, `events.ts` | What is on the page and what a tap does; the visit; loading; telling the server about taps | Built |
| `site/src/learn/`, `worker/src/learn.ts`, `engine/learn/`, `tools/votes.ts`, `tally.ts`, `learned.ts`, `.github/workflows/learn.yml` | Picks that learn from likes and skips: `docs/ML-PLAN.md`, section 9. The switch, two cards in a comparison, the second note, the step with its gate and its pretend visitors, the questions to the database, the job | Built, **switched off**. Only the owner switches it on (`docs/OWNER.md`, section 11). `site/learned.json` is written by `python -m learn`, never by hand |
| `site/src/step.ts` | The five cards in the browser's history, so that Back and a reload find the same (7.3) | Built |
| `site/src/kept.ts`, `stay.ts`, `place.ts` | The reading position: when a part goes by itself, when a tap changes its own list, and when the visitor comes back to a page | Built |
| `site/src/address.ts`, `lists.ts`, `lost.ts`, `find-names.ts` | All addresses; the lists; the way from an old address of a song to today's, and from a shared list with `%23` to its `#`; films and singers in the search. `DAYS` in `lists.ts` must equal `KEEP_SONGS` in `worker/src/chart.ts` | Built |
| `site/src/sign.ts`, `wall.ts` | How large and wide a title is painted; the colour of its wall | Built |
| `site/src/apple.ts`, `player.ts`, `apps.ts`, `share.ts` | Calls to Apple and their limits; the one clip player; links to other apps; sharing | Built |
| `site/src/app.tsx`, `search-box.tsx`, `start.tsx`, `list.tsx`, `song.tsx`, `cards.tsx`, `apple-parts.tsx`, `panel.tsx`, `keys.tsx`, `keys-help.tsx`, `nearby.tsx`, `words.ts`, `style.css`, `plain.css` | How it looks and what it says. `plain.css` is only for About, Privacy, Terms and "not found" | Built |
| `site/src/why.ts`, `explain.ts`, `told.ts` | The reason on a card; what a tap on it explains; the line after a skip (7.4) | Built |
| `site/src/front.ts`, `kind.ts` | What the start page shows; does somebody search for a kind of song instead of a name (7.2) | Built. The words in `kind.ts` are lists made by hand |
| `site/src/nav.tsx`, `art.tsx`, `shelf.tsx`, `grow.ts`, `site/public/theme.js`, `art.svg` | The menu with "Light"; our drawn tiles; a row of tiles; the tile that grows into the song; colours and who comes back, before the first drawing | Built |
| `site/src/usual.tsx`, `chosen.tsx` | The usual music app (7.6) | Built |
| `site/src/videos.ts` | Which YouTube video belongs to which song, and until when we may use that | Built |
| `site/src/video.ts`, `queue.ts`, `listening.ts`, `radio.ts`, `radio-next.ts`, `timer.ts` | YouTube's player through its documented script; the queue as plain functions; what happens when a song ends or fails; the picks of a radio; the sleep timer's clock | Built |
| `tools/match.ts` | Does this video belong to a song of ours? Plain functions. Section 7.11 | Built. After a change count up `RULES` in `youtube.ts` |
| `tools/youtube.ts`, `videos.ts`, `old.ts` | Collects the list of videos; the command around it, with network and files; deletes what is 30 days old | Built. Not yet tried with the real YouTube |
| `tools/channels.tsv`, `wrong-videos.tsv` | The channels that count; the videos that must not be used for a song | Add to them |
| `site/src/late.tsx`, `parts.tsx`, `parts.css` | The dock, "Up next", the panel of a song, the help for the keys and "singers next door" are in one later file, `parts.tsx`. `late.tsx` asks for it as soon as the page is awake, and says so when it is slow or missing | Built. **Nothing in the first script may import `parts.tsx`, `dock.tsx`, `video.ts`, `panel.tsx`, `up-next.tsx` or `sheet.tsx`** (test 53f) |
| `site/src/extra.ts` | The second later file: `explain.ts`, `kind.ts` and `radio-next.ts`. `page.bring()` loads it, and `page.extra` has it | Built. **Nothing in the first script may import these three** (test 53f) |
| `site/src/on-root.ts` | `useOnRoot("bar")`: the class `has-bar` on `<html>` as long as that part of the page is there (7.7) | Built |
| `site/src/full-song.tsx`, `dock.tsx`, `up-next.tsx`, `sheet.tsx`, `play-all.tsx`, `radio.tsx`, `sleep.tsx` | The dock with its notice, and the buttons that play or queue a song; "Up next"; the frame of all panels; the buttons above a list; the sleep timer | Built |
| `site/src/moved.ts`, `copy.ts` | Old Apple numbers in what a visitor kept (section 5); "Save a copy" and bringing it back. `copy.ts` comes with "Your songs", because the scripts of the first view are at the limit of test 53f | Built |
| `site/src/mine.ts`, `keep.tsx` | The one record on the visitor's device, which the app reads too; the question before anything is kept | Built. Every new entry goes through `mine.ts` |
| `site/src/later.tsx`, `own-pages.tsx` | The visitor's own pages, in scripts of their own that come when they are needed. `later.tsx` has one entry for each file of pages, and loads anew when the next page needs another file | Built. **New own pages get a file and an entry in `later.tsx`, never into `app.tsx`,** and nothing in the first script may import them. Their styles stand in a `.css` of their own, imported by that file |
| `site/src/along.ts`, `qr.ts`, `came.ts`, `along-page.tsx` | "Copy my songs to another device": what stands in the link, our own QR drawing, taking the code out of the address (first view), both pages | Built |
| `site/src/finder.ts`, `.tsx`, `versions.ts`, `today.ts`, `.tsx` | The song finder with its filters, what counts as a remix or other version, "Ten for today" | Built. A new filter is one entry in `QUESTIONS`, one in `Wish` and one in the address |
| `site/src/blend.ts`, `.tsx`, `way.ts`, `.tsx`, `choose-song.tsx`, `behind.ts`, `pair.tsx` | "Mix songs" and "From song to song": the sums, the pages, the chooser, their addresses, both in one file | Built |
| `site/src/thing.tsx` | A page of ours as a tile, the drawn signs, and the ways that the start page and the mixes show | Built |
| `site/src/your-songs.tsx`, `saved-songs.tsx`, `past.ts`, `own-list.tsx`, `add-to-list.tsx`, `liked-song.tsx`, `pieces.tsx`, `going-on.ts`, `.tsx` | Your songs, liked songs and the history, an own list, its two buttons, the drawn parts of these pages, "Where you stopped" | Built |
| `site/src/list-link.ts`, `share-list.tsx`, `shared-list.tsx` | The link of a shared list (the app uses this file too), and its page | Built |
| `site/src/bring.ts`, `.tsx`, `take-along.tsx` | Bring songs from another app; copy a list as text or table | Built |
| `site/src/photo.ts`, `site/src/reader/`, `site/public/reader/` | Songs from a screenshot. `photo.ts`: pixels and words to songs, without a browser. `reader/pictures.ts` loads the reader and is itself loaded only after a picture was chosen; `reading.ts` is the worker, and its name stands in `_headers`; `engine.js` and the packed files are unchanged copies, pinned by check sum in `photo.spec.ts` | Built. **Never edit `engine.js` or the packed files** |
| `site/src/mixes.ts`, `mix.tsx`, `suggest.ts`, `.tsx`, `related.ts`, `.tsx`, `taste.ts`, `.tsx`, `numbers.ts`, `.tsx`, `picture.ts` | Mixes, songs that fit a list, singers next door, "Start with singers you like", your songs in numbers and their picture. Its colours must be those of `style.css` | Built |
| `site/public/youtube-icon.svg` | YouTube's own icon file for small use | Never change or redraw it |
| `site/about.html`, `privacy.html`, `app-privacy.html`, `terms.html`, `404.html`, `tools/pages.ts` | The plain pages. The build puts in head, foot, contact and address, and the parts about clips and full songs only when these are switched on | Built |
| `tools/app-privacy-copy.ts` | The app's privacy text. A copy of `app/src/privacy-text.ts` | Never edit. After a change there: `cp app/src/privacy-text.ts tools/app-privacy-copy.ts` |
| `tools/app-files.ts`, `video-list.ts` | What the site tells the app (section 5); keeps a list of videos off the site that may not be used | Built |
| `site/public/asked.js` | Keeps the start page out of sight while its address asks for another page (7.3) | Built |
| `site/public/icon.svg`, `icon-192.png`, `icon-512.png`, `touch-icon.png`, `sharing.png`, `manifest.webmanifest` | The sign of the site, the sharing picture, and what a phone needs for its home screen. `node tools/pictures.cjs` draws the PNG files again. `tools/street.cjs` has the houses, the sign and the colours for it and for the pictures of the app | Built |
| `site/public/_headers` | Security and caching | Final, unless a browser test shows a fault |
| `site/public/apple-music-badge.svg` | Apple's own badge file | Never change or redraw it |
| `site/public/fonts/` | Anek Latin at one weight, from narrow to wide letters, for titles. `sign.ts` knows the width of each letter, so a new font file needs new numbers there | Final |
| `worker/src/body.ts`, `env.ts` | Safe reading of a request body; the names of the server's tools | Final |
| `worker/src/index.ts`, `tap.ts`, `event.ts`, `wrong.ts`, `videos.ts`, `chart.ts`, `status.ts`, `reply.ts` | The server: its addresses, the checks of every tap, votes, wrong videos, songs of the Top 100 and the job that reads it | Built |
| `tools/watchman.ts`, `watch.ts`, `.github/workflows/watchman.yml` | The watchman (8.6): its rules, its round, when it starts | Built. Not yet tried on GitHub |
| `tools/compare.ts`, `engines.ts`, `reported.ts`, `report.ts`, `ready.ts`, `launch-check.ts` | The report and the launch check | Built |
| `worker/migrations/0001_start.sql` | Database tables | Final. Once online, never edit it; add a new file |
| `worker/migrations/0002_wrong_videos.sql`, `0003_language_charts.sql`, `0004_watchman.sql`, `0007_learning.sql` | The tables of 8.5, of the charts by language (8.3), of 8.6, and of learning (0005 and 0006: `worker/src/ask/` and `worker/src/mcp/` below) | The same. The owner's guide holds all of them as text to paste, so a new table belongs there too |
| `e2e/run.cjs`, `end.cjs`, `more/*.cjs`, `fake-apple.cjs`, `fake-youtube.cjs` | Browser tests, one file for each part, with a pretend Apple and a pretend YouTube | Built. Add a test for every new behaviour |
| `.github/workflows/checks.yml`, `browser-tests.mjs` | The checks at GitHub (section 9) | Built |
| `tools/try-copy.ts`, `tools/ask/try.ts`, the block `previews` in `wrangler.jsonc` | The copy at Cloudflare on which "Ask for a song" is tried with the real model, and the try itself: `docs/AI.md`, section 7 | Built. Tried on 29 and 30 December 2026 (`docs/AI.md`, section 8) |
| `site/src/ask/`, `ask-page.tsx`, `ask.css` | "Ask for a song" in the browser: search, questions, checks, sentences, the page. `graph.ts` and `engine/assistant/graph/steps.py` are the same thing twice: change both, then `python -m assistant.graph shared` | Built, on in the code since 30 December 2026. `danger.ts` finds wishes of people in danger, in plain code, before anything is sent, and on the server again; all texts and numbers of the help card are in `care.ts`. The usual search box shows the same card, also with `ASK` off (`care-in.ts`, `care-card.tsx`). No model may take back what the rule finds. What it lets through, a model is asked about on the server (`worker/src/ask/care.ts`, `ASK_CARE`), and songs wait for that answer; `tongue.ts` picks the language of the card then. Never keep, log or count a yes. If nobody could look, a quiet line leads to the card (`unheard`); an answer after the songs puts the card above them (`open`, `Late` in `turn.ts`). How it was measured, and what that does not prove: `docs/AI.md`, section 4. Try a change with `npm run ask-care`, and never tune with blind sentences. After a change run `tools/ask/danger.spec.ts` and `care-search.spec.ts`. The rule reads kinds of words (`LETTERS`, `means`) and fixed phrases. `engine/voice` on the branch `voice` holds a copy made by `dump-danger.mjs`, without `means()` as of 31 December 2026: make it again there. `beside.ts` reads "older" and "the same year" after the model, `heard.ts` what the model left out (rain, weddings, actors, described songs, days such as Holi and themes such as lullabies from `occasions.json`, a gym, "new"), `not.ts` what a wish does not want and what a further wish leaves as it was. Two films of one name are told apart only in `Tools.oneFilm`: our list and `rank.ts` know a film by its name alone, so the rest of the site still says "Same film" for both (open, `docs/NOTES.md`). **All four work in the page, on every plan, also on kept ones:** a fault of the model that a rule can see belongs there, not into the prompt, because a new prompt makes the kept answers of the contest useless. Every new pattern gets a look at how long it takes on 300 letters of nonsense (`tools/ask/not.spec.ts`). `engine.ts` is the big part, loaded after the yes; `talk.ts` is the little that the page needs before. A new meaning in the notice: raise `NOTICE` in `shapes.ts` |
| `site/src/ask/mic.tsx`, `mic.css`, `listen.ts`, `sound.ts`, `worker/src/ask/speech.ts` | Spoken wishes | Built, switched off by `ASK_MIC` |
| `worker/src/ask/`, `worker/migrations/0005_ask.sql` | The server's side: models, daily limit, kept plans, prompts. The live database does not have the tables yet. Without them the site works and the assistant says that it is not available (browser test 95p) | Built, on in the code since 30 December 2026 |
| `tools/ask/`, `tools/ask-files.ts` | Exam, contest, attacks and stand-in for the models; what the build adds when `ASK` is on. A changed prompt makes `contest.spec.ts` fail on purpose: the kept answers no longer fit | Built |
| `ask/<version>/`, `check/graph.json`, `check/ask-words.json` | The assistant's data and its fixed examples. The folder belongs to the same version as `site/public/data/<version>` | Made by commands, never by hand |
| `engine/assistant/`, `engine/assistant/graph/` | Moods, texts, numbers for meaning, music graph. `HOW-IT-FITS.md` in both says in which order to make them again. `years.py`: songs whose year is that of a newer film. Take years from `tools.year(row)`, `graphOf` or `textsOf`, never from the files | Built |
| `engine/evals/` | The exam: 200 wishes, their marking, the contest of models with its kept answers, a page for the owner's taps. **The check half stands in the open file, so it is closed by promise only:** a look needs `--why` and a line in `looks.tsv`. Never train with these wishes | Built |
| `engine/pupil/` | The small model: data, training, test. `wording.py`, `wording_fresh.py`, `data.py`, `facts.json`, `hindi.json` and `card.json` are fixed: one changed letter makes other data | Trained once. The check half is used once, after the last training |
| `engine/lab/`, `docs/MODELS.md`, `.github/workflows/lab.yml` | Experiments with models, their gates and the list of models. A new version of the site's data needs an entry in `models.json`, then `python -m lab models` | Built. Never edit `MODELS.md` by hand |
| `engine/lab/doctor/` | Looks for wrong songs, wrong years and double entries. A person decides. Its answers from Apple stay in `data/doctor/`, outside git | Built |
| `engine/lab/drift_report.py`, `.github/workflows/drift.yml` | A monthly report: are the lists getting old? | Built. Needs a base first (`engine/lab/README.md`) |
| `worker/src/mcp/`, `tools/ask/mcp-files.ts`, `worker/migrations/0006_programs.sql` | The doors for other programs, `/mcp` and `/a2a`: `docs/AI.md`, section 10 | Built, switched off |
| `wrangler.jsonc`, `vite.config.ts`, `vitest.config.ts`, `package.json` | Tested settings and exact versions | The database id is the owner's |
| `HANDOVER-APP.md` | Everything about the phone app | Keep it correct |
| `app/` | The phone app. `app/README.md` says how to run it, `app/RELEASES.md` and `app/store/` hold the way into the stores | Built, without songs by artists |
| `docs/RESULTS.md`, `results.json` | Measured numbers and how to repeat them | Final |
| `docs/ML-PLAN.md` | The plan for better picks with ML: steps, gates, which data may train a model | Open. Write each result into its table |
| `docs/SOURCES.md` | Every outside fact, with its link | Add to it |
| `docs/WHOLE-SONGS.md` | Why full songs come from YouTube, its rules, what we measured, what could be sold later | Add to it |
| `docs/OWNER.md` | What only the owner does | Keep it correct |
| `docs/TASTE-TEST.md` | A sheet on which people judge the picks. Made by the engine | Not your job |
| `docs/NOTES.md` | Your own notes: assumptions, things not checked | Yours |

"Final" means: change it only for a real bug, with a test that fails first, or for a step of `docs/ML-PLAN.md`, whose section 3 names the files it may change. If you change `engine/`, export again with `make -C engine site`.

**Take care with a new export.** `make -C engine site` makes the whole site from `data/`. A rebuilt `data/` never has exactly the same songs, because Apple's answers change: on 24 December 2026 it lacked 295 songs of the site, among them "Softly" from the start page. To add songs without moving any, use `python -m nextsong add` in `engine/`. It works on files that have no `clues` yet, so for a second time it needs a small change (`extend.py`).

`npm run dev` builds the site and starts it with a local database at http://localhost:8787. Wrangler prints an advert for a tool called `cf`; ignore it.

To see full songs without a Google key, write a small `site/public/data/videos.json` by hand, in the shape of section 5 and with today's date. Then the build switches them on by itself, and the real YouTube plays them.

---

## 5. File shapes

`site/src/types.ts` has the exact types.

- **`/data/version.json`** → `{"version": "…"}`. Browsers keep it for five minutes. Everything else sits under `/data/<version>/` and never changes, so a page never mixes two versions. The engine keeps the version before the newest one for visitors who still have it open.
- **`/data/<version>/songs.json`** (1,055 KB, 435 KB compressed): 14,634 songs, 7,732 films and albums, 5,729 singers. The first 12,000 are the best known Indian ones; the 634 behind them belong to languages that have few; the last 2,000 are the international ones, best known first. Those have `"wo"` ("International") in the place of the language, although it is none. `clues` holds the learned factors for chart songs, in thousandths. Films and singers are lists; each song points to places in them. Year 0 means unknown. Language `""` means "Other".
  - **`moved`**, `[[old number, number now, old title if it changed], …]`: 142 songs had a wrong Apple number until 24 December 2026, and links, likes, lists and saved files may still hold it. `Shop.rowOf` (`rank.ts`) finds a song by both numbers, `mine.ts` reads the visitor's record and files through this list (`moved.ts`), the app does the same (`HANDOVER-APP.md`, 6.2), and `tools/song-pages.ts` writes the song's page at its old address too. An old number is another real song at Apple, so never show Apple's answer to one, and leave it out of the charts.
  - **Numbers from 900001 to 999999 are ours:** 15 songs that Apple does not have in India, or only as another recording. Nobody asks Apple about them (`ownNumber` in `apple.ts`), so they show no cover, clip or badge.
- **`/data/<version>/next/<n>.json`** (about 25 KB compressed), where n is the Apple song number modulo 256: the 100 best next songs of each song, as `[row, score, reason]`.
- **`/data/videos.json`** (about 100 KB compressed, not in git) → `{"version": "…", "made": "2026-12-24", "videos": ["…", "", …]}`: for each row of `songs.json` the song's video at YouTube, or `""`. `npm run videos` makes it (7.11). It stands outside the versions, because it is made anew every month. `fresh` in `site/src/videos.ts` says if it may be used: it must belong to the same version of the songs, and be less than 30 days old. The build looks at it too, and our server gives out no older one (8). Without a fresh list it leaves full songs out, on the plain pages as well.
- **The record on the visitor's device,** in `localStorage` under `song-next-door` (`mine.ts`). Before a yes it holds only `agreed` (the number of the notice of 7.9 that was accepted), `keep` ("Keep playing similar songs") and `small` (the player's size). After it also:

| Name | What it holds |
|---|---|
| `may` | `"yes"`. A no is not written down |
| `likes` | Liked songs, 2,000 at most, newest first |
| `lately`, `seen` | The history, 200 songs each, newest first: songs chosen with a tap or played to the end, and songs whose page was open. The page shows them as one list (`past.ts`). Only `lately` counts for mixes and numbers |
| `lists` | 100 at most: `{id, name, made, songs}`, 500 songs each, a name of 80 letters |
| `going` | Where the visitor stopped: the queue and the last five songs of the visit. Counts for 14 days |
| `keys`, `light`, `usual` | If letter keys are on; light colours; the usual music app (7.6) |
| `ten` | "Ten for today" (7.14). Not in "Save a copy" |

  A song is `{id, title, singer, at}`, and `chart` when it came with the chart of a language, with title and singer as text, so it can be shown before `songs.json` is there. Every tab reads the record before it writes, and follows the browser's `storage` event. "Save a copy" writes the same as `song-next-door-<date>.json`. Bringing it back only adds.
- **The link of a shared list** is `/list#<code>` (`list-link.ts`). What stands behind the `#` never reaches a server. Some programs write it as `%23`: then our server gets the whole path and answers "Page not found", and that page repairs the address in the browser (`mended` in `address.ts`, `lost.ts`). We do not store it, and the Privacy page says so. The code has only letters and digits: `a` for this way of writing, the length of the name, name and Apple song numbers in groups of six, a check sum of four. A link holds the first 200 songs, about 1,300 letters. **Old links must open forever.** A new way of writing gets a new first letter. If songs are from Apple's chart of a language, the code begins with `b` instead of `a` and names those languages too.
- **`/app.json`** → `{"clips": {"android": false, "ios": false}, "oldest": {"android": 1, "ios": 1}}`: if the app may offer clips, and the oldest build that still counts. It comes from `APP_CLIPS` and `APP_OLDEST` in `settings.ts`. Browsers keep it for five minutes.
- **`/.well-known/assetlinks.json`** and **`apple-app-site-association`** let the app open `/song/…` and `/list`. The build writes them only when `APP_FINGERPRINTS` or `APP_TEAM` in `settings.ts` is filled in. Both are empty today. Variables that begin with `VITE_APP_` replace these settings, only for tries. The launch check refuses while one is set.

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
- It learned from 6.6 million plays of Indian songs and 15.9 million of international ones, by 2,382 members of [ListenBrainz](https://listenbrainz.org), who share their listening history publicly.
- Two songs are close if many different people play them within five songs of each other. One person counts at most twice for a pair.
- Songs from the chart have no plays yet. Their picks start from film, singers and language; then a small learned table raises songs in the same language and from about the same years (`engine/nextsong/chart.py`).
- Clues from the song itself fill the gaps: same film, shared singers, same language. The fewer listeners a song has, the more the clues count.
- "Often played with" is only said when at least three different listeners did it, and "Fans of … also play …" only when at least five play both.
- The last five songs of the visit count, the newest most.
- The engine never picks more than two songs from one film or two by one main singer in one set. Two versions of the same song never appear together.
- **International songs** (`WORLD` in `rank.ts`) never follow an Indian one, not even as a clue or a song drawn by chance. After an international song mostly international ones come. Of the last songs only those on the same side as the newest count (`counting`). So nothing changes for somebody who listens to Indian songs. A song of Apple's chart is international if we know one of its singers from international songs and none from Indian ones (`incoming.ts`).
- Of the five cards, the first three are the engine's best. The fourth is a chart song in the same language, or the engine's fourth. The last is one of the 50 best-known songs in that language, drawn at random: a fair comparison for the engine.

`docs/RESULTS.md` has the test and the numbers.

**International songs again.** `python -m nextsong world` makes them from the public listening files in `raw/` and Apple's search (about 50 minutes, up to 5.6 GB of memory; a stopped run goes on where it was), puts them behind the songs that are there and stops if any list of an Indian song would change. It takes a version without them. `world_titles.tsv` mends titles and leaves songs out, `world_names.tsv` holds new names of artists, `world_numbers.tsv` and `world_years.tsv` Apple's numbers and the years chosen by hand, `world_asked.tsv` the songs that somebody asked for. Apple's number, year and album only go on the page, never into the learning.

**Wrong songs.** Matching by title and singer alone once took a lofi version called "Maahi" for "Mahiya". `Matcher.find` in `engine/nextsong/apple.py` is stricter now, and what was wrong stands in `engine/nextsong/corrections.tsv`, one line per song with the reason. `-` as the film means none, and `-` as the year means unknown: the song page then shows no year, and the decades leave the song out. The tenth field takes singers away who only sing another recording (`without`); there is no field to add one. Before you change anything, compare old and new: a film of the same name can be split when one of its songs gets another year. Found and not corrected yet: `docs/NOTES.md`, "data doctor", and `docs/OWNER.md`, section 10, question 16.
- To mend another song: find the right number at Apple by hand (same recording: title, singers, film, length), add a line, run `python -m nextsong correct` in `engine/`, then `npm run data` in `app/`, and name the new version in `tools/engines.ts`. No song changes its row, and its list of next songs stays, because it comes from people who played the real song. A line that is online stays in the file forever, for old links.
- `python -m nextsong check-apple --changed` asks Apple about the corrected songs only, `check-apple` about all, in about 6 minutes. It prints what does not fit. Most of it is harmless, such as Apple's year of a sampler, so judge by hand. It misses a wrong recording with the same title and singer: about 9 of the 109 that we checked it with. Answers that you keep stay outside the repo, and nothing may be trained with them.

---

## 7. The page

### 7.1 Loading
1. Every page is complete before any script runs: the start page, and for each song its page with the song and card 1. What a page was drawn from stands in it as JSON (`id="ready"`), and the script goes on from there. Until the songs are loaded, links work as plain links, and whoever types reads "Loading songs…". Clip, "Full song", Like and Skip on card 1 already work; a vote is sent at once and counts for the visit when the songs are there.
2. Load `version.json`, then `songs.json`, then open the library as in section 6. Then run the search for whatever was typed meanwhile.
3. Ask `/api/new` in the background. If it answers, call `addChart`. If not, carry on without a word. A search that is open then gets the new songs below those already listed. When a song is on screen and its five cards are there, ask Apple for the chart of its language too (8.3), once for each language. The cards on the page stay; the next five can have a song from it. The list of videos comes in the same way, only on a site with full songs (7.9).
4. If the songs cannot be loaded: "Could not load the songs. Check your connection." and a "Try again" button.
5. The visitor's own pages (`/?my=…`) and shared lists have a script of their own. If it does not come: "Could not load this page. Check your connection." and "Try again".
6. The dock, "Up next", the panels and "Singers next door" come in one later file (`late.tsx`), asked for as soon as the page is awake. Whoever needs it earlier reads "One moment…", or "Could not load this. Check your connection." with "Try again". A smaller one (`extra.ts`) comes with a song on screen, an open search box or a radio. If it is missing, a tap on a reason says so and the next tap asks again; the search finds names all the same.
7. While a `next` file loads: empty cards for those that will come, and "Loading the next songs…". If it cannot be loaded, in place of the cards: "Could not load the next songs." and "Try again".

### 7.2 Search and start view
- Show the five results of `find` on every letter typed: title, film or album, main singer, year. Tapping one picks it, and so does Enter for the first one. Below them up to three films and three singers, by the beginning of any word, also in a similar spelling (`find-names.ts`), and "All N songs found", which leads to a list. The + beside a song, there too, puts it into a list, and the results stay. The names are read in small pieces once the songs are there. Whoever types before that gets the songs at once, and films and singers come below them a moment later.
- **Whoever asks for a kind of song** ("sad songs", "90s gaane") reads that the box finds songs, films and singers but no moods, with a button to the song finder that has the language, years and singer from these words (`kind.ts`). It stands above the results only when the words are surely no name. It guesses no mood.
- The empty box shows the last three finds of this visit, after a yes up to three songs from the history, and the song finder.
- After a pick the box is empty again, and the keyboard's place moves to the title of the song on screen.
- Nothing found, no kind of song meant, and at least two letters left after `fold`: "We don't have this song yet. Try the film or singer." (`fold` turns "aa" into "a", so somebody who types "aashiqui" does not see this too early.)
- `fold` knows Latin and Hindi letters only. If letters were typed and it returns nothing, as for Tamil or Telugu letters, show the same two sentences and add: "Search works with English and Hindi letters."
- It must work with the keyboard alone and with a screen reader.
- **The start page says first what the site is for** (`PITCH` in `settings.ts`): keep your music app, come here when you do not know what to play next. The part "Why use this beside your music app?" shows a real song, the first of its next songs and its reason, four points, and the measured result. Its numbers (`CHANCES` in `start.tsx`) are those of `docs/results.json`, and a unit test compares them. It names no other service, because Apple's covers stand on this page.
- **Whoever comes back** sees first "Where you stopped", and the explanation is one line. `public/theme.js` says before the first drawing who that is (`html.returning`, `html.stopped`), from the record that is only there after a yes. So nothing moves when it comes.
- Six tiles, one tap away: the visitor's last songs, and in the places that are left the example songs from `EXAMPLES`.
- "More ways to find a song", below the explanation: the four pages of `WAYS` (`thing.tsx`) and "Copy my songs" (7.14).
- Rows chosen by `front.ts` from `songs.json` alone, so that the build and the browser choose the same: songs to start with, Apple's India chart (or Hindi songs of the 2020s where nobody knows it), singers, international songs, films. The first two have Apple's covers, all from one call, which counts as one in 7.5.
- A link for every language with at least 20 songs, most songs first: its own name in its own letters, and the English name from `languages`.
- "Or start with singers you like" (7.13), "Best of each decade" for four languages, and a link to the chart. Bhojpuri and Gujarati have no button until somebody has judged their picks (`NOT_JUDGED`).
- **Lists** (`list.tsx`): the best-known songs in a language, of a decade, by a singer or from a film, songs lately on Apple's India chart, and all songs that a search finds. 24 at a time, with "More songs". The head has a drawn tile, the name, the facts and the ways to other decades; when it has gone up, the name stays in sight at the top. From 72rem film, singer and year stand in columns. With full songs "Play all", "Shuffle" and, for singers and films, a radio. On the song on screen, the film and each singer lead to their list, if it has another song.
- A decade needs 20 songs. Songs whose year cannot be right stay out of it: those from 12 or more years before the other songs of their singers. A list of a singer or film says from which years and in which languages its songs mostly are, from five songs on.
- **"Singers next door", "Films next door"** end such a list: a row of up to eight tiles, whose songs often come next after songs of this one, each with a reason that is true of the two (`related.ts`).
- **Results** have our drawn tiles: square for songs and films, round for singers. The first one is larger and stands on the wall of its song: Enter goes there. What was typed stands out in titles too. Where the list is 36rem wide, films and singers stand beside the songs. Nothing found: "Singers you like" and the three largest languages stand below the sentences, and Enter does nothing.
- **The list uses all room down to the phone's keyboard** (`visualViewport`; `search-box.tsx` sets the height on the list itself: as a custom property on the box every line was styled twice). Where the box stands low, on the start page of a phone, the page scrolls it to the top when the list opens.

### 7.3 What happens when
The page keeps four things in memory: the song on screen, `visit`, `skipped` and `shown` (every song that was on a card). A reload forgets them, but the five cards come back (below). Only after a yes (7.12) the last five songs of the visit and the queue stay for later. Then a page that is opened anew deals its cards from that visit, and card 1 stays as the build drew it.

| The visitor | On screen | Cards | Sent to the server |
|---|---|---|---|
| picks a search result, an example or a song from a list; opens a shared link | that song | five new | nothing |
| uses the browser's Back or Forward, or loads the page again | that song, at the same height | the same five, with likes and skips | nothing |
| taps a reason | no change | the reason is explained in place | nothing |
| taps the front of a card, or its arrow | that song | five new | nothing |
| taps Like on a card | no change | that card is marked "Liked" and says "More like this next." Nothing else moves | `like` |
| taps Skip on a card | no change | that card is marked "Skipped" and says "Less of *main singer* and *film* next." Its text and background fade. Nothing else moves | `skip` |
| taps Like on the song on screen or in a list | "Liked". A second tap takes it back | no change | nothing |
| taps "Five more" | no change | five new | nothing |
| starts a clip on a card | no change | no change | `clip` |
| taps the badge or an app link of a card | no change | no change | `open` |
| taps "Full song" | no change. The song plays in the dock (7.9), or the other apps open (7.6) | no change | nothing |

- **Any song that comes on screen or is liked** goes to the end of `visit`. If it is already there, it moves to the end. If it was skipped, it leaves `skipped`.
- **"Five new"** means: call `five`, shuffle cards 2 to 5, show them, and add all of them to `shown`.
- After Like or Skip, both buttons of that card are off. There is no undo on the card. A Like there also puts the song among the liked songs (7.12), where it can be taken out. Use `aria-disabled`, not `disabled`, so that the keyboard does not lose its place.
- A skipped card's Apple badge does not fade (rule 1 in section 2).
- **Picking the song that is already on screen** gives five new cards, but no new step in the browser's history.
- **Back** shows every page as it was left: a list with as many songs, a song with the same five cards. `visit`, `skipped` and `shown` stay. The cards of each step are in memory (`dealt` in `page.ts`), and as numbers and reasons in `history.state.cards` for a reload (`step.ts`). Likes and skips stand there only after a yes, so without one a reload shows the same five unmarked. "Delete everything" takes these cards away. The browser forgets them with the tab.
- **After a skip and "Five more"** one line above the cards says what the skip did, with the songs that really made way (`told.ts`).
- If `five` returns fewer than five cards, show those. If it returns none: "That is all we know after these songs. Search for another one."
- Nothing on the page moves by itself. Only a tap on "Five more", which stands below the cards, takes the page up to the first new card.
- **Taps on the song on screen itself** (Like, clip, badge, other apps, share) are never sent to the server.
- **Addresses:** a song is at `/song/<its title>-<Apple song number>`, for example `/song/tum-hi-ho-1073359419`. Only the number counts: an old title in the address leads to the right page (`lost.ts` on the "not found" page). Links of the first kind, `/?song=<number>`, keep working and turn into the new address. Chart songs have no page of their own and keep that kind. Lists are at `/?language=Tamil`, `/?best=hi-1990`, `/?chart=india`, `/?find=<text>`, `/?singer=<name>` and `/?film=<name>&of=<number of one of its songs>`, because 275 film names belong to more than one film. Own pages are at `/?my=` with `songs`, `likes`, `history` (also under its old name `lately`), `numbers`, `taste`, `bring`, `mixes`, `mix-<n>` or `list-<n>`, a shared list at `/list#…`. `address.ts` has them all. Picking a song or a list adds a step to the browser's history.
- **A song from the chart of a language** has the link `/?song=<number>&chart=kn`. Then ask Apple for the chart and, at the same time, for that song by its number (`Apple.song`), because it may have left the chart. While the dock is open neither is asked: the page says "We can only look for this song when the player is closed." and looks when it closes. Kept songs remember this language, so that they stay a link before the chart is loaded. Never load a chart because of what the visitor keeps: rule 6. A shared list is different: its link names the languages, and only if a song in it is missing here does the page ask Apple for those charts, by language and never by song (`shared-list.tsx`).
- **Whatever stands behind the `?`** has the file of the start page. `site/public/asked.js`, which only that file loads, keeps all but the name of the site out of sight until our script has drawn the right page. If the script cannot come, the start page shows. A new word in `asked()` belongs there too; a unit test compares some, not new ones.
- **A number that `songs.json` does not have** may be a chart song: wait for `/api/new`, three seconds at most. If it is still unknown, show the start view with "We don't have this song any more." The address stays, so that a reload can still find a chart song later.
- **"Share"** uses the phone's own share window (`navigator.share`). Without one, it copies the link and says "Link copied".
- **The page title** is "<song title> | Song Next Door". Lists put their own title there. A shared link of a song shows "<song title> by <main singer>" and "Songs next door:" with the three best picks; other pages show the site's name and line. The picture is always the same one, made for the site, never a song cover. That picture needs the site's full address, `ADDRESS` in `settings.ts`. The owner knows it only after the first deploy. While it is empty, leave the picture out.
- **More addresses:** `/?my=blend#<Apple numbers with ->` (2 to 5 songs), `/?my=way#<first>-<last>` (0: not chosen), `/?my=finder&in=hi&from=1990&to=1999&by=Kumar+Sanu&known=well&versions=no` (every part may be missing; `known` is `well` or `less`), `/?my=today`, `/?my=along` ("Copy my songs to another device") and `/?my=along#1…`, what another device has sent. What makes no sense in an address counts as not chosen. What stands behind the # does not reach our server; with `%23` in its place it does, as with a shared list. A choice replaces the address, so Back leaves such a page in one step. Back, Forward and a reload never bring the songs of a link a second time.

### 7.4 Reasons

`five` returns a reason, a row called `because` (a song of the visit, or -1) and `src`. X is the title of `because`. These are the words everywhere, in the app too (`reasonText` in `words.ts`):

| Reason | Text |
|---|---|
| 0 | Often played with X |
| 1 | Same film: *film* — or Same album: *album*, when the film mark is not 1 |
| 2 | Also by *singer* — the first singer in X's list who is also in the list of this song |
| 3 | Fans of *main singer of X* also play *main singer of this song* |
| 4 | Popular in *language of the song on this card* — or "Popular international song", or only "Popular" when it has none |
| 5 | What both songs share: "Also in Hindi, also from the 1990s". Nothing shared: "Only our guess" |

When `src` is `new`, the text is instead "Lately on Apple's India chart", or for a song from the chart of a language "Lately on Apple's chart of Kannada songs" (Hindi: "Bollywood songs", because that is what Apple's chart holds). If the reason is 2, add ", also by *singer*". In a mix a liked song says "You liked this". In a shared list that was mixed with own likes, songs say "In both" or "From your likes". In "Ten for today" a song by a chosen singer that no like has brought says "You chose *singer*".

**On the cards** (`cardReason` in `why.ts`) the reason also names X when X is not the song on screen:
- X is liked: "You liked X." and then the reason, for 0 "Often played with it".
- X is an earlier song: "Same film as X", "Also by *singer*, like X", "In Hindi, like X". 0 and 3 stay as above.
- 4 and chart songs always stay as above.

The singer whom a reason names stands beside the main singer, in lists too (`heardIn`), so everybody can see that it is true. **A tap on the reason** of a card explains it (`explained` in `explain.ts`): three listeners for 0, five for 3, the chart, or that it is a guess. In lists a tap opens the song.

### 7.5 Apple: covers, clips and badge
- One call per set of cards, straight from the browser. (Whoever lands on the page of a song makes two: one for the song and card 1 at once, one for the other four.) The address: `https://itunes.apple.com/lookup?id=<numbers, separated by commas>&country=IN`. Ask only for songs you have not asked about yet: the song on screen and the five cards, six at most.
- Apple allows about 20 calls a minute. Make at most 15 in any 60 seconds. Only requests to `/lookup` count; covers and clips come from other machines of Apple's. If the 15 are used up, wait; if the visitor moves on meanwhile, drop the call. After an error or a 403, make no call for 60 seconds, also not for cards that come meanwhile. Do not ask again by yourself: the first set of cards after that does. A reload or a second tab counts from zero, because counting across them would mean storing something.
- Send the call with `cache: "no-store"`.
- **The charts by language** (8.3) come from the same host and have a count of their own beside the 15: three in any minute, so together at most 18. None while Apple refuses covers, and after a chart that did not come none for five minutes. A chart never makes a cover wait. One song asked for by its number (7.3) is one of the 15 and brings its cover with it.
- Use from each result: `trackId`, `trackViewUrl` (the badge's link), `artworkUrl100` (the cover; the page asks for the same picture at 264 pixels by changing the end of the address, which Apple does not document, and falls back to the address that Apple gave), `previewUrl` (the clip). Keep them in memory only.
- Accept only `https` addresses on `music.apple.com` or `itunes.apple.com` for the badge, `*.mzstatic.com` for covers and `*.itunes.apple.com` for clips. Treat anything else as missing. Without a good badge link, cover and clip are dropped too: they may not stand without the badge.
- Keep the room for cover, clip button and badge free from the start, so that nothing jumps when Apple answers.
- **A song Apple does not return,** or any call that fails: the card stays, without cover, clip and badge. No error message.
- **Clip:** one `<audio>` for the whole page, `preload="none"`. The button says "Hear a clip", then "Stop". Starting one stops the other. It also stops when its card leaves the page, when the panel with the other apps opens, when a full song begins, and when the page is hidden. A clip that does not play goes back to "Hear a clip" without a message.
- **Badge:** the file `/apple-music-badge.svg`, at least 30 pixels high, with some empty space around it, alternative text "Listen on Apple Music". It opens in a new tab.
- With `CLIPS` off, the page makes no call to Apple and shows none of this. The panel with the other apps (7.6) then also lists Apple Music, as a plain text link to `https://music.apple.com/in/search?term=<title and main singer>`.
- **While the dock is open** (7.9) the page asks Apple nothing and shows none of this either.

### 7.6 Other apps
**On a site without full songs** "Open in app", on the song on screen and on every card, opens a panel at the bottom of the screen with the title, the main singer and five links that open in a new tab. **On a site with full songs** (7.9) the button says "Full song" and plays here, and "Open in app" only for songs without a video, as soon as the list of videos is there. It is as wide with both, so nothing moves. The button ⋯ ("More") beside it, and "More" in the dock, open the panel for every song, on both kinds of site. There the panel also has "Add to a list" and, with full songs, a radio from this song.

The text to search for is the title, a space and the main singer, encoded with `encodeURIComponent`.

| App | Address |
|---|---|
| YouTube | `https://www.youtube.com/results?search_query=<text>` |
| Spotify | `https://open.spotify.com/search/<text>` |
| YouTube Music | `https://music.youtube.com/search?q=<text>` |
| Amazon Music | `https://music.amazon.in/search/<text>` |
| JioSaavn | `https://www.jiosaavn.com/search/song/<text>` |

Gaana is missing because it refused our test machine, so nobody could see if its link finds the song.

**One usual app** (`usual.tsx`, and `chosen.tsx` for "Your songs"). Below the links the panel asks "Which app do you use?". Whoever chooses one gets a real link in the place of every such button: one tap opens that app's search in a new tab, without the panel. `usualLink` in `apps.ts` makes the address. ⋯ still opens the panel with all apps, and there the choice can be changed or taken back. "Your songs" shows it once there is one, with a button to take it back.
- On a site with full songs the choice wins over YouTube's player, also for songs with a video. The panel says so.
- The link says only "Open in app", and to a screen reader also "(opens in a new tab)". Apple's cover stands beside it, so no name, sign or colour of the chosen app may come there (rule 2).
- A tap on it stops a clip and counts as opening the song in another app (8.1), as before.
- Apple Music can be chosen only where the panel names it. A kept name that the panel does not have counts as no choice.
- It is kept in `mine.ts` as `usual`, only after a yes, and nobody is asked because of it. It comes along in the copy for a new phone and goes with "Delete everything". A copy that is brought back never replaces a choice that is there.

Large rows with plain names, one below the other, and our own tile beside the title. No logos. The panel never shows a cover or a clip, and while clips are on it does not mention Apple. It locks the page, and the area behind it is filled completely, so that no other service stands next to Apple's covers. While the dock is open nothing from Apple is on the page. Then the panel stands above the dock, in low and wide windows left of it, and never over the player. The rest of the page stays in use. Escape, a tap beside the panel, or the phone's own Back closes it.

### 7.7 How it looks
- **Dark is the standard, for everybody.** "Light" is a switch in the menu, kept only after a yes. While the dock is open on small windows it stands in the foot instead. `public/theme.js` runs before the first drawing, so nobody sees the wrong colours for a moment. All colours, sizes and corners are named at the top of `style.css`.
- **A film has a colour.** Six of them. Songs from one film or album share one, and two different ones on a page never do, so a repeated cover makes sense at first sight. A song keeps its colour when the visitor opens it. Where no cover stands, `art.tsx` draws a tile of our own: the pattern of the song's decade and its first letter.
- Yellow is only for the site's own voice: main buttons, the current place, "Five more".
- **Apple's covers** stay whole and square, with nothing on them, no blur, and no colour taken from them. Each has its badge, its link and "provided courtesy of iTunes" on the same card. If Apple does not answer, our tiles stay and the page looks finished.
- **One main button in each card,** the clip. "Like" and "Skip" are quieter, what leads elsewhere is quietest.
- Titles in Anek Latin: short ones in wide letters, long ones in narrow letters, each as large as its wall allows. The phone's own font for everything else.
- The menu (`nav.tsx`) is at the bottom on phones and tablets, on the left from 72rem. It never lies over YouTube's player.
- Nothing scrolls sideways from 320 pixels up. Every button is at least 44 pixels high; a name within a line of text is as high as its line. Nothing may lie over a button.
- **On a phone of 360 × 650 pixels the next song's clip button is in sight without scrolling, and the page is under 1,900 pixels long, without the menu at its end.** Of 190 songs measured with one random card each, 189 meet the first and all meet the second. The random card can make a page 39 pixels longer, so the test always draws a tall one. With full songs both still hold: browser tests 21 and 21b run on both kinds of site.
- Cards 2 to 5 look alike in every way, because the report compares how people like them (section 8.4).
- Nothing moves by itself. Three things move, and none of them for people who ask for less movement: the ring while a clip loads, the row of a shelf after a tap on its arrow, and a tapped tile that grows into the song (`grow.ts`). A tap in the middle of that is not lost. It never runs while the player is open, because the picture of the old page would lie over it.
- The security header blocks `style="…"` in HTML and any outside script or font. Use the style sheet.
- Songs marked `explicit` show a small "Explicit" label.
- Do not show a language called "Other".
- Letters twice as large as usual hide nothing and cut nothing off (browser tests 57 to 57e). A long name is divided only with a hyphen (`dividable` in `art.tsx`).
- **No `:has()` on `:root`, and none on something that every line of a list has.** The browser then works out the styles of the whole page for every letter typed. The same holds for `<body>`, `#app` and `<main>`. They are classes: `docked`, `asked-to-keep` and those that begin with `has-` on `<html>` (`on-root.ts`), `.facts.told`. A unit test (`look.spec.ts`) finds new ones.
- **Sizes that must hold** (browser tests 53e and 53f), packed: first view 135,000 bytes, its scripts 52,000, styles 17,000, each own page with all scripts and styles that it loads 30,000, the dock and the panels 12,000 (this one is ours, not the owner's). The owner allowed these for the new look. They are not to be raised again without asking. What comes with a song on screen or an open search box has 4,000, ours too. The scripts stand at 47.7 KB with full songs, and shall stay near that: whoever adds to them first moves something into a later file. The dock and the panels stand at 11.6 of 12 KB.
- **Keys on a computer** (`keys.tsx`): / search, L like, F five more, K or Space pause, N next, P back, Q "Up next", ? the list of keys, which leaves the page in sight. Not while somebody types, and they can be switched off.
- It works in Chrome 111 and Safari 16.4 (both from 2023) and newer. That is what Vite builds for by default. Do not use newer functions.

### 7.8 About, Privacy and Terms
Plain pages, `/about`, `/privacy`, `/app-privacy` and `/terms`, with the same header and footer, which the build puts in. (Cloudflare serves `about.html` and the others without the ending. A new page must be named in two places: the inputs in `vite.config.ts`, and the list in `tools/song-pages.ts`.) `/app-privacy` is the phone app's own text, made from `tools/app-privacy-copy.ts`. The stores ask for its address. What stands between `<!--clips-->` and `<!--/clips-->`, or `<!--full-->` and `<!--/full-->`, is only there when clips or full songs are switched on.

**The foot of every page** links to About, Privacy and Terms and says "Free. No login, no adverts." With full songs it says "Free. No login, no adverts of our own.", because YouTube's player may show some.

**About** says: what the site does; how it picks (section 6, in simple words); the main result (the line "In one sentence" in `docs/RESULTS.md`); that the members of ListenBrainz are mostly keen music fans, so Hindi, Punjabi and Tamil are strong and other languages weaker; that part of their listening was probably chosen by the music apps' own autoplay. Credits: ListenBrainz and MusicBrainz (MetaBrainz Foundation) and Wikidata for data, Apple for clips and covers "provided courtesy of iTunes", Anek Latin (SIL Open Font License). And: "Song Next Door is not connected with Apple, YouTube, Spotify, Amazon or JioSaavn." On a site with full songs also: they play in YouTube's own player, from official channels; that is why it always stays in sight, may show adverts and does not play on with the screen off; we earn nothing from it.

**Privacy** says, in this order:
- We have no accounts and set no cookies.
- When you like, skip, play a clip or open a song from a card, we store: that tap, the two song numbers, the card's place, why the song was there, the version of the song list, the time, and a random number made for this page view. We cannot tell who you are. We delete it after 180 days, and what you told us about a video after 30.
- With full songs only: this site uses YouTube API Services. What YouTube sees and may store, that it may show adverts, what it tells the page, and a link to Google's Privacy Policy. (YouTube asks for all of this.)
- What stays on the visitor's own device, only after a yes, and how to delete it: likes, lists, history, the ten of the day, the usual music app and the rest of section 5. That a tab remembers the songs it last showed. What the link of a shared list, of "Copy my songs" and of the two mixes holds. On every site.
- Your browser asks Apple for covers and clips and, with our server, for the chart of the language of the song on screen or of a link. So Apple sees your internet address, and which songs and languages these are.
- Cloudflare runs the site. It uses your internet address to deliver the page and to stop abuse. We do not store it.
- When you open a song in another app, that app's own rules apply.
- How to reach us: `CONTACT`.

**Terms** says that picks may be wrong, that the site can end at any time, that clips and covers come from Apple, and that nobody may do anything against the law with the site. With full songs also: by using the site you agree to be bound by the YouTube Terms of Service, with a link (YouTube asks for that too), a video can disappear at any time, and please no downloads, no hidden player, no removed adverts.
- About has a drawing in "How it picks" (`How` in `draw.tsx`), and "not found" offers the first example song.

### 7.9 The dock: full songs
- **The switch `FULL`** (`settings.ts`). `vite.config.ts` decides it when the site is built: on if there is a fresh list of videos (section 5), otherwise off. `VITE_FULL=on` or `VITE_FULL=off` overrules that. Off, the page has nothing from YouTube but the search link of 7.6: no dock, no call to YouTube, no word about its player on the plain pages. The pages that the build draws get both switches through `define` in `tools/song-pages.ts`, because the part of Vite that draws them reads no `.env` file. If they differed, the page would jump when its script begins (browser tests 3d and 15).
- **"Full song"** stands on the song on screen and on every card. Until the list of videos is there every button says so; then those of songs without a video say "Open in app" (7.6). If the visitor has chosen a usual app, it opens that one (7.6). Otherwise, if the song has a video, it plays in the dock. If not, the other apps open (7.6). The list of videos comes after the page, so a tap before that opens the other apps too. ⋯ ("More") beside it opens them for every song.
- **The dock** is a region at the bottom of the window, outside `<main>`, in the colour of its song. YouTube's player is on top, with square corners. Below it the song (a tap puts it on screen) with "Smaller" and "Close", and below that one row of signs with their words, always in this order: Back, Next, "Up next", "More", YouTube, which links to the video. Phones: the player is as wide as the window, 480 pixels at most. "Smaller" makes it 240 by 200 pixels (200 by 200 on the smallest), and the song, "Larger", Close, Next and YouTube's icon stand beside it. From 44rem on: a box at the bottom right, with a player of 480 by 270. In windows up to 500 pixels high always the small form.
- **The notice** comes in the dock before the first song. It says what YouTube sees and links to what the visitor accepts. Its answers are "Play, and keep going" (our picks follow), "Play only this song" (or "these songs", or for a radio only "Play the radio") and "Not now". They take no tap in the first 0.4 seconds, so that nobody agrees with a double tap. The first two are kept in `mine.ts`, so whoever has agreed is not asked again. If its text gets a new meaning, count `NOTICE` up: then everybody is asked again.
- **While the dock is open** (from the notice on) letters stand in the place of covers, there is no clip and no badge, and Apple is asked nothing. After the notice "Play next" and "Add to queue" stand in the room of clip and badge, for every song that has a video. The song that plays says "Playing now" there. So nothing moves when the dock opens or closes. (With `CLIPS` off there is no such room, so there it comes and goes with the dock.) Closing the dock closes the panel too and brings Apple's parts back.
- **A song that plays pauses our player in other tabs** (`BroadcastChannel`), because rule 12 allows one player at a time.
- **YouTube does not hear which page is open.** Its script reads the page's address when the player is made. So `video.ts` sets the address to `/` for that moment. No player is made while the page is hidden.
- **`--dock`** is the height that the dock takes. Search results, the panel and the end of the page stay clear of it.
- **One player for all songs.** It lives in an element that Preact leaves alone. Never move or draw it anew: the song would begin again.
- **When no song plays** the dock says why: "Tap the play button in the video." when the phone wants a tap on the player itself (iPhone), "The song has not started yet." after 15 seconds of silence, "YouTube cannot be reached.", or "YouTube cannot play this video here." for every error number. YouTube also reports "the owner does not allow it" for videos that do not exist, so the numbers do not say why.
- **The song goes on** while the visitor goes to another song, a list or the start view. About, Privacy and Terms open in a new tab while the dock is open, because the song would end.
- `sheet.tsx` is the frame of both panels, "More" and "Up next". Beside the player it stands above the dock and leaves the page in use. Without the player it locks the page and fills it.

### 7.10 The queue
- **`queue.ts`** has plain functions, each of which returns a new queue. **`listening.ts`** connects them with the player and with our picks.
- **"Play all" and "Shuffle"** (`play-all.tsx`) put up to 200 songs of a list into the queue, those that have a video. Songs that the visitor had added follow after them, and the rest of an older list goes. "Up next" says from which list a song comes.
- The songs heard since the dock opened stay in the queue, for Back and "Repeat: all songs". Closing the dock empties it.
- **The visitor's own songs come first, our picks after them.** "Full song" plays at once: own songs to come stay, our picks go, and new ones follow the new song. "Play next" puts a song before the visitor's own songs to come, "Add to queue" behind them. Both stand on every other song of the page that has a video. A pick of ours that the visitor moves up, or asks for with one of these buttons, is from then on their own.
- **Our picks** are fetched when the last song of the queue begins, five at a time: `picks(shop, visit, skipped, songs of the queue, 60)`, and of these the first five that have a video. Asking only for five runs dry within an hour. They come only with "Keep playing similar songs" on (the first notice asks for that) and with Repeat off.
- With "Keep playing" off, the visitor's own songs play on. Then: "That was the last song.", with a button to keep playing. Next always brings a song.
- **What counts:** a song heard to its end is chosen (`choose`), Next within 30 seconds is a skip (`skip`), unless the visitor had chosen or liked that song in this visit. Nothing of this goes to our server.
- Back begins the song again after 5 seconds, before that it goes to the song before.
- **A video that fails** is told for 4 seconds, then the next song comes. After three in a row we stop. A song that is to be repeated alone is not passed over.
- **While the page is hidden no new song begins.** It begins when the visitor is back. YouTube forbids players that go on in the background.
- **"Up next"** stands above the dock, joined to it, and changes with every song. From 80rem width (and 45rem height) it is a column as high as the window, and from 112rem the page makes room for it: only there a tap on the page leaves it open. On top the song that plays (not on low windows and small phones, where the dock says it right below), then "Repeat" (off, all songs, this song), "Shuffle", "Clear" with its "Undo", the switch "Keep playing similar songs" and the sleep timer. Below them the songs to come, 30 at a time, our picks with their reasons. A tap on a song plays it. Each has "Up", "Down" and "Remove". The page itself never moves when a song changes.
- **A radio** (`radio.ts`) starts from a song, a singer or a film and plays on whatever the switch says. Its picks stay near the start: the same language, at most 15 years apart, at most two of five by one singer or from one film. Every third looks at a song that the visitor liked. It ends when something else is played or the dock closes.
- **The sleep timer** (`timer.ts`): 15, 30, 45 or 60 minutes, or the end of the song. It goes by the clock, is never stored, and ends with the dock.

### 7.11 The list of videos
`npm run videos` asks YouTube and writes `/data/videos.json` (section 5). It needs a Google key in `YOUTUBE_KEY` (rule 9). `docs/OWNER.md`, section 9, has every click.

- **1. The uploads of the channels** in `tools/channels.tsv`, 50 for one unit. Only channels that own their songs belong there: others copy a label's titles word for word.
- **2. The details** of the best video of each song. YouTube must say of it: may be embedded, public, not made for children, no age limit, plays in India, not live, 1.5 to 12 minutes long. If not, the next one is asked about. Its title and text are matched again.
- **3. At most 100 searches a day** for the best-known songs that have none. This is the only way to YouTube's "Topic" channels: they have no readable list of uploads.
- **Limits:** 10,000 units a day, of which 1,500 are kept back so that each run can end with a list. When they are spent, run it again the next day; YouTube's day begins at midnight in California. A run that finds nothing never replaces an older list.
- **What is kept:** `raw/youtube/state.json`, not in git. Everything from YouTube is deleted there after 30 days, and so are `check.tsv` and an old list on the owner's computer: `tools/old.ts` does it at every start of `npm run videos`, `npm run report` and `npm run launch-check`. Channels are read again after 20 days, a search without a find is repeated after 90. A song whose found video was deleted is searched for again at once, and the run says how many. After new songs all channels are read again; after a new number in `RULES` all finds go too.
- **A match** (`match.ts`) needs the title at the start of the unexplained part of the video's title, **and** the film or a singer. A title that is spelled differently or goes on needs both. "Remix", "cover", "live", "Jhankar", "sitar" and their like stand in both titles or in neither, and so does whatever stands before "Version", unless it is a word such as "film" or "full", a language or our singer. Another film, another known singer or another language that is named: no. If two songs fit, neither gets the video.
- **Order:** sure matches first, then lyric videos, "Topic" uploads and film videos, because still pictures need less data.
- **The check by hand:** each run writes `raw/youtube/check.tsv` with 200 matches drawn at random. At least 196 must be right. Wrong ones go into `tools/wrong-videos.tsv`.
- **"Wrong video?"** stands in "More" of the song that plays, and only there. A tap sends song and video to our server (8.5) and turns into a thank you.
- **A list that may not be used** (switched off, too old, for other songs) is deleted from what the build writes (`tools/video-list.ts`). A list that is online is given to nobody after 30 days, by the page or by our server. The file itself lies at Cloudflare until the next deploy (`docs/OWNER.md`, section 9).

### 7.12 Your songs
- **The question** (`keep.tsx`): "Keep this on your phone?" with "Yes, keep it" and "No, only for now". It comes once, with the first like, list or restored copy, stands above the dock and never over the player, and waits while a panel is open. On phones it gets small with the next tap elsewhere or after 120 pixels of scrolling. Both answers look the same. After a no everything works until the page is closed. If the browser does not let us keep anything, the page says so once. After a yes we ask Chrome, its relatives and Safari not to clear it by themselves (`navigator.storage.persist`).
- **`/?my=songs`** leads to liked songs, the history, own lists, mixes, numbers, and the import. Below: the usual music app, if one is chosen (7.6), "Copy my songs to another device" (7.14), "Save a copy", "Bring back a copy", and "Delete everything on this device". That also closes the dock and forgets the visit and the answers of "Start with singers you like". What YouTube stored can only be deleted in the browser's settings, and the page says so.
- **One history** (`past.ts`): every song that was open or played, newest first, each once. A song taken out there leaves it everywhere, on the start page, in the search box and in "Where you stopped", and "Put back" brings it back everywhere. It never brings the question; a yes keeps what was open before it on this visit.
- **An own list:** rename, delete, sort (Up, Down, Remove), play, share, copy as text or as a table for other apps. Below it "Songs that fit this list": five with a reason and "Add", and "Five others" (`suggest.ts`).
- **"Where you stopped"** on the start view, with "Go on with" the last song, a button that plays it and the visitor's own songs after it, and "Not now". A visit goes on by itself for 12 hours, and is offered for 14 days.
- **A shared list** says to newcomers what this site is and how to hear the songs. It shows the sender's name for it as text, never as page code (rule 7), and how many of its songs we do not have. "Keep this list" copies it, "Mix it with my likes" puts own likes between them. The build draws one empty page for all of them, with `noindex` and without the list's name.

### 7.13 Mixes, numbers, import
All of it is worked out on the device, and nothing is sent.
- **Mixes for you** (`mixes.ts`), from five likes on: up to five, each for a group of at least three likes with a language and a singer or the years in common, and "Something new" by singers not liked yet. 30 songs, at most six of them own ones. They stay the same all day, which begins at 4 in the morning. A mix can be kept as a list.
- **Your songs in numbers** (`numbers.ts`), from ten songs on. It only counts. What we do not know is not counted, and the page says how much that is. Ties stand together. "Share as a picture" paints it on the device.
- **Bring your songs** (`bring.ts`): text or a file with a song on each line, up to 1,000 songs. A line with several songs is split only if our songs explain the pieces, and never at "|", which names of videos use. A title alone is sure only if just one song of ours has it. Three groups: found, "Which one do you mean?", not in our library. What we measured is in `docs/NOTES.md`.
- **From a screenshot** (`photo.ts`, `reader/`): up to five pictures, chosen or pasted, are read by Tesseract in a worker on the device, 2.7 MB packed, and 0.9 MB more only if lines look like Hindi. The words become titles with singers by where they stand (a singer below its title, or cells side by side), and `bring.ts` finds the songs. The worker has a policy of its own that lets it load and send nothing; the page itself may not start the engine. The gate and what came out are in `docs/NOTES.md`.
- **Start with singers you like** (`taste.ts`): languages, up to five singers, and a mix of 30 songs. The answers are only in memory, unless "Ten for today" uses them (7.14), and "Delete everything" forgets them.

### 7.14 Finder, ten for today, mix, way, and taking songs along

- **Finder:** well known is the first quarter of a language in our own order, less known its second half. The songs of Apple's chart have no place there, so neither finds them. Less known songs begin with the least known. One decade is one choice, and "Up to" makes it longer. If nothing fits, the page names the choice that is in the way and takes it away. Years follow the lists of the decades: a song whose year can't be right is in none. A dubbed title counts as a version only if a better-known song of the same singer or film has the same base title.
- **Ten for today:** made from the mixes of the day, so from five likes on. With fewer likes from the chosen singers (7.13), and without those the page has songs to like right there, with a count. Whoever began with singers gets the next day's ten from the likes, once there are five. Like and Skip stand on each song, and another one takes the place of a skipped one. The record on the device has `ten`: the day, ten songs with their reasons, at most 200 songs that must not come back, and in `from` the chosen singers and languages, if the songs come from them. Only after a yes, checked in `tenOf` of `today.ts`, and not in the copy for another phone. No "Play all": section 2 wants cards there, not a playlist.
- **Mix songs:** the weakest fit over all chosen songs decides, then the sum. Of ten songs in a row nine are given out in turns to the chosen songs, at least two each. At most two songs of one film and one main singer, more only if there are too few. If the chosen songs have several languages, each language has the same share as its chosen songs, and the page says so. At most ten lists are loaded. The weights for film, singer, language and time are chosen by hand, not learned.
- **From song to song:** 3 to 7 steps. First only "often played with", over the lists of both songs and of two neighbours on each side; films and singers only if there is no such way. Everybody sees the same way.
- **Copy my songs to another device** is a copy made by hand, not a sync. The other device shows what is in the link, each song counted once, and adds nothing without a tap. Where nobody has said yes yet, the question of 7.12 is asked in the same step: "Yes, add and keep them" or "Add them only for now". It is the same yes, for everything kept there from then on.
- **Its link:** the way `1`, one large number in digits and capital letters, five signs of check sum. Each song stands in it once; likes, history and lists point into them. With it the day of each like, the languages of charts and the usual music app. No titles and no other settings. A link counts only if we would write it in just this way. At most 4,000 signs, about 670 likes; the QR code goes up to version 16, about 120 likes. Above that the newest likes and list songs come first, then the history, and the page says how many.

---

## 8. The server

One Cloudflare Worker (`worker/src/`). Everything outside `/api/` is a plain file and never reaches your code, but for one: `/data/videos.json` goes through `videos.ts`, which answers 410 `{"error":"old"}` when the list is 30 days old. That is one call of the free 100,000 a day for each visitor and hour. `/mcp`, `/a2a` and `/.well-known/agent-card.json` go through it too, for other programs. They are switched off and then answer like any unknown address (`docs/AI.md`, section 10).

### 8.1 `POST /api/event`

Body, at most 1,024 bytes of JSON:

```json
{"sid": "6f1c2f5e-3f0b-4a55-9d53-0d6b1c1f7a11", "kind": "like", "from": 1635014240, "to": 1073359419, "card": 3, "src": "engine", "version": "bd153cd3b3"}
```

- `sid`: a random UUID, made once per page load and kept in memory only. Made with `crypto.getRandomValues`: browsers have `crypto.randomUUID` only on https addresses.
- `kind`: `like`, `skip`, `clip` or `open`. `src`: `engine`, `new` or `popular`, as returned by `five`.
- `from`: the song on screen. `to`: the song on the card. `card`: its place on the page, 1 to 5, after shuffling.
- A Like on the song on screen, in a list, with the key L or in "Start with singers you like" is never sent.
- The phone app sends the same taps, without an `Origin` header and only after a yes. They count together with those of the site.
- The browser sends it with `fetch(…, {method: "POST", keepalive: true})` and ignores the answer.

Checks, in this order:

| What must be true | Otherwise |
|---|---|
| The `Origin` header is missing, or it is this site's own address (`new URL(request.url).origin`) | 403 `{"error":"origin"}` |
| This internet address is within its limit (`PER_ADDRESS`, key: header `cf-connecting-ip`, of an IPv6 address only the first half, or `none` if it is missing, as in tests), 600 a minute | 429 `{"error":"busy"}` |
| The body states its size and is not too large (`readBody`) | 411 or 413 `{"error":"size"}` |
| The body is a valid JSON object; `sid` is a lower-case UUID; `kind` and `src` are allowed words; `from` and `to` are whole numbers from 1 to 999,999,999,999; `card` is a whole number from 1 to 5; `version` is ten characters of 0-9 and a-f | 400 `{"error":"bad_event"}` |
| This page load is within its limit (`PER_TAB`, key: `sid`), 60 a minute | 429 `{"error":"busy"}` |

Then `INSERT OR IGNORE` and answer 204, also when the same vote was already there. Unknown extra fields are ignored. If the database fails: 503 `{"error":"later"}`, and log the reason without the body. Other methods: 405.

One vote writes three rows. Cloudflare's free plan allows 100,000 a day, so about 33,000 votes. We read that number and have not tried it. Whoever writes a script can forge votes within these limits.

**With `LEARN` on** (it is off: `docs/ML-PLAN.md`, section 9) a vote on a card of the comparison also has `arm` (`draw`, `today` or `new`), `chance` (1 to 1000) and `step`. All three or none, and never on card 1; anything else is `bad_event`. Such a like or skip is kept a second time in `tries`, and in `events` its version ends in `+draw`, `+today` or `+new`, so that the report leaves it out. Off, the server ignores the three. The daily cleaning empties `tries` after 180 days in either case.

### 8.2 `GET /api/new`

Answers `{"songs": [ChartSong, …]}`: every song in `new_songs` last seen in the past 60 days, newest `last_seen` first, then by `place`, 200 at most. Header `cache-control: public, max-age=3600`. The server keeps an answer that has songs in its own memory for an hour, because Cloudflare's cache does nothing on `workers.dev`. So a new chart can show up to two hours late. If the database fails: 503. The browser drops the songs it already has (`addChart` does that).

**`GET /api/new?chart=kn`** always answers `{"songs": []}`, without the database. Only the phone app and pages opened before 29 December 2026 ask it. The table `chart_songs` is empty and no longer used.

### 8.3 The jobs (`scheduled`)

One job runs at minute 23 of every hour (`hourly` in `chart.ts`). It counts the votes (8.6), and at 21 UTC it reads the Top 100, cleans, and notes how the chart went (8.6).

At 21:23 UTC, the Top 100 and the cleaning:

1. Read the chart: `https://rss.marketingtools.apple.com/api/v2/in/music/most-played/100/songs.json`. The numbers are in `feed.results[].id`, as text, best first.
2. Read the details of all of them in one call. If that is refused or broken, the chart's own words are enough: `name`, `artistName`, `releaseDate`, the first of `genres` that is not "Music", and `contentAdvisoryRating`, which Apple spells "Explict". Only the album is missing then, and the log says so. The call: `https://itunes.apple.com/lookup?id=<numbers>&country=IN`. Keep results with `kind` = `song`. Both calls send `User-Agent: song-next-door/1.0`: without one the chart answers 400, and Cloudflare sends none by itself.
3. If the chart fails, takes longer than 15 seconds, or has fewer than 50 usable songs: keep yesterday's list and write one line to the log with the reason.
4. Otherwise save each song: `trackId`, `trackName`, `artistName` → credit, `collectionName` → album (empty if missing), year of `releaseDate`, `primaryGenreName` → genre, `trackExplicitness` = `explicit`, place on the chart, last seen now. A song that is already there gets the new place and `last_seen`; `first_seen` stays, and an album that was missing is added. Cut every text at 300 characters.
5. In every case, also when step 1 or 2 failed: delete songs last seen more than 60 days ago, events older than 180 days, and reports of wrong videos older than 30 days.

Try it locally: start `npx wrangler dev --local --test-scheduled --host song-next-door.workers.dev`, then `curl "http://localhost:8787/cdn-cgi/handler/scheduled?cron=23+*+*+*+*"`. With `&time=<milliseconds since 1970, between 21 and 22 UTC>` behind it, that makes two real calls to Apple. (`/__scheduled` does not work here, because almost everything outside `/api/` is a plain file. Without `--host`, the local tool says it is `example.com`, which Apple's chart refuses.) Tests must use made-up answers instead. `GET /api/health` says if the server reaches its database.

**The charts by language are read by the visitor's browser,** not by our server: `itunes.apple.com` answers 403 to Cloudflare's machines (seen in `/api/status` on 29 December 2026), and we do not look for a way around that. To browsers Apple gives them openly (`access-control-allow-origin: *`), about 14 KB packed.
1. `Apple.chart` (`site/src/apple.ts`) reads `https://itunes.apple.com/in/rss/topsongs/limit=60/genre=<number>/json`, with a song in that language on screen, or when a link or a shared list names the language. The numbers of the genres are in `charts.ts`. A site without clips, and the test copy, ask for none.
2. The feed has title, singers, album, day, number and genre, the same as `/lookup` for all 180 songs of three charts that we compared, so no second call is needed. It does **not** say which songs are explicit. That word comes with the cover, so a chart song has it on the song on screen and on cards, not in search and lists.
3. The songs get the form of `ChartSong` and go through `addChart` as before. They stay in memory until the page is closed: Apple's answers are never saved (rule 1), so each new page load asks once.
4. A song that has left the newest 60 is gone from search and cards. A link to it still opens, by its number (7.3).

These charts rank sales in Apple's store, not plays: use them to find songs, not to judge how popular they are, and never to train anything.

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

`npm run report` also lists the videos that at least two page loads of the past 30 days called wrong, each with a line to copy into `tools/wrong-videos.tsv` (`reported.ts`).

### 8.5 `POST /api/wrong`

```json
{"sid": "6f1c2f5e-3f0b-4a55-9d53-0d6b1c1f7a11", "song": 1073359419, "video": "Umqb9KENgmk"}
```

`song` is an Apple song number, `video` eleven letters, digits, `-` or `_`. The checks, their order and the answers are those of 8.1, because both use `tap.ts`. A wrong body gives 400 `{"error":"bad_wrong"}`. The two limits count together with the taps on cards. One page load has one voice for each song and video. Never use these reports without listening: anybody can send them.

### 8.6 `GET /api/status` and the watchman

Everybody may read it, so it has only counts and times. Browsers and the server keep it for 5 minutes. `/api/health` says only if the server reaches its database.

```json
{"since": 1798172580000, "counted": 1798172580000,
 "charts": {"top": {"good": 0, "tried": 1798172580000, "error": "chart_403"}},
 "limits": {"database": {"today": 3, "yesterday": 2}, "assistant": {"today": 4, "yesterday": 0}},
 "votes": {"from": 1798167600000, "step": 10, "hours": [0, 40]}}
```

- `since`: the first job ever. `counted`: the last count of the votes. `top` is the Top 100, the only chart that our server reads: `null` until its first try, and `good` is 0 if it never came.
- `error`: `chart_…` is Apple's list, `details_…` the details of the songs, then the HTTP status, `timeout`, `failed`, `form` or `short`. `save`: our database. Empty: all went well. Apple's own words are never shown.
- `limits`: percent of the 100,000 rows that the free plan lets the database write in a day: three for each vote or report, and what the jobs wrote. `assistant` is the same for the 9,000 units of "Ask for a song", or `null` while it is off or its tables are missing.
- `votes`: for each hour of the past 14 days, rounded down to tens, so that no single visitor can be seen.
- The numbers come from the small tables `jobs` and `hours` (`0004_watchman.sql`), so a call reads about 350 rows however many votes there are. Without these tables: 503 `{"error":"tables"}`, and everything else works. The automatic build at Cloudflare does not make them: the owner pastes the lines of `docs/OWNER.md`, section 4.

**The watchman** looks at the site every three hours (`watchman.yml`, only on `main`, may only write issues) and keeps one issue with the label `watchman`. `node tools/watch.ts` makes the same round and only prints.
- **It reports:** the site, the list of songs or the status does not answer in three tries within about three minutes; the tables are missing; no count for 4 hours; the Top 100 older than 26 hours; a limit over 80 percent today or yesterday; a wave of votes, or silence.
- **Wave:** at least 300 votes in an hour, and more than is usual at that time of day (the median of the hour and its neighbours over 14 days, raised up to three times after a busy day) plus 6 times the spread. **Silence:** under 10 percent of the usual in 6 hours, if 300 were usual. Neither in the first week.
- At most one alarm in 24 hours, and the issue is closed when all is well. Closed by hand it stays closed until all was well once or another rule breaks.
- GitHub switches timed jobs off when a public repo had no commit for 60 days.

---

## 9. Steps

**All 13 steps are built.** The list stays here because it says what each part must do and which test proves it. For a change, work the same way.

**What is open**

| Work | Waits for |
|---|---|
| The first real run of `npm run videos` (step 11): compare 200 drawn matches by title and credits, at least 196 right, otherwise stricter rules and a new draw. Then write the share of songs with a video, language by language, into `docs/WHOLE-SONGS.md` | The owner's Google key |
| See chart songs of a language online, in a real visitor's browser (8.3). The Top 100 came on 29 December, 21:23 UTC, but without albums. If its details are refused (the log says "saved without the details"), take that call out: the chart's own words are enough | Cloudflare's log, which only the owner can read |
| How a link looks in WhatsApp | The owner |
| The choice of songs, singers and films on the start page, mixes and ways, the words for moods in `kind.ts` | People who know the music, and Hindi (`docs/OWNER.md`, section 10) |
| A tap on a reason outside the cards explains nothing: in mixes, "Ten for today", own and shared lists and "Up next" it opens or plays the song, because the whole line is one link (7.4). It needs a button beside the link, as on a card, and words for the reasons that only lists have ("You liked this", "In both") | Nobody |
| The report at 900 votes (8.4) | Visitors |
| Bhojpuri and Gujarati on the start view, and the 634 songs added for thin languages | People who know the songs |
| The list of videos after 30 days without a deploy (7.11): a deploy every month, or our server hands the list out and stops by itself | The owner's choice |
| The open steps of `docs/ML-PLAN.md`. Step 4 there can begin: likes are there now | Its own gates |
| **New lists by the middle of March 2027 at the latest.** After three months a quarter of the right picks is gone (`docs/RESULTS.md`, "How fast the lists get old") | `data/`, and somebody's time |
| "Ask for a song": tried twice on the copy at Cloudflare, repaired and switched on in the code. Open: the tables, the computing time, taking the copy away, and the yes for the live site. No real person has tested it | The owner (`docs/OWNER.md`, section 10, question 11) |
| The small model: training with DPO, then the check half once for all versions | January 2027, and the credit |
| Wrong facts: 160 songs corrected in data version `9cd1361648` (branch `fix-facts`), not live. The 75 years of `8e4c2f0e4a` are live since 29 December 2026 | The owner's yes (`docs/OWNER.md`, section 10, question 16). The lists of what stays open are in `docs/NOTES.md`, 31 December |
| A small Transformer, DPO and BPR for the picks, and vectors for new songs: tried and left out (`docs/RESULTS.md`) | Nobody. Next try only with new months or many more listeners |
| Picks that learn from likes and skips: built, off (`docs/OWNER.md`, section 11) | The owner's yes, then 20,000 ratings |
| Known small faults, at the top of `docs/NOTES.md` | Nobody |

One step at a time. After each: run `npm run check`, commit locally, and write the owner three lines: what works now, what you did not check, what comes next. If nobody reads along, collect them in `docs/NOTES.md`.

| Step | Build | Done when |
|---|---|---|
| 1. Start | Run both commands of section 4. Start a local git repo if there is none | Both pass, or you have said why the second cannot run |
| 2. Search and song | Loading, start view, search, the song on screen, links, Back, Share | Browser tests 1 to 5, 2b and 4b. The parts about cards and `next` files wait for step 3 |
| 3. Cards | The five cards, reasons, Like, Skip, Go, Five more | Browser tests 3 and 5 to 9. A unit test for every row of the table in 7.4 |
| 4. Apple and other apps | Covers, clips, badge, limits, the panel | Browser tests 10 to 15 |
| 5. Server | 8.1 to 8.3, and the page sends events | Tests for every row of the table in 8.1, a repeated vote, both limits, a broken chart, a short chart, old rows deleted. Browser tests 16 and 17 |
| 6. Launch checks | About, Privacy, site icon, sharing picture, README, `npm run launch-check`, both deploy commands | Browser tests 18 to 20. The launch check fails until the owner has filled in contact and database id, and says so |
| 7. Report | 8.4 | Tests: 899 ratings refuse; a clear win; no difference; double votes; card 1 ignored |
| 8. Rules for full songs | Rules 12 and 13, Terms, the switch `FULL`, `docs/WHOLE-SONGS.md` | Browser tests 18, 18b and 26 |
| 9. Player | The dock, the notice, "Full song" and "More" | Browser tests 18c and 27 to 31 |
| 10. Queue | Next, Back, "Up next", playing on | Browser tests 32 to 34, unit tests of the queue |
| 11. Videos | `npm run videos`, the list, "Wrong video?" | Unit tests of the matching and of a pretend YouTube, browser test 48. 200 drawn matches compared by title and credits, at least 196 right |
| 12. Your songs | Likes and lists on the device, sharing a list, a copy as a file | Browser tests 35 to 37h, 51 |
| 13. More ways to find songs | Decades, the chart, "Play all", "Shuffle", mixes. Beyond the plan: radio, sleep timer, songs that fit a list, singers next door, numbers, import, films and singers in the search, keys | Browser tests 38 to 57 |

A page for every song and the lists of films and singers came on 24 December, with browser tests 2c, 3b to 3d, 11c, 17c, 19b and 21 to 25. The new design, the pages of 7.14 and the repairs after two agents had tried the site like first-time visitors came on 25 December, with the tests 61 to 63, 65 and 72 to 128.

- **`npm run launch-check`** fails with a clear message for each of: `CONTACT` is empty; the database id in `wrangler.jsonc` is still the made-up one; `data/`, `raw/` or the list of videos is tracked by git; a Google key stands in a file that git tracks; the settings for the app do not fit `app/app.config.ts`. An empty `ADDRESS` is only a reminder, not a failure. So is a list of videos that is missing, belongs to other songs, or is older than 20 days.
- **`npm run deploy`** runs `check`, then `launch-check`, then the database migrations on the live database, then `wrangler deploy`.
- **`npm run deploy-without-clips`** is the owner's emergency switch in case Apple objects, **`npm run deploy-without-full-songs`** the one in case YouTube objects. They must be quick: `launch-check`, build with `VITE_CLIPS=off` or `VITE_FULL=off`, `wrangler deploy`.
- Never run these three yourself. `docs/OWNER.md` tells the owner how. Cloudflare is connected to the repo (section 4 there), so every push to `main` goes live by itself. So push there only with the owner's yes, and after `npm run check`.
- **README:** what it is, pictures, how it works, how to run it, the measured results with their limits, what was left out, credits, licence. It says that `data/` is not included and how to make it.
- **Its pictures** are in `docs/shots/`: `start-laptop.webp`, `song-laptop.webp`, `way-laptop.webp`, `ask-laptop.webp` (1280 pixels wide), `phone.webp` (393: start page and a song dark, the song light) and `screenshot-phone.webp` (a made-up playlist without any company's name, the reading, the result). For `ask-laptop.webp` build with `VITE_ASK=on` and let `tools/ask/stand-in-server.ts` answer; its caption must say that it is not online. They hold nothing of Apple's: take them with `E2E_FILE` (see `e2e/run.cjs`) and the pretend Apple, whose covers must fail to load, so that our drawn tiles stand there, and hide `.badge` and `.courtesy`. The README says that these are left out. No picture of a real person.

- **With full songs the site goes online from the owner's computer** (`npm run deploy`), and the automatic build at Cloudflare is switched off. Cloudflare builds from GitHub, where the list of videos is not (rule 8), so each push would take full songs off again.
- **GitHub checks every push** (`checks.yml`): Website, Browser tests in four parts, App, App tests in three parts, Engine. It builds no app for phones.
- **The test copy on GitHub Pages** shows the new design first: `npm run build-pages` writes it into `dist-pages/`, for https://jashd12.github.io/song-next-door/ . About 106 MB in 12,916 files; GitHub allows 1 GB. It stands in a folder and has no server: `SERVER` in `settings.ts` is off, so nothing is sent, `/api/` is never asked, and there are no chart songs, no full songs and no "Wrong video?". The plain pages have parts for it between `<!--no server-->` and `<!--/no server-->`, and `<!--server-->` holds what is only true with our server: whoever changes Privacy looks at both. The content security policy stands in each page, taken from `_headers`, and every page says `noindex`. Only the built files go to the branch `gh-pages`, by hand, so a push to `main` does not change the copy. To take it down, switch Pages off or delete that branch.
- **No moods:** we have no such data. Step 5 of `docs/ML-PLAN.md` may bring them.

### Browser tests

They are in `e2e/run.cjs` and, from 35 on, one file for each part in `e2e/more/`. They build the site twice by themselves, each with a server and a database of its own: without full songs at port 8790 (or `E2E_PORT`), and with full songs and a pretend list of videos one port higher. In that list every fifth song has no video. So it does not matter if your machine has a list. `E2E_ONLY=3,4b npm run e2e` runs only those. Two runs side by side need ports that are three apart, because 47b starts a third server. Each test runs at 360 and 1280 pixels, unless it says otherwise. `fake-apple.cjs` and `fake-youtube.cjs` stand in for Apple and YouTube. Never call the real ones from a test.

**For who writes tests:** cards 2 to 5 are shuffled at each load. "Singers next door" fills only when it comes near the window. A closed panel loses its role before it is gone. GitHub finds the tests by their numbers in the text, so a number that comes from a loop must stand in `IN_A_LOOP` in `.github/browser-tests.mjs`.

**Which site:** 1 to 26 use the one without full songs, 18c and 27 to 34b the one with them. 3d, 7, 11b, 18b, 19, 19b, 21, 21b and 23 run on both. In `e2e/more/` each test names its `sites`. On the site without full songs every test also fails if YouTube is called.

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
15. A build with `VITE_CLIPS=off` makes no call to Apple, with and without full songs, and its drawn pages are those that its script begins with. (Once is enough, at 360 pixels.)
16. Like, Skip, clip and open each arrive in the local database once, with the right fields.
17. A chart song (put one into the local database) is found by search, opens from its link, and gets five cards. With every `/api/` call failing, everything else works and nothing looks broken.
18. axe finds no serious or critical fault: start, search results, a list, song with cards, panel, About, Privacy, Terms; in light and in dark. With full songs (18c) also the notice, the dock, and the panel and "Up next" above it.
19. The first view, and the page of a song (19b), without anything under `/data/`, transfer less than 200 KB.
20. With the processor slowed 4 times (`Emulation.setCPUThrottlingRate`), each typed letter shows its results within 50 ms, once the songs are loaded. (At 360 pixels only.)
21. On a phone of 360 × 650 pixels the next song's clip button is in sight, and the page is under 1,900 pixels long. On tablets and laptops (21b) the song on screen stays low, and no text leaves its wall.
22. Songs from one film share a colour, songs from two films never do, and a house keeps its colour when it is entered.
23. Nothing lies over a button or a link.
24. Nothing moves by itself, and nothing turns for people who ask for less movement.
25. All songs have a page with the right title for sharing.
26. A site without full songs never calls YouTube and does not speak of its player. (Once, at 360 pixels.)
27. Nothing from YouTube loads before the notice is answered, nor before a tap on a later visit. The notice is asked once. The next song plays in the same player.
28. The player is at least 200 by 200 pixels and nothing lies over it: with search results, "More" and "Up next" open, in both sizes on a phone, and in low windows.
29. While the dock is open, no cover, clip or badge is on the page, Apple is not called, and nothing moves. Closing the dock brings them back. (29b: the song goes on while the visitor walks through the site, and our other pages open in a new tab.)
30. Every error of the player is told, leads to the other apps and does not stop the next song. (30b: a phone that wants a tap on the player itself is told so.)
31. YouTube does not answer: the page says so, and everything else works. (31b: a list of videos that is too old or belongs to other songs is not used, and nothing moves when the list comes.)
32. Five songs of the visitor play in order, then our picks, each with its reason, none twice.
33. Back, Next, Up, Remove, "Play next", Shuffle, Repeat, and a tap on a song in "Up next". (`listening.spec.ts` tests that "Next" within 30 seconds counts as a skip and a song heard to the end as chosen.)
34. While the page is hidden no new song starts. It starts when the page is back. (34b: a song that cannot play is passed over, and after three in a row we stop.)

| Number | What it proves |
|---|---|
| 35, 35c to 35i, 35k | Likes: the question, a reload, taking back (35), no answer (35c), two tabs (35d), no store (35e) and a full one (35i), the keyboard and axe (35f), the question beside dock and panels (35g), a song heard to its end is in the history (35h), Privacy read before the answer (35k) |
| 35b, 35bb to 35bg | The page "Your songs", a copy as a file, deleting everything |
| 35m, 35n | Likes and history after a real restart of the browser; the history: remove, clear, put back, delete |
| 36 to 36e | Own lists: make, rename, sort, delete, 500 songs, playing in order |
| 37 to 37i | A shared list opens in the same order, its name is only text, and neither our server nor YouTube hears of it. Keeping, mixing, broken links, late chart songs, the drawn page, a link with `%23`, songs from the chart of a language (37i) |
| 38 to 38g | Decades and the chart |
| 39 to 39e | "Play all", "Shuffle" and the queue of a list |
| 40 to 40e | Mixes |
| 41 to 41e | The radio |
| 42 to 42c | Songs that fit a list |
| 43 to 43d | Your songs in numbers |
| 44, 44b | The sleep timer |
| 45 to 45m | Films and singers in the search, all songs found, last finds, the room above the phone's keyboard (45i), nothing found (45j), typing before the names are read (45k), the help card above the results (45l, 45m) |
| 46 to 46e | Keys |
| 47 to 47c | `/app.json`, the files for the app's links, the app's privacy page |
| 48 | "Wrong video?" stands only in "More" of the song that plays, and our server keeps song and video once |
| 48b | Our server gives out the list of videos for 30 days, and after that answers 410 |
| 49 to 49e | Singers and films next door; the name of a long list stays in sight (49e) |
| 50 to 50e | Start with singers you like, and "Delete everything" after it |
| 51 to 51d | Where you stopped |
| 52 to 52d | Bring songs from another app |
| 53 to 53j | Slow and missing connections, own pages that do not load, sizes, and the later file with the dock and the panels (53g to 53i), and the one behind the reasons (53j) |
| 54 to 54d | Repairs of the player: among them the phone's Back (54c) and two tabs (54d) |
| 56 | All parts together on small phones. There is no 55 |
| 57 to 57e | Letters twice as large, and the reading position |
| 58 to 58e | The test copy for GitHub Pages, from a file server that answers as GitHub does: a walk through it (58), all kinds of addresses (58b), a shared list (58c), what the plain pages say (58d), all its files (58e, once). They fail if anything leaves the folder or is sent |
| 59 to 59e | One usual app for "Full song": chosen, changed and taken back (59), kept or not (59b), keyboard, middle click and large letters (59c), with full songs (59d), without clips (59e). No test opens the real app: the link leads to a page of ours at the last moment |
| 60 to 60c | Songs whose Apple number was corrected: old addresses (60), likes and lists (60b), shared lists (60c) |
| 61 to 61e | The start page: covers from one call, the example, nothing moves |
| 62 | Shelves with keyboard, arrows and without sideways scrolling |
| 63 to 63c | Light and dark, the menu, the tile that grows into the song |
| 64, 64b | International songs: the tile, its list and a decade (64), "Forever" is found and followed by mostly international songs (64b) |
| 65, 65b | A first visit in three taps, and a visitor who comes back |
| 72, 72b | The order in the dock; "Up next" as a column on wide windows |
| 80 to 84 | "Mix songs" and "From song to song" |
| 85 to 89 | The song finder and "Ten for today" |
| 90 to 94 | "Copy my songs to another device" |
| 95 to 95v, 97 to 97g | "Ask for a song" and spoken wishes, with a stand-in for the models. 95: switched off it leaves no trace. 95o: the site as it is. 95p: without its tables. 95q: the day is used up. 95r: "older" and "the same year". 95s: the help card. 95u: the same when the model hears it. 95v: when nobody could look, and when the yes comes late. 95f: "Stop", with the quiet line |
| 96 | Switched off, the doors for other programs leave no trace |
| 110 to 112 | Back, Forward and a reload find the same five (110), a tap on a reason explains it (111), what a skip did (112) |
| 113 to 116 | Tab leads out of the question about keeping (113), the help for the keys (114), long names (115), "Light" always in sight (116) |
| 130 to 130c | Picks that learn, `e2e/more/wlearn.cjs`: off, a vote carries nothing new and no file knows of it (130); on, a drawn card, the second note and Privacy (130b); a learned order against today's (130c). The last two start a server with `--var LEARN:on` |
| 129 to 129d | Songs from a screenshot: read on the device, no request carries anything, and the worker cannot send (129), Hindi, several and pasted pictures (129b), faults and Stop (129c), 320 pixels with large letters and the keyboard, with full songs (129d) |
| 120 to 128 | What two agents stumbled over who tried the site like first-time visitors: ten for today with few likes (120) or chosen singers (121), several songs in one line (122), a search for a kind of song (123), one history (124), songs into a list from the results (125), the small question (126), a newcomer with a shared list (127), a mix over two languages (128) |

With a letter: 2b lists of languages and Back, 2c lists of films and singers, 2d "Your songs" in the head of every page, 3b a song page before the songs are loaded, 3c the same when loading fails, 3d what the build drew equals what the script begins with, 4b "Share", 4c no start page for a moment at an address that asks for something else, 11b nothing moves when Apple answers, 11c covers when Apple drops the sharper ones, 16b an address without https, 17b our own server down, 17c a search before the chart songs have come, 17d the chart of the language on screen, 17e a kept song from such a chart, 17f such a chart that does not come, 61f no chart while the dock is open, 18b About, Privacy and Terms.

Every test also fails on any call to an unknown address, any error in the console and any sideways scrolling. Keep it that way.

---

## 10. What nobody has checked yet

- Real phones, Safari, Firefox and real screen readers. How clips and the player's first tap work on an iPhone, and how each music app opens from a link.
- If people like the picks. The test used past listening. The owner's taste test (`docs/OWNER.md`) and the live comparison (8.4) will tell.
- Chart songs of a language in a visitor's browser on the live site (8.3), beyond single looks.
- Apple's own view of this use, and YouTube's. We read the rules; nobody here is a lawyer.
- Full songs on real phones and from India, and YouTube's adverts in the player. The real YouTube was only tried in a computer's browser, with the old look, and before queue, radio, sleep timer and the trick with the address (7.9).
- How a link looks in WhatsApp. The pages say what WhatsApp's documents ask for, but nobody has sent one yet.
- If Gaana's search link works (section 7.6).
- The import with real files from other apps. The files that let the app open our links, with Google's and Apple's own tools.
- Mixes, mixed songs, ways from song to song, radio, singers next door and songs that fit a list were measured by counting (`docs/NOTES.md`). Nobody who knows the music has judged them.
- The gains in `docs/ML-PLAN.md`. They were measured on the shipped lists, not on `data/`, and not with listeners.

**Search engines.** Every song page says `noindex` for now (`draw.tsx`). Two reasons: a later move from `workers.dev` to an address of our own would need redirects for at least a year, and Google punishes masses of pages that hardly differ. When the site has its own address, open only about 1,500 pages first: the 1,000 best-known songs and the 100 best-known of each language. Then watch what Google does with them before opening more.
