# wrepair

## Task

You are `wrepair`: you put repairs from an independent review into the player of the website of Song Next Door, while about 20 other agents extend the site. Be quick, because `wplay` (listening.ts, queue.ts, up-next.tsx), `wsleep` (dock.tsx, sheet.tsx, video.ts) and `wglue` (page.ts) work in the same files: many small commits, handed over one by one. Worktree /home/user/wt/wrepair, branch web-wrepair, common branch web-build, port 9060. Read /home/user/wt/RULES.md and /home/user/wt/WEB.md first (both binding), then HANDOVER.md rule 12 and sections 7.9 and 7.10, listening.ts, video.ts, dock.tsx, up-next.tsx, page.ts, site/test/listening.spec.ts, e2e/fake-youtube.cjs.

The reviewer's tried repairs are in /tmp/claude-0/s/631886491561/scratchpad/review/repairs.patch (written for commit 75400ed; the files have changed since, so carry it over by hand). The findings, worst first:
1. A new song starts while the page is hidden (breaks rule 12): in `on()` after waiting for picks, and in video.ts when the page is left before YouTube's script arrives. Also, in `on()`: after closing the dock and opening the same song again, a late answer says "That was the last song."
2. Skip on a card does not take the song out of our picks in the queue: the dock then plays the song that was just skipped.
3. After "That was the last song.", after three failures and with "Repeat: all songs", "Play next" and "Add to queue" say that the song comes, but nothing ever begins.
4. The pause of four seconds after a failure still jumps on when the listener tapped Back and the song now plays; the same with a late error of the video before.
5. "Try again" can stay dead: YouTube's first script declares `YT` at top level (check that against the real script's documentation or text, `https://www.youtube.com/iframe_api`, without calling it from a test), so `delete window.YT` throws.
6. Songs that the listener removed from "Up next" come straight back.
7. The keyboard's focus falls to the page body: "Play next" when that song begins, "Try again", "Keep playing", the first line of "Up next" when the next song begins, and rarely "Up next", then "Smaller", then "Close".
8. Screen readers find "Loading YouTube's player…" while the song plays.
9. The list of videos waits for the search for a chart song.
10. Suspected only: a double tap on "Full song" may agree to the notice unread, because the notice's button can land under the finger. Try it in the browser at 360 pixels with real layout; if it can happen, ignore taps on the notice's buttons for the first 400 milliseconds or so, not only by `event.detail`.

For each: first a test that fails (unit test where the class is enough, otherwise a browser test in e2e/more/wrepair.cjs with numbers 54 and 54b; add the name to the list in run.cjs), then the repair, both in one commit, handed over at once. Simplify the reviewer's code where you can; `git log` shows the style. At the end run 26 to 34b, 3d, 18c and your own.

If the text of section 7.9 or 7.10 has to change (for example "Plays now"), write the new sentence into your report.

## Messages it got later

none

## Its last notes


