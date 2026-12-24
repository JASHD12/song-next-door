# wspeed

## Task

You are `wspeed`: you keep the website of Song Next Door small and quick while about 20 other agents add playlists, mixes, radio and more to it. Worktree /home/user/wt/wspeed, branch web-wspeed, common branch web-build, port 9050, browser test 53. Read /home/user/wt/RULES.md, /home/user/wt/WEB.md and /home/user/wt/WAVE2.md first (all binding), then vite.config.ts, app.tsx, main.tsx, page.ts, files.ts, tests 3d, 19, 19b, 21, 21b in e2e/run.cjs, and what HANDOVER.md says about sizes, speed and cheap phones.

1. **Load the listener's own pages only when they are opened**, first and quickly, because everybody adds to app.tsx: one file site/src/own-pages.tsx gathers YourSongs, SavedSongs, OwnListPage, SharedList, MixPage, Numbers and the pages of WAVE2.md, and app.tsx loads it with `import()`. While it comes: "One moment…" at the place of the page, a failed load offers "Try again", and a page left open over a new version of the site (old file gone, 404) loads itself anew once. Up next, the dock and the search stay in the first script as long as the budget holds. Agree with `wglue` through small commits.
2. Measure at every bigger merge on web-build: size of the first script and style sheet (packed), of the first view, of each later file; time until a song page can be used with a 4 times slower processor and a slow mobile network (Playwright's CDP settings), time for typing a letter in the search, for opening a list of 500 songs, memory after an hour of songs in the pretend player. Compare with commit 75400ed, find what grew without need, and repair it in the owner's file with small commits.
3. The build: 12,000 pages. Time and memory now and before; the Worker's limit is 20,000 files (docs/SOURCES.md) and Cloudflare builds in 20 minutes.
4. Preloading: when the listener touches or points at a link to a song, its file of next songs may already be fetched, once, if the connection is not in saving mode. Only if it measurably helps and tests stay green.

Test 53: the first view loads none of the own pages' code; opening "Your songs" loads it once; a failed load can be repeated; budgets as fixed numbers in the test (today's first view plus at most 15 percent, and never above 200 KB).

Report the table of numbers before and after. You own own-pages.tsx, e2e/more/wspeed.cjs and the size limits. Stay until the other web-w* branches are merged or quiet for twenty minutes.

## Messages it got later

none

## Its last notes

- I'll start with the binding rules and the code they refer to.
- Now the project documents and the state of my worktree.
- Now the code itself.
- `wglue` already prepared `own-pages.tsx` and marks for me. Let me see exactly what is there now.
- I know the ground now. First, facts I need for step 1: what the build puts where, and how this Chromium treats a repeated `import()` after a failure.
- This Chromium asks the network again after a failure. Older ones that we support (Chrome 111, Safari 16.4) may not. Let me check that fact, because "Try again" has to work there too.
