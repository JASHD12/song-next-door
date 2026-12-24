# rows

## Task

You are `rows`: rows, tiles, cards and menus of songs in the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/rows, branch app-rows, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts (all of it) and HANDOVER-APP.md sections 2, 7.1, 7.2, 7.3, 7.7, 13 (tests 14, 15) and 16 (sign.tsx) in your worktree, and the website's cards.tsx, song.tsx, sign.ts, wall.ts, words.ts and style.css, whose look this is.

Build in src/parts/, with exactly the names and props of contracts.ts (extend them if a page needs it, and say so): sign.tsx (painted title), tile.tsx (first letter on the colour of the wall, also for Tamil, Telugu, Hindi and titles that begin with a quote or a number), row.tsx (tile, title, `shortFacts`, a filled heart when liked, a menu button; for lists of 1,000 rows it must be cheap to draw), menu.tsx (Like, "Add to playlist", Share if `site` is set; for artist songs also "Play next" and "Add to queue"), add.tsx (the panel with all playlists, a tick where the song already is, "New playlist" with a name field), card.tsx: a whole card of the song page, on a wall of its own colour: painted title, `nextFacts`, the reason from `reasonText` unchanged, Cover, Listen and OpenFull from src/apple/parts.tsx, Like and Skip. What a tap on a card does is section 7.2, line by line: visit, store, votes, the words of `answer`, "Liked" and "Skipped", nothing moves, a vote cannot be taken back. A tap on the front of the card opens the song (`openSong` of src/go.ts with "card"). Cards 2 to 5 look alike in every way, the first one is larger.

Build on the components of `theme` (src/parts/theme.ts, button.tsx, words.tsx, panel.tsx); until they are there, the placeholders of `glue` will do.

Tests: 14 and 15 of section 13; every line of section 7.2 for a card; a card dealt with a stand-in list sends nothing; double taps count once; labels for the screen reader name the song.

You own: src/parts/{sign,tile,row,menu,add,card}.tsx and their tests.

## Messages it got later

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am a subagent named **`rows`**, launched by a coordinator (nobody can answer questions). The task, verbatim:

> You are `rows`: rows, tiles, cards and menus of songs in the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/rows, branch app-rows, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts (all of it) and HANDOVER-APP.md sections 2, 7.1, 7.2, 7.3, 7.7, 13 (tests 14, 15) and 16 (sign.tsx) in your worktree, and the website's cards.tsx, song.tsx, sign.ts, wall.ts, words.ts and style.css, whose look this is.
>
> Build in src/parts/, with exactly the names and props of contracts.ts (extend them if a page needs it, and say so): sign.tsx (painted title), tile.tsx (first letter on the colour of the wall, also for Tamil, Telugu, Hindi and titles that begin with a quote or a number), row.tsx (tile, title, `shortFacts`, a filled heart when liked, a menu button; for lists of 1,000 rows it must be cheap to draw), menu.tsx (Like, "Add to playlist", Share if `site` is set; for artist songs also "Play next" and "Add to queue"), add.tsx (the panel with all playlists, a tick where the song already is, "New playlist" with a name field), card.tsx: a whole card of the song page, on 

## Its last notes

- The theme has taken `says` in, and brings `GAP`, `PAD`, `GROW` and `mix`. Let me read the Apple parts in progress, then merge.
- RULES.md has changed since I read it, and it's binding, so I'll read it again.
- The new paragraph tells me to use the fast type checker, and `git grep` instead of searching through node_modules. Understood. Let me see who else is at work now, since that touches my parts.
- The real theme is on the common branch now, so I can write against it. First the painted title and the tile.
- The queue for heavy work is full right now, so I'll write first and test when a place is free.
- The machine is at its limit, so I'll use the waiting time to write. A look back at the contract for the parts that a card talks to:
