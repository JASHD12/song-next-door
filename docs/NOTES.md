# Notes of the building agent

Newest first. One line each: the date, the step, what you assumed or could not check, and why.

- 2026-12-24, app handover: nothing ran on a phone or emulator, no installable app was made, and no sound was played. This machine has no Android tools and no Mac.
- 2026-12-24, app handover: the commands, settings and files of sections 4.4, 4.5 and 16 in `HANDOVER-APP.md` were taken out of the file and run in a fresh copy of the repo: installation, types, tests, the code for both phones (`expo export`) and the native projects (`expo prebuild`). Without `react-dom` in the list, the installation stops.
- 2026-12-24, app handover: a reader who knew only this repo went through the plan and named what they would have to guess. Those points are now decided in it. Many of these decisions are ours, not the owner's: the clips' answer counts for one hour, step 5 brings the catalogue, painted titles do not grow, and the shape of `register.json`.
- 2026-12-24, app handover: the two phone jobs for GitHub and a computer that stands in for the site are only described. Neither ran.
- 2026-12-24, app handover: browser test 21 of the website fails now and then: "Deewani Mastani: the page is 1901 pixels long", with a limit of 1,900. It did in 2 of 5 runs on `main` as it is, because the cards are partly random. Not repaired here, because this work changes no code of the website. Commit `fa97bdc` on `claude/loving-franklin-m9xqpl` repairs it.
- 2026-12-24, app handover: tests by hand on a phone no longer hold up steps 1 to 5. They are due before step 7. If the app is too slow on a cheap phone, we learn it later that way.
- 2026-12-24, app handover: rule 12 says that the website plays clips only. Another branch, `claude/practical-gauss-g5jlut`, plays full songs there in YouTube's visible player. Whoever brings the two together must fit rule 12 and section 3 of `HANDOVER.md` to what the owner has approved.
- 2026-12-24, app handover: all 1,112 examples of `check/` pass in the app's tests. They were also run on Hermes 0.12 from 2022, on a server. The newest Hermes only compiled the same code. Its speed on a cheap phone is unknown.
- 2026-12-24, app handover: read in the code of `expo-audio`, not tried: that its playlist loads the next song early, that nothing is stored on the phone, that reading `loop` on Android can fail, and swapping an address for a file while the song before it plays.
- 2026-12-24, app handover: assumed: a usual music app that opens with one tap keeps rule 2, because no service is named beside Apple's things. The owner asks Apple. `ONE_TAP = false` takes it back.
- 2026-12-24, app handover: assumed: clips are off until the website's `/app.json` says yes, so that nothing of Apple's shows in an app before the owner wants it.
- 2026-12-24, app handover: the plan that the owner approved said "slow rollout" for the launch and a free Expo account for step 8. Both stores allow a slow rollout only for updates. The Expo account is now asked for at step 7, because it also keeps Android's signing key.
- 2026-12-24, app handover: found while checking the sources: the ruling on songwriters' licences is broader than the approved plan said, and IPRS asks a yearly minimum. Step 6 now waits for the lawyer's answer on both.
- 2026-12-24, app handover: not searched: the name in the two app stores and in the trademark register. The owner does it.
- 2026-12-24, app handover: `make -C engine check` could not run, because `data/` is not in the public repo. Nothing in `engine/` was changed.
- 2026-12-24, new look: not checked: real phones, Safari and Firefox, a screen reader, Indian networks, how WhatsApp shows a link, and anything on Cloudflare itself. Everything ran in Chromium.
- 2026-12-24, new look: the search links of YouTube and Amazon Music were tried in a real browser with four songs (Tum Hi Ho, Vaathi Coming, Husn, Lag Ja Gale Se Phir), and each found the right one. Gaana answered 403 "Access Denied" to this machine every time, so it was left out.
- 2026-12-24, new look: covers come at 264 pixels by changing the end of the address that Apple gives. That is common but not documented. If it ever stops, the page falls back to Apple's own address (browser test 11c).
- 2026-12-24, new look: measured at 360 × 650 pixels with 190 songs: the next song's clip button ends at 568 pixels in the middle and at 682 at most (one song above 650); the page is 1,763 pixels long in the middle and 1,872 at most.
- 2026-12-24, new look: measured: 83 KB for the start page and 87 KB for a song page, without the songs (429 KB). The limit is 200 KB.
- 2026-12-24, new look: faults that the new tests found and that are repaired: a tap on the line with film and singer did nothing; results on the start page could not be read in the dark; covers were not square on laptops; names were squeezed at 1,024 pixels; whoever typed the name of a chart song before the chart had come did not get it.
- 2026-12-24, new look: whoever lands on a song page causes two calls to Apple instead of one, because its first two covers do not wait for the list of songs. The limit of 15 a minute counts both.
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

**Handover for the phone app.** Works: `HANDOVER-APP.md` has rules, screens, data, tested settings, eight steps, 52 tests and the files that already work. A trial app outside this repo gave the right answers with the website's own files. No code of the website was changed. Not checked: anything on a real phone, Apple's view on clips in an Android app, and if artists may give us their words and tunes without IPRS. Next: step 1 of `HANDOVER-APP.md`, and the lawyer's answer before step 5.

**Steps 5 to 7, server, launch checks and report.** Works: votes reach the database once, chart songs can be searched and picked, old votes are deleted, About, Privacy, icon, sharing picture, README, the launch check and the report. Not checked: anything on Cloudflare itself. Next: the owner's steps in `docs/OWNER.md`.

**Step 4, Apple and other apps.** Works, with a pretend Apple: covers, clips one at a time and only after a tap, the badge and the words "provided courtesy of iTunes", at most 15 calls a minute, everything else without Apple, the panel with Spotify, YouTube Music and JioSaavn, and a build without clips. Not checked: the real Apple, real phones, whether the links open the apps. Next: step 5, the server.

**Step 3, the cards.** Works: five new songs with exact reasons, Like, Skip, "Go to this song", "Five more", and "Try again" when the next songs do not load. Not checked: a screen reader, real phones. Next: step 4, clips, covers, the badge and the panel for other apps.

**Step 2, search and song.** Works: search in Latin and Hindi letters, the start view with six songs and twelve language lists, a song on screen with its own link, Share, Back and Forward, and "Try again" when the songs do not load. Not checked: real phones, a real share window, a screen reader. Next: step 3, the five cards.

**Step 1, start.** Works: `npm run check` (15 seconds with the installation) and `make -C engine check` (78 seconds, "same numbers as docs/results.json"); a local git repo. Not checked: `npx playwright install`, because a Chromium was already here. Next: step 2, search and the song on screen.
