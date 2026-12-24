# wmine

## Task

You are `wmine`: what a listener keeps on their own device on the website of Song Next Door, built side by side with about 14 other agents who build on your file mine.ts. So hand over a first complete version of it within minutes. Worktree /home/user/wt/wmine, branch web-wmine, common branch web-build, port 8820, browser test 35. Read /home/user/wt/RULES.md and /home/user/wt/WEB.md first (both binding).

Build:
1. site/src/mine.ts: `Own`, `saved`, `rowsOf` exactly as in WEB.md. One record; checks every field when it reads (types, lengths: titles 200 letters, list names 80, 2,000 likes, 100 lists with 500 songs, 200 lately); an old record of today's version (agreed, keep, small) is taken over; another tab's change is merged, not overwritten; a full or forbidden store does not break the page. `Listening` uses the same record: change its constructor and the tests with it.
2. site/src/keep.tsx: the question, asked once at the first Like, list or other thing worth keeping: "Keep this on your phone?" with two buttons that look the same, and one sentence: it stays in this browser, never reaches us, and can be deleted under "Your songs". It does not cover the player, does not move the page, and the tap that caused it counts at once either way.
3. Like on a card and a new Like for the song on screen (site/src/cards.tsx, song.tsx): a like is also kept, can be taken back at the top and in "Your songs", while the vote on a card stays as it is today. Songs already liked show it when they come on a card. Songs opened by a tap and songs played in full go into `lately`.
4. `file()`, `restore()` and `forget()` with every wrong kind of file in the unit tests.
5. site/privacy.html: what is kept on the device, when, and how to delete it, in the plain words of that page; docs stay to the coordinator.

Test 35: a like survives a reload only after a yes; nothing is in localStorage before the answer or after a no (except what the notice of the player keeps today); two tabs; a private window without a store; "Delete everything" leaves nothing.

You own mine.ts, keep.tsx, e2e/more/mine.cjs, and the Like parts of cards.tsx and song.tsx.

## Messages it got later

none

## Its last notes

- 46 of 47 pass. The one failure is my own miscount: song 2 was already liked there, so nine songs come in, not ten. I correct that and hand over the logic right away, since others are waiting for it.
- The clash is in my own file, so my version counts. First I look at what the others changed in the stand-in, so that nothing they rely on gets lost.
- The only outside change in it is the `saved` line, which I already have. I take my version, check, and hand over.
- Somebody was faster. I merge again, and since this will happen often with 20 agents, I put the hand-over steps in a small script in my scratchpad: merge, types, my unit tests, push.
- The logic is on the common branch. Two neighbours build on details that I should name; then on to the question and the Like.
- Now the pieces on screen: the question, the Like for the song on screen, and "Liked" on cards.
