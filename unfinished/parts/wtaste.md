# wtaste

## Task

You are `wtaste`: a quick start for new listeners on the website of Song Next Door: "Start with singers you like". About 50 other agents build side by side. Worktree /home/user/wt/wtaste, branch web-wtaste, common branch web-build, port 9020, browser test 50. Read /home/user/wt/RULES.md, /home/user/wt/WEB.md and /home/user/wt/WAVE2.md first (all binding), then start.tsx, lists.ts, rank.ts, memory.ts, mine.ts, HANDOVER.md sections 1, 2, 7.

1. The page /?my=taste (add the word to `My` in address.ts and the page in app.tsx by small insertions). Step one: languages, several, as on the start view. Step two: about 24 painted houses with the names of singers who are best known in those languages, from several decades, men and women, tap to choose up to five; "Show others" brings 24 more. Step three: a mix of 30 songs from the chosen singers and what fits them (site/src/taste.ts: plain functions, seeds are the best known songs of each singer, then `picks` in turns, no two songs of one singer in a row, a true reason for each), with `<PlayAll>`, "Keep as a list", and "Like" on songs so that mixes and suggestions know the listener from then on.
2. Nothing is stored before the listener says yes (question of `<Keep>`), nothing is sent. A reload in the middle begins anew. Back leads one step back.
3. The way there: one quiet line on the start view below the languages (drawn by the build too, so the page equals the first render), and on "Your songs" while it is empty (owner `wyour`).
4. Skip is possible in each step, and the page works with one language and no singer.

It must feel light and inviting: large painted names, one question at a time.

Unit tests for taste.ts with the real list. Test 50: Tamil and two singers lead to 30 songs with true reasons, mostly Tamil; keyboard only; Back; keep as a list; nothing in localStorage before a yes.

You own taste.ts, taste.tsx, e2e/more/wtaste.cjs (add its name to the list in run.cjs).

## Messages it got later

none

## Its last notes

- I'll start by reading the binding docs and the named source files.
