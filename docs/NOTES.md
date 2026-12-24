# Notes of the building agent

Newest first. One line each: the date, the step, what you assumed or could not check, and why.

- 2026-12-24, step 11: not checked: the real YouTube service, because there is no key yet. `tools/youtube.ts` was only tried with a pretend one, so the first real run may show surprises. The matching never saw real descriptions, only titles and channels.
- 2026-12-24, step 11: "Topic" channels have no readable list of uploads: their lists answered 404 for 6 of 6, a label's list 200. So their videos come only from searches, 100 a day. The plan had hoped for more.
- 2026-12-24, step 11: assumed: 54 channels are enough to begin with. Each number was compared with YouTube's name for it. Whether each owns all of its uploads was not checked.
- 2026-12-24, step 11: decided: with full songs the site goes online from the owner's computer, because the list is not on GitHub. The words in Cloudflare's settings for disconnecting a repo, and whether Google wants a card for the key, were not checked.
- 2026-12-24, step 11: 54 of 55 browser tests pass. 4b (Share) fails, also without step 11. It is being repaired on the common branch.
- 2026-12-24, step 11: browser test 28 found that one more row in "More" fills a phone's window down to the player, so that no tap beside the panel closes it. So "Wrong video?" stands in one row with "Close". Whoever adds a part there should watch its height.
- 2026-12-24, step 11: "Wrong video?" stands only in "More" of the song that plays. Two page loads must name a video before the report lists it: a guess.
- 2026-12-24, bringing the branches together: the app's rule about full songs became rule 14 of `HANDOVER.md`, because 12 and 13 were taken by YouTube's player. The website plays full songs only in that player, the app only songs whose owners agreed in writing.
- 2026-12-24, full songs in the new look: one button, "Full song", on every kind of site. A tap on it before the list of videos has come opens the other apps, also for a song that has a video. Assumed to be better than a button whose words change a moment later.
- 2026-12-24, full songs in the new look: ⋯ ("More") stands only on sites with full songs. There "Full song" plays on the page, so without ⋯ nobody could open such a song in another app.
- 2026-12-24, full songs in the new look: while the dock is open "Play next" and "Add to queue" stand in the room of Apple's clip and badge. Before, they were in "More" and that room stayed empty. A build without clips has no such room, so there the page moves when the dock opens or closes.
- 2026-12-24, full songs in the new look: the pages that the build draws now get the same switches as the browser's script. Before, `npm run deploy-without-clips` left empty rooms for covers and clips in all song pages, because the part of Vite that draws them reads no `.env` file. Browser test 15 now compares both.
- 2026-12-24, full songs in the new look: the browser tests for full songs have new numbers: 22 to 30b became 26 to 34b. Steps 12 and 13 get 35 to 39.
- 2026-12-24, full songs in the new look: open: Cloudflare builds the site from GitHub, where the list of videos is not. That build has no full songs. Step 11 in `HANDOVER.md` must settle it.
- 2026-12-24, full songs in the new look: not checked: the real YouTube (it was only tried with the old look), real phones, an iPhone, playing from India, Safari, Firefox, a screen reader. Everything ran in Chromium with a pretend YouTube.
- 2026-12-24, server: a test of the limits failed by chance when a new minute began in the middle, because the limits begin anew with every minute of the clock. Now both tests of the limits wait for the next minute if less than 8 seconds are left.
- 2026-12-24, server: the test "says later when the database fails, and logs no part of the event" failed once, and not again in later runs. The reason is not known.
- 2026-12-24, new look: browser test 21 failed by chance, about one run in six: with 10 of the 50 songs that the random card can be, the page of "Deewani Mastani" was 1,901 pixels long. Now the test always draws one of those, and the foot of every page is 8 pixels shorter. Measured after that with all 50 cards for the two longest pages of the test: 1,893 at most. Not measured: all 50 cards for other songs, so a longer page may exist.
- 2026-12-24, bringing four branches together: the owner had approved two plans that differ on full songs: "no own player" in the ML plan, YouTube's player on the page in the other one. Assumed: both hold. YouTube's own player may stand on the website, behind a switch that stays off without the owner's Google key, and we never stream songs ourselves. The owner has not confirmed this reading.
- 2026-12-24, bringing four branches together: two plans wanted to keep likes on the phone, one at once and one only after a yes. Taken: the careful one, for both.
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
- 2026-12-24, ML plan: measured once with a script that is not kept: the test of `studies/new_songs.py` with release years only from Wikidata, and only where a single film has that name. Right: 42.2% (gain 6.3, range 5.2 to 7.4), against 46.5% with all years and 40.9% with none. Not checked: release dates from MusicBrainz' core database (7 GB), and languages without Apple's part.
- 2026-12-24, ML plan: `data/` was not on this machine. So `make -C engine check` could not run, only its first half, `make -C engine test`. `npm run check` ran in full.
- 2026-12-24, ML plan: every gain in the plan was measured on the shipped lists. The right answers were the engine's own lists, not what listeners played next. Step 2 must repeat the test on `data/`.
- 2026-12-24, ML plan: a mistake found and fixed in `studies/new_songs.py`: the model was told which songs lend their lists. In the strict test such a song is never a right answer, so the result looked 2 points too good (48.7% instead of 46.5%). The plan has the lower number.
- 2026-12-24, ML plan: some years and languages in `songs.json` come from Apple. The test used them to measure, but nothing it learned goes into the site.
- 2026-12-24, ML plan: not checked: if Apple's ban on training AI covers its open lookup and chart lists. The plan stays on the safe side. A lawyer should say.
- 2026-12-24, ML plan: not checked: if Apple's lists by language answer calls from Cloudflare, and how steady the small lists are. They were read twice, from one machine.
- 2026-12-24, ML plan: the costs for labels and for many visitors are estimates. No labelling model was tried.
- 2026-12-24, ML plan: the owner chose the direction (section 3 of `HANDOVER.md`). The order of the steps and the gates are the agent's own choice.
- 2026-12-24, step 8: the build decides by itself if full songs are in: only with a list of videos that is less than 30 days old (`listed` in `vite.config.ts`). So the plain pages never promise what the site cannot do, whichever deploy command the owner uses. The browser tests make their own builds, with and without full songs.
- 2026-12-24, step 8: YouTube wants playing to be "clearly and unequivocally identifiable as a YouTube action", Apple forbids advertising others next to its covers. Decided: the button on a card says only "Full song"; the dock, where nothing of Apple's stands, says YouTube.
- 2026-12-24, step 10: assumed: 30 seconds for a skip, 5 seconds for Back, 5 picks at a time. Spotify and YouTube Music do something similar, but nobody has measured what fits here.
- 2026-12-24, step 10: a full song that is heard or passed over changes our picks, but is not sent to our server. The Privacy page need not name it, and `npm run report` does not show it.
- 2026-12-24, step 9: tried by hand with the real YouTube in Chromium at 360 and 1280 pixels: the player comes after the notice, plays, changes to a second song without a new player, and a video that does not exist is told. Not tried: a real phone, an iPhone, playing from India.
- 2026-12-24, step 9: a video that does not exist gives error 150 ("the owner does not allow it"), not 100. So all errors have one text.
- 2026-12-24, step 9: `site/public/_headers` allows YouTube's script and frame even in a build without full songs. Test 26 proves that such a build never calls them.
- 2026-12-24, step 9: while the dock is open the room of Apple's clip and badge stays, so that nothing on the page moves when the dock opens or closes.
- 2026-12-24, step 8: not checked: if a lawyer finds the Privacy and Terms pages complete. They hold what section III.A of YouTube's policies asks for, and a unit test keeps that.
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

