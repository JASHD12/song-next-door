# Notes of the building agent

Newest first. One line each: the date, the step, what you assumed or could not check, and why.

- 2026-12-24, full songs in the new look: the button is called "Full song" everywhere and never changes. With a video it plays here, without one it leads to other apps. A tap in the first moments, before the list of videos is there, leads to other apps too.
- 2026-12-24, full songs in the new look: "Play next" and "Add to queue" moved from a panel to the room of Apple's clip, which is empty while the dock is open. In a build without clips there is no such room, so there the cards grow when the dock opens.
- 2026-12-24, full songs in the new look: the foot of every page says only "Free. No login.": with the third link, Terms, a longer text took a second line, and the page was too long for test 21. That we show no adverts of our own stands on the About page.
- 2026-12-24, full songs in the new look: tried with a pretend Apple and a pretend YouTube, in pictures at 320, 360 and 1280 pixels, light and dark. The browser tests of the player have the numbers 26 to 34b now.
- 2026-12-24, step 8: the build decides by itself if full songs are in: only with a list of videos that is less than 30 days old (`listed` in `vite.config.ts`). So the plain pages never promise what the site cannot do, whichever deploy command the owner uses. The browser tests make their own build with `VITE_FULL=on`.
- 2026-12-24, step 8: YouTube wants playing to be "clearly and unequivocally identifiable as a YouTube action", Apple forbids advertising others next to its covers. Decided: the button on a card says only "Play full song"; the dock, where nothing of Apple's stands, says YouTube.
- 2026-12-24, step 10: assumed: 30 seconds for a skip, 5 seconds for Back, 5 picks at a time. Spotify and YouTube Music do something similar, but nobody has measured what fits here.
- 2026-12-24, step 10: a full song that is heard or passed over changes our picks, but is not sent to our server. The Privacy page need not name it, and `npm run report` does not show it.
- 2026-12-24, step 9: tried by hand with the real YouTube in Chromium at 360 and 1280 pixels: the player comes after the notice, plays, changes to a second song without a new player, and a video that does not exist is told. Not tried: a real phone, an iPhone, playing from India.
- 2026-12-24, step 9: a video that does not exist gives error 150 ("the owner does not allow it"), not 100. So all errors have one text.
- 2026-12-24, step 9: `site/public/_headers` allows YouTube's script and frame even in a build without full songs. Test 26 proves that such a build never calls them.
- 2026-12-24, step 9: while the dock is open the room of Apple's clip and badge stays empty, so that nothing on the page moves when the dock opens or closes.
- 2026-12-24, step 8: not checked: if a lawyer finds the Privacy and Terms pages complete. They hold what section III.A of YouTube's policies asks for, and a unit test keeps that.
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

**Full songs in the new look.** Works: the player, the queue and "Up next" stand in the new street of painted houses, in the colour of the song that plays. One button, "Full song", plays the song here if we know its video, and leads to other apps if not. While a song plays, every card offers "Play next" and "Add to queue". Not checked: real phones. Next: step 11, the list of videos.

**Step 10, the queue.** Works: after a song the next one comes by itself, first the visitor's own, then our picks with their reasons. "Up next" shows them. Back, Next, Repeat and Shuffle work. Tried with a pretend YouTube; the real one comes at the end of step 13. Not checked: real phones. Next: step 11, the list of videos.

**Step 9, the player.** Works: "Play full song" opens YouTube's player at the bottom of the window. It stays in sight, nothing lies over it, and nothing from Apple is beside it. Tried with the real YouTube in a computer's browser. Not checked: real phones and India. Next: step 10, the queue.

**Step 8, rules for full songs.** Works: the rules and the plan for full songs are in `HANDOVER.md`, the research in `docs/WHOLE-SONGS.md`. The site has a Terms page, and a switch for everything from YouTube. Not checked: the legal wording. Next: step 9, the player. Until there is a list of videos the site looks as before.

**Steps 5 to 7, server, launch checks and report.** Works: votes reach the database once, chart songs can be searched and picked, old votes are deleted, About, Privacy, icon, sharing picture, README, the launch check and the report. Not checked: anything on Cloudflare itself. Next: the owner's steps in `docs/OWNER.md`.

**Step 4, Apple and other apps.** Works, with a pretend Apple: covers, clips one at a time and only after a tap, the badge and the words "provided courtesy of iTunes", at most 15 calls a minute, everything else without Apple, the panel with Spotify, YouTube Music and JioSaavn, and a build without clips. Not checked: the real Apple, real phones, whether the links open the apps. Next: step 5, the server.

**Step 3, the cards.** Works: five new songs with exact reasons, Like, Skip, "Go to this song", "Five more", and "Try again" when the next songs do not load. Not checked: a screen reader, real phones. Next: step 4, clips, covers, the badge and the panel for other apps.

**Step 2, search and song.** Works: search in Latin and Hindi letters, the start view with six songs and twelve language lists, a song on screen with its own link, Share, Back and Forward, and "Try again" when the songs do not load. Not checked: real phones, a real share window, a screen reader. Next: step 3, the five cards.

**Step 1, start.** Works: `npm run check` (15 seconds with the installation) and `make -C engine check` (78 seconds, "same numbers as docs/results.json"); a local git repo. Not checked: `npx playwright install`, because a Chromium was already here. Next: step 2, search and the song on screen.
