# wresume

## Task

You are `wresume`: "Go on where you stopped" on the website of Song Next Door. About 50 other agents build side by side. Worktree /home/user/wt/wresume, branch web-wresume, common branch web-build, port 9030, browser test 51. Read /home/user/wt/RULES.md, /home/user/wt/WEB.md and /home/user/wt/WAVE2.md first (all binding), then page.ts, listening.ts, queue.ts, memory.ts, mine.ts, start.tsx, dock.tsx and sections 7.9 and 7.10 of HANDOVER.md, rule 12 above all.

1. For listeners who said yes to keeping things (`may` is "yes"): the queue (the listener's own songs and where it stands), repeat, and the visit (the last five songs that the picks are based on) are kept on the device, together with when. Written rarely (on a change, at most once in two seconds, and when the page is hidden). Pure functions in site/src/going-on.ts that read, check and write that part of the record (mine.ts belongs to `wmine`: a small insertion there); wrong or old data (older than 14 days) is dropped; songs are kept by their Apple numbers with title and singer as text.
2. On the next visit the start view shows, below what is there today and only after `songs === "open"`, so that nothing moves: "Go on with Tum Hi Ho", and on a site with full songs, once the list of videos is there, "and 6 more songs" with a button that opens the dock with the whole queue. Never a player by itself: YouTube's player comes only after a tap, and the notice comes first if it was never answered. "Not now" takes the line away until something new is kept.
3. On a song page after a reload: the next five are based on the visit as it was, not only on the song on screen; the first card that the build has drawn stays the best pick for the song alone, as today (see `early` in page.ts and test 3d): find out if both fit together, and leave this point out if they do not, with the reason in your report.
4. Listeners who said no or were never asked notice no difference. "Delete everything on this device" takes this part along.

Unit tests with broken, old and foreign data. Test 51: a queue of five songs, song three plays, reload, one tap, the dock opens with the right song and order; without a yes nothing is kept; no call to YouTube before the tap.

You own going-on.ts, going-on.tsx, e2e/more/wresume.cjs (add its name to the list in run.cjs).

## Messages it got later

none

## Its last notes

- I'll start with the binding documents, then the source files.
- Now the browser test kit, the existing tests and the remaining source that I build on.
