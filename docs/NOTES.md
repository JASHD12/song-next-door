# Notes of the building agent

Newest first. One line each: the date, the step, what you assumed or could not check, and why.

- 2026-12-24, better picks, going on after the owner wrote "continue": the site, `site/public/data`, `check/` and `docs/results.json` are still unchanged. `data/` was rebuilt here with `clean`, `apple`, `match`, `regional`, `years` (217,523 songs; published: 217,546). First measurements exist, the numbers follow when the check months have been looked at. `make -C engine check` was not run: it compares with the original `data/`, which is not on this machine.
- 2026-12-24, better picks: `sessions.py` and `years.py` are reviewed now: the formulas by brute force in the tests, the table columns against MusicBrainz' own CreateTables.sql.
- 2026-12-24, better picks: a real bug in the "Final" files `apple.py`, `match.py` and `songs.py`: Python's `splitlines()` also cuts at the character U+0085, and an Apple album has one in its name, so `match` stopped. All files with one JSON object per line are now read with `lines.json_lines`. The test came first.
- 2026-12-24, better picks: Apple's search refuses after about three calls a minute (answer 403). So `regional` looks up the singers of thin languages, not single songs.
- 2026-12-24, better picks: a rebuild makes a new random `raw/listener_key`, and the listeners get new numbers. So the 20% kept for the final test are other people than before, some of whom were used for tuning. The gates use August to December, which no setting was chosen on. A final claim needs newer months or the owner's zip.
- 2026-12-24, better picks: `match.py` lets Apple's album decide which film a song belongs to, not only its year and language. So `learned.py` learns from the listeners' own film names (`own_film`). When the weights are used, not learned, they see the facts of the site.
- 2026-12-24, better picks: found with made-up plays: a fact that is the same for nearly all candidates got a senseless weight (-100,610). It is now left out, with a test.
- 2026-12-24, better picks: browser test 28 (the player on a small phone) once ran into its time limit while the machine was busy with a download and other tests. On a quiet machine all browser tests passed. No cause was looked for.
- 2026-12-24, new look: browser test 21 failed by chance, about one run in six: with 10 of the 50 songs that the random card can be, the page of "Deewani Mastani" was 1,901 pixels long. Now the test always draws one of those, and the foot of every page is 8 pixels shorter. Measured after that with all 50 cards for the two longest pages of the test: 1,893 at most. Not measured: all 50 cards for other songs, so a longer page may exist.
- 2026-12-24, bringing four branches together: the owner had approved two plans that differ on full songs: "no own player" in the ML plan, YouTube's player on the page in the other one. Assumed: both hold. YouTube's own player may stand on the website, behind a switch that stays off without the owner's Google key, and we never stream songs ourselves. The owner has not confirmed this reading.
- 2026-12-24, bringing four branches together: two plans wanted to keep likes on the phone, one at once and one only after a yes. Taken: the careful one, for both.
- 2026-12-24, new look: not checked: real phones, Safari and Firefox, a screen reader, Indian networks, how WhatsApp shows a link, and anything on Cloudflare itself. Everything ran in Chromium.
- 2026-12-24, new look: the search links of YouTube and Amazon Music were tried in a real browser with four songs (Tum Hi Ho, Vaathi Coming, Husn, Lag Ja Gale Se Phir), and each found the right one. Gaana answered 403 "Access Denied" to this machine every time, so it was left out.
- 2026-12-24, new look: covers come at 264 pixels by changing the end of the address that Apple gives. That is common but not documented. If it ever stops, the page falls back to Apple's own address (browser test 11c).
- 2026-12-24, new look: measured at 360 × 650 pixels with 190 songs: the next song's clip button ends at 568 pixels in the middle and at 682 at most (one song above 650); the page is 1,763 pixels long in the middle and 1,872 at most.
- 2026-12-24, new look: measured: 83 KB for the start page and 87 KB for a song page, without the songs (429 KB). The limit is 200 KB.
- 2026-12-24, new look: faults that the new tests found and that are repaired: a tap on the line with film and singer did nothing; results on the start page could not be read in the dark; covers were not square on laptops; names were squeezed at 1,024 pixels; whoever typed the name of a chart song before the chart had come did not get it.
- 2026-12-24, new look: whoever lands on a song page causes two calls to Apple instead of one, because its first two covers do not wait for the list of songs. The limit of 15 a minute counts both.
- 2026-12-24, ML plan: measured once with a script that is not kept: the test of `studies/new_songs.py` with release years only from Wikidata, and only where a single film has that name. Right: 42.2% (gain 6.3, range 5.2 to 7.4), against 46.5% with all years and 40.9% with none. Not checked: release dates from MusicBrainz' core database (7 GB), and languages without Apple's part.
- 2026-12-24, ML plan: `data/` was not on this machine. So `make -C engine check` could not run, only its first half, `make -C engine test`. `npm run check` ran in full.
- 2026-12-24, ML plan: every gain in the plan was measured on the shipped lists. The right answers were the engine's own lists, not what listeners played next. Step 2 must repeat the test on `data/`.
- 2026-12-24, ML plan: a mistake found and fixed in `studies/new_songs.py`: the model was told which songs lend their lists. In the strict test such a song is never a right answer, so the result looked 2 points too good (48.7% instead of 46.5%). The plan has the lower number.
- 2026-12-24, ML plan: some years and languages in `songs.json` come from Apple. The test used them to measure, but nothing it learned goes into the site.
- 2026-12-24, ML plan: not checked: if Apple's ban on training AI covers its open lookup and chart lists. The plan stays on the safe side. A lawyer should say.
- 2026-12-24, ML plan: not checked: if Apple's lists by language answer calls from Cloudflare, and how steady the small lists are. They were read twice, from one machine.
- 2026-12-24, ML plan: the costs for labels and for many visitors are estimates. No labelling model was tried.
- 2026-12-24, ML plan: the owner chose the direction (section 3 of `HANDOVER.md`). The order of the steps and the gates are the agent's own choice.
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

