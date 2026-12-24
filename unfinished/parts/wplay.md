# wplay

## Task

You are `wplay`: "Play all" and "Shuffle" for every list on the website of Song Next Door, built side by side with about 14 other agents. Worktree /home/user/wt/wplay, branch web-wplay, common branch web-build, port 8870, browser test 39. Read /home/user/wt/RULES.md and /home/user/wt/WEB.md first (both binding), then queue.ts, listening.ts, dock.tsx, up-next.tsx, video.ts and sections 7.9 and 7.10 of HANDOVER.md on origin/claude/practical-gauss-g5jlut.

Build:
1. site/src/play-all.tsx, `<PlayAll page rows from? />`: two buttons above a list, "Play all" and "Shuffle". They are there only on a site with full songs, once the list of videos has come, and if at least one song of the list has a video; the room for them is kept free so that nothing moves. How many songs of the list can be played is said in a quiet line if it is not all of them.
2. `page.playAll(rows, shuffled)` and what it needs in listening.ts: only songs with a video, at most 200, in their order or mixed; the notice of the player comes first if it was never answered, and then the whole list plays, not only the first song. The listener's own queue goes on after it, as "Play" does today. After the last song our picks go on only if "keep going" is on. "Repeat: all songs" repeats the list.
3. "Up next" stays quick with 200 songs (draw at most 30 and "Show more"), and says where the songs come from: "From: Hindi songs of the 1990s".
4. In a long list the song that plays is marked in the list ("Playing now", not by colour alone).
5. Two gaps of the queue today, if you confirm them: moving a song down (there is only "Up"), and "Clear" for all songs that the listener added.

Unit tests for the queue. Test 39: play a whole list of a singer, shuffle, notice first, songs without a video are passed over, the page does not move, nothing from Apple while the dock is open, no button on a site without full songs.

You own play-all.tsx, queue.ts, listening.ts, up-next.tsx (with a mark for `wsleep`), e2e/more/play.cjs.

## Messages it got later

none

## Its last notes

- Six new tests fail for the right reasons (they don't exist yet), everything old still passes. Now the queue itself.
- Now `listening.ts`: failing tests first again, including the notice coming before a whole list.
- Queue and player logic pass, and types are clean. Now the page method, the buttons, the plate that says "Playing now", and "Up next".
- Types are clean. Now the styles in my block, and a small script of my own (outside the repo) that builds once and takes pictures with the pretend Apple and YouTube.
- The build is waiting for a free place on the shared machine. Meanwhile I'll write browser test 39, using the kit that `run.cjs` hands over.
- The build is done. The write was refused only because I hadn't opened that stand-in with the read tool; I'll do that, and take the first pictures at the same time.
