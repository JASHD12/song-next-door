# wrelated

## Task

You are `wrelated`: "Singers next door" on the website of Song Next Door: which singers and films belong together. About 50 other agents build side by side, and the phone app will use your logic too. Worktree /home/user/wt/wrelated, branch web-wrelated, common branch web-build, port 9010, browser test 49. Read /home/user/wt/RULES.md, /home/user/wt/WEB.md and /home/user/wt/WAVE2.md first (all binding), then lists.ts, list.tsx, rank.ts, library.ts, files.ts, clues.ts, words.ts and HANDOVER.md section 6.

1. site/src/related.ts, plain functions without network, that also run on Hermes (no `Intl` sorting, no lookbehind): `seedsOf(lib, what): number[]` gives at most eight rows whose lists of next songs are worth loading (the best known songs of the singer or film), and `related(lib, what): { name: string; songs: number; because: string }[]`: up to eight singers (for a film: films) that come up most in those lists, weighed so that a singer who is famous everywhere does not win everywhere (count against how often they come up in general), never the seed itself, spellings of one name only once. If the lists cannot be loaded: from the songs' clues alone (sung together, same films).
2. site/src/related.tsx: at the end of the list of a singer or a film a section "Singers next door" or "Films next door": painted houses with name and number of songs, each leading to its list. Its files are loaded only when the listener gets near the end of the list (IntersectionObserver, and a plain way for browsers without), room kept free, nothing above moves. On the page of a song: a quiet line under the singers' list links only if it really helps; decide by eye.
3. Measure and report: for the 100 singers with most songs, how many of the eight share language and at least one film or a duet with the seed, and 20 examples for people to judge (do not claim more than that on the page).

Test 49: Arijit Singh leads to eight singers and on from there and Back to the same place; a singer with one song; no connection.

You own related.ts, related.tsx, e2e/more/wrelated.cjs (add its name to the list in run.cjs).

## Messages it got later

none

## Its last notes

- I'll start with the binding documents, as told.