**Plan for better picks with ML (24 December 2026).** Works: the plan with seven steps in `docs/ML-PLAN.md`, and three small tests in `engine/studies/` that repeat its numbers. In the best test, 46.5% of the picks for a new song were right, against 35.9% today. With release years from Wikidata only it was 42.2%. Not checked: all of it with real listeners. Next: the taste test and the launch by the owner; step 1 of the plan by the next agent, with the zip that has `data/`.

**Steps 5 to 7, server, launch checks and report.** Works: votes reach the database once, chart songs can be searched and picked, old votes are deleted, About, Privacy, icon, sharing picture, README, the launch check and the report. Not checked: anything on Cloudflare itself. Next: the owner's steps in `docs/OWNER.md`.

**Step 4, Apple and other apps.** Works, with a pretend Apple: covers, clips one at a time and only after a tap, the badge and the words "provided courtesy of iTunes", at most 15 calls a minute, everything else without Apple, the panel with Spotify, YouTube Music and JioSaavn, and a build without clips. Not checked: the real Apple, real phones, whether the links open the apps. Next: step 5, the server.

**Step 3, the cards.** Works: five new songs with exact reasons, Like, Skip, "Go to this song", "Five more", and "Try again" when the next songs do not load. Not checked: a screen reader, real phones. Next: step 4, clips, covers, the badge and the panel for other apps.

**Step 2, search and song.** Works: search in Latin and Hindi letters, the start view with six songs and twelve language lists, a song on screen with its own link, Share, Back and Forward, and "Try again" when the songs do not load. Not checked: real phones, a real share window, a screen reader. Next: step 3, the five cards.

**Step 1, start.** Works: `npm run check` (15 seconds with the installation) and `make -C engine check` (78 seconds, "same numbers as docs/results.json"); a local git repo. Not checked: `npx playwright install`, because a Chromium was already here. Next: step 2, search and the song on screen.
