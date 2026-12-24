# Notes of the building agent

Newest first. One line each: the date, the step, what you assumed or could not check, and why.

- 2026-12-24, app handover: nothing ran on a phone or emulator, no installable app was made, and no sound was played. This machine has no Android tools and no Mac.
- 2026-12-24, app handover: the commands and settings of section 4.4 and 4.5 in `HANDOVER-APP.md` were taken out of the file and run in a fresh copy of the repo: installation, types, 6 tests, the code for both phones (`expo export`) and the native projects (`expo prebuild`). Without `react-dom` in the list, the installation stops.
- 2026-12-24, app handover: all 1,112 examples of `check/` were also run on Hermes 0.12 from 2022, on a server. The newest Hermes only compiled the same code. Its speed on a cheap phone is unknown.
- 2026-12-24, app handover: read in the code of `expo-audio`, not tried: that its playlist loads the next song early, that nothing is stored on the phone, that reading `loop` on Android can fail, and swapping an address for a file while the song before it plays.
- 2026-12-24, app handover: assumed: a usual music app that opens with one tap keeps rule 2, because no service is named beside Apple's things. The owner asks Apple. `ONE_TAP = false` takes it back.
- 2026-12-24, app handover: assumed: clips are off until the website's `/app.json` says yes, so that nothing of Apple's shows in an app before the owner wants it.
- 2026-12-24, app handover: the plan that the owner approved said "slow rollout" for the launch and a free Expo account for step 8. Both stores allow a slow rollout only for updates. The Expo account is now asked for at step 7, because it also keeps Android's signing key.
- 2026-12-24, app handover: found while checking the sources: the ruling on songwriters' licences is broader than the approved plan said, and IPRS asks a yearly minimum. Step 6 now waits for the lawyer's answer on both.
- 2026-12-24, app handover: not searched: the name in the two app stores and in the trademark register. The owner does it.
- 2026-12-24, app handover: `make -C engine check` could not run, because `data/` is not in the public repo. Nothing in `engine/` was changed.
- 2026-12-23, end: `npm audit` names 6 weak spots (2 high) in packages that only the build uses, below `@preact/preset-vite`. They need hostile HTML as input, and the build reads only our own pages. Nothing of them reaches the visitor or the server: `npm audit --omit=dev` finds none.
- 2026-12-23, end: tried once with the real Apple, in Chromium on a computer: six covers, six badges with links and a playing 30-second clip after one call. The daily job read the real chart too. Not tried: phones, other browsers, and calls from Cloudflare's machines.
- 2026-12-23, step 6: test 19 measured 47 KB for the first view, and the songs 429 KB more. Test 20: 7 ms for a typical letter, 24 ms for the slowest, with the processor slowed 4 times.
- 2026-12-23, step 6: found by test 2b with the newest data: a language without a single song (Odia, Assamese) had a button that listed Hindi songs. Fixed in `words.ts`, with a unit test.
- 2026-12-23, step 4: not checked: the real Apple (answers, covers, clips, its limit), how a clip starts on a real iPhone or Android phone, how each music app opens from its link, a screen reader. Everything ran with the pretend Apple of `e2e/fake-apple.cjs`.
- 2026-12-23, step 4: decided by the coordinator: Enter in the search box picks the first result; reason 4 without a known language says only "Popular"; the sentence about English and Hindi letters appears when `fold` returns nothing.
- 2026-12-23, step 4: the 15 calls a minute are counted per page. A reload or a second tab starts from zero.
- 2026-12-23, step 4: checked once by hand, not kept as a test: axe finds nothing in start view, song with cards and panel, light and dark, with Apple there and away. With the processor slowed 6 times a typed letter shows its results in 13 to 35 ms and "Five more" takes 48 to 106 ms.
- 2026-12-23, step 4: checked once by hand: twelve rules of section 7.5 and 7.6 broken one at a time, and browser tests 10 to 15 noticed each.
- 2026-12-23, step 4: measured: with one song in the visit, "Five more" gives five cards 28 times in a row for a typical song (300 songs tried, the shortest run was 3). After that come sets with fewer cards.
- 2026-12-23, step 3: checked once with a script, not kept as a test: all 12,000 songs as the only song of a visit give five cards (one song gives four), and no card falls back to "You might like this" when the ranking gave a better reason. That the ranking's reasons are true was not checked again; the engine's tests do that.
- 2026-12-23, step 3: not checked: how the cards read in a screen reader.
- 2026-12-23, step 2: the first page is in `site/index.html` as text, so that the search box is there before the script. `site/src/app.tsx` must begin with the same page; browser test 3 compares both.
- 2026-12-23, step 2: Open Graph name and line are in; the picture waits for step 6. The links to About and Privacy wait for step 6 too, because the pages do not exist yet.
- 2026-12-23, step 2: "search box, always there" is read as: it stays in sight while the page scrolls. The name of the site scrolls away on a phone.
- 2026-12-23, step 2: not checked: a real phone's keyboard over the search results, a real share window, a screen reader. Only Chromium was here.
- 2026-12-23, step 1: this machine must not call anything but npm and PyPI, so the local Cloudflare tools ran with `CLOUDFLARE_CF_FETCH_ENABLED=false`, `WRANGLER_SEND_METRICS=false` and `WRANGLER_SEND_ERROR_REPORTS=false`.

## Reports to the owner

**Handover for the phone app.** Works: `HANDOVER-APP.md` has rules, screens, data, tested settings, eight steps and 52 tests. A trial app outside this repo gave the right answers with the website's own files. No code of the website was changed. Not checked: anything on a real phone, Apple's view on clips in an Android app, and if artists may give us their words and tunes without IPRS. Next: step 1 of `HANDOVER-APP.md`, and the lawyer's answer before step 5.

**Steps 5 to 7, server, launch checks and report.** Works: votes reach the database once, chart songs can be searched and picked, old votes are deleted, About, Privacy, icon, sharing picture, README, the launch check and the report. Not checked: anything on Cloudflare itself. Next: the owner's steps in `docs/OWNER.md`.

**Step 4, Apple and other apps.** Works, with a pretend Apple: covers, clips one at a time and only after a tap, the badge and the words "provided courtesy of iTunes", at most 15 calls a minute, everything else without Apple, the panel with Spotify, YouTube Music and JioSaavn, and a build without clips. Not checked: the real Apple, real phones, whether the links open the apps. Next: step 5, the server.

**Step 3, the cards.** Works: five new songs with exact reasons, Like, Skip, "Go to this song", "Five more", and "Try again" when the next songs do not load. Not checked: a screen reader, real phones. Next: step 4, clips, covers, the badge and the panel for other apps.

**Step 2, search and song.** Works: search in Latin and Hindi letters, the start view with six songs and twelve language lists, a song on screen with its own link, Share, Back and Forward, and "Try again" when the songs do not load. Not checked: real phones, a real share window, a screen reader. Next: step 3, the five cards.

**Step 1, start.** Works: `npm run check` (15 seconds with the installation) and `make -C engine check` (78 seconds, "same numbers as docs/results.json"); a local git repo. Not checked: `npx playwright install`, because a Chromium was already here. Next: step 2, search and the song on screen.