**Step 11, the list of videos.** Works: the tool that finds the right YouTube video for each song, "Wrong video?" in the player, and the report about it. Tried with a pretend YouTube, and the matching on 1,192 real titles. Not checked: the real service, which needs your free Google key (`docs/OWNER.md`, section 9). Next: the key and the first run.

**Plan for better picks with ML (24 December 2026).** Works: the plan with seven steps in `docs/ML-PLAN.md`, and three small tests in `engine/studies/` that repeat its numbers. In the best test, 46.5% of the picks for a new song were right, against 35.9% today. With release years from Wikidata only it was 42.2%. Not checked: all of it with real listeners. Next: the taste test and the launch by the owner; step 1 of the plan by the next agent, with the zip that has `data/`.

**Step 10, the queue.** Works: after a song the next one comes by itself, first the visitor's own, then our picks with their reasons. "Up next" shows them. Back, Next, Repeat and Shuffle work. Tried with a pretend YouTube; the real one comes at the end of step 13. Not checked: real phones. Next: step 11, the list of videos.

**Step 9, the player.** Works: "Full song" opens YouTube's player at the bottom of the window. It stays in sight, nothing lies over it, and nothing from Apple is beside it. Tried with the real YouTube in a computer's browser. Not checked: real phones and India. Next: step 10, the queue.

**Step 8, rules for full songs.** Works: the rules and the plan for full songs are in `HANDOVER.md`, the research in `docs/WHOLE-SONGS.md`. The site has a Terms page, and a switch for everything from YouTube. Not checked: the legal wording. Next: step 9, the player. Until there is a list of videos the site looks as before.

**Handover for the phone app.** Works: `HANDOVER-APP.md` has rules, screens, data, tested settings, eight steps, 52 tests and the files that already work. A trial app outside this repo gave the right answers with the website's own files. No code of the website was changed. Not checked: anything on a real phone, Apple's view on clips in an Android app, and if artists may give us their words and tunes without IPRS. Next: step 1 of `HANDOVER-APP.md`, and the lawyer's answer before step 5.

**Steps 5 to 7, server, launch checks and report.** Works: votes reach the database once, chart songs can be searched and picked, old votes are deleted, About, Privacy, icon, sharing picture, README, the launch check and the report. Not checked: anything on Cloudflare itself. Next: the owner's steps in `docs/OWNER.md`.

**Step 4, Apple and other apps.** Works, with a pretend Apple: covers, clips one at a time and only after a tap, the badge and the words "provided courtesy of iTunes", at most 15 calls a minute, everything else without Apple, the panel with Spotify, YouTube Music and JioSaavn, and a build without clips. Not checked: the real Apple, real phones, whether the links open the apps. Next: step 5, the server.

**Step 3, the cards.** Works: five new songs with exact reasons, Like, Skip, "Go to this song", "Five more", and "Try again" when the next songs do not load. Not checked: a screen reader, real phones. Next: step 4, clips, covers, the badge and the panel for other apps.

**Step 2, search and song.** Works: search in Latin and Hindi letters, the start view with six songs and twelve language lists, a song on screen with its own link, Share, Back and Forward, and "Try again" when the songs do not load. Not checked: real phones, a real share window, a screen reader. Next: step 3, the five cards.

**Step 1, start.** Works: `npm run check` (15 seconds with the installation) and `make -C engine check` (78 seconds, "same numbers as docs/results.json"); a local git repo. Not checked: `npx playwright install`, because a Chromium was already here. Next: step 2, search and the song on screen.
