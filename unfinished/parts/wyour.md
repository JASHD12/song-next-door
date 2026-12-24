# wyour

## Task

You are `wyour`: the page "Your songs" (the library) of the website of Song Next Door, built side by side with about 14 other agents. Worktree /home/user/wt/wyour, branch web-wyour, common branch web-build, port 8830, browser test 35b. Read /home/user/wt/RULES.md and /home/user/wt/WEB.md first (both binding).

Build:
1. site/src/your-songs.tsx, `<YourSongs>` at /?my=songs: a page that feels like the home of a listener: "Liked songs" with their number, "Lately played", the own lists as painted houses in the wall colours with name and number of songs, "New list" with a name field, "Mixes for you" (from `mixes()` of `wmixes`), "Your songs in numbers" (from `wnumbers`), and at the bottom, quiet: "Save a copy" (a file for a new phone), "Bring back a copy", "Delete everything on this device" after a second question. While nothing is there: two warm sentences and ways on (six songs to begin with, the languages), not a grey empty page.
2. site/src/saved-songs.tsx, `<SavedSongs>` for /?my=likes and /?my=lately: newest first, 24 at a time with "More songs", a way to take a song out, a search inside the list by title or singer with the website's `fold` when it has more than 20 songs, `<PlayAll>` above it. A song that we no longer have stays as plain text with "Not in our list any more".
3. On the start view, below everything that is there today, for listeners who have something kept: a short row "Your songs" with the last likes and the way to the page. It appears only after `songs === "open"` and moves nothing.

Write against `Own` of mine.ts (owner `wmine`); until it is there, `wglue`'s placeholder. Texts short and plain.

Test 35b: both pages with 0, 1, 30 and 500 songs; taking out keeps the reading position; copy, delete everything, bring back gives the same; a broken and a foreign file say so; Back and Forward keep the place in the list.

You own your-songs.tsx, saved-songs.tsx, e2e/more/your.cjs and your part at the end of start.tsx.

## Messages it got later

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am agent **`wyour`**, a subagent of a coordinating session (≈50 agents share one machine). The task message, verbatim:

> You are `wyour`: the page "Your songs" (the library) of the website of Song Next Door, built side by side with about 14 other agents. Worktree /home/user/wt/wyour, branch web-wyour, common branch web-build, port 8830, browser test 35b. Read /home/user/wt/RULES.md and /home/user/wt/WEB.md first (both binding).
>
> Build:
> 1. site/src/your-songs.tsx, `<YourSongs>` at /?my=songs: a page that feels like the home of a listener: "Liked songs" with their number, "Lately played", the own lists as painted houses in the wall colours with name and number of songs, "New list" with a name field, "Mixes for you" (from `mixes()` of `wmixes`), "Your songs in numbers" (from `wnumbers`), and at the bottom, quiet: "Save a copy" (a file for a new phone), "Bring back a copy", "Delete everything on this device" after a second question. While nothing is there: two warm sentences and ways on (six songs to begin with, the languages), not a grey empty page.
> 2. site/src/saved-songs.tsx, `<SavedSongs>` for /?my=likes and /?my=lately: newest first, 24 at a time with "More songs", a way to take a song out, a search inside the list by title or singer with the website's `fold` when it has 

## Its last notes

- I'll start with the binding rules and the project's handover.
- wglue is writing the placeholders now. I'll read its work in progress (read only) to fit my design to it.
- The base is there. I'll merge it and read what it provides.
