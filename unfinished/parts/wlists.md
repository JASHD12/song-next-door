# wlists

## Task

You are `wlists`: the listeners' own lists (playlists) on the website of Song Next Door, built side by side with about 14 other agents. Worktree /home/user/wt/wlists, branch web-wlists, common branch web-build, port 8840, browser test 36. Read /home/user/wt/RULES.md and /home/user/wt/WEB.md first (both binding).

Build in site/src/own-list.tsx:
1. `<AddToList page own song />` in the panel behind ⋯ (panel.tsx, for every site: on a site without full songs the panel opens from "Full song"): the listener's lists with a tick where the song already is, a tap adds or takes out, "New list" with a name field. It says for a moment what happened, for eyes and for the screen reader. On a site without full songs find the quietest way to reach it from a card without adding a row of buttons.
2. `<OwnListPage page lib own id />` at /?my=list-<id>: the name painted large on a wall, number of songs, `<PlayAll>`, "Share this list" (from `wshare`), the songs as numbered lines. "Edit" switches to a mode with "Up", "Down" and "Remove" for each song, "Rename" and "Delete this list" after a second question. Below the songs `<Suggestions>` (from `wsuggest`). An empty list says how to fill it. A list that does not exist says so with a way on. Songs that we no longer have stay as plain text and can be moved and removed.
3. Names: spaces cut, 80 letters at most, empty becomes "My list", the same name twice gets a number.

Write against `Own` of mine.ts (owner `wmine`); until it is there, `wglue`'s placeholder. The first list asks the question of `<Keep>` like the first Like.

Test 36: make a list from a card, add three songs, sort them, rename, reload (after a yes) and find it all again in the same order; remove and delete keep the reading position; a name with `<b>` in it and a name in Tamil letters show as text; a list with 500 songs opens at once.

You own own-list.tsx, e2e/more/lists.cjs and your part of panel.tsx.

## Messages it got later

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am a subagent launched by a coordinating agent. The one user-role message (the task), verbatim:

> You are `wlists`: the listeners' own lists (playlists) on the website of Song Next Door, built side by side with about 14 other agents. Worktree /home/user/wt/wlists, branch web-wlists, common branch web-build, port 8840, browser test 36. Read /home/user/wt/RULES.md and /home/user/wt/WEB.md first (both binding).
>
> Build in site/src/own-list.tsx:
> 1. `<AddToList page own song />` in the panel behind ⋯ (panel.tsx, for every site: on a site without full songs the panel opens from "Full song"): the listener's lists with a tick where the song already is, a tap adds or takes out, "New list" with a name field. It says for a moment what happened, for eyes and for the screen reader. On a site without full songs find the quietest way to reach it from a card without adding a row of buttons.
> 2. `<OwnListPage page lib own id />` at /?my=list-<id>: the name painted large on a wall, number of songs, `<PlayAll>`, "Share this list" (from `wshare`), the songs as numbered lines. "Edit" switches to a mode with "Up", "Down" and "Remove" for each song, "Rename" and "Delete this list" after a second question. Below the songs `<Suggestions>` (from `wsuggest`). An empty list says how to fill it. A list 

## Its last notes

- `wshare`'s button is just what my task names as the source of "Share this list", so I'll take it and drop my own. First I'll check whether the picture run still reads my files.
- The pictures are finished, so my files are free to change. I'll look at them first.
- The pages look like the rest of the site. Now I'll commit this state, merge the common branch and take `wshare`'s button in place of mine.
- Two details to check: the ticked boxes show plain yellow without a tick mark, and I want to see how the shared style draws them elsewhere.
- That's my mistake: `place-items: center` shrinks the tick mark to nothing. It only belongs on the box with the plus. `wmine` has also handed over the real record, so I'll merge again and read it.
- Two new files from the coordinator have appeared, `REPORTS.md` and `WAVE2.md`. I'll read them before going on, in case they change something for me.
