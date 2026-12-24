# songpage

## Task

You are `songpage`: the page of a song, the heart of the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/songpage, branch app-songpage, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts and HANDOVER-APP.md sections 2, 4.5, 6.2 to 6.6, 7.1 to 7.4, 7.6, 7.7 and 13 in your worktree, and the website's page.ts, song.tsx, cards.tsx, apple-parts.tsx, words.ts, lists.ts and style.css, whose look this is.

Build src/pages/song.tsx, SongPage: reads `id` and `from`. On a wall of the song's colour: painted title, film, singers, year, language, "Explicit"; cover, clip and badge through Cover and Listen; OpenFull, Like (a heart that a second tap empties), "Add to playlist", Share if `site` is set. Film and singers lead to their lists where `moreOf` has an address, the language always. Below: five SongCards from `visit.deal()` and "Five more" in yellow.
- The wall colours of the song and its cards come from one call of `wallsOf` for the page.
- The songs may still be opening, or the song may be a chart song that comes late: `songs.wait(id)`, room for the cards kept free, at most three seconds, then "We don't have this song any more." with a way on.
- A song that has left our list but is in the library: the page from `store.find`, as section 7.1 says, without cards and clip.
- `visit.opened(row, from)` once per opening, `store.heard` once. Back shows the earlier page exactly as it was left: same cards, same place, same votes, and does not change the visit; "Five more" on it first calls `opened(row, "card")`.
- Only the page in sight calls `clips.want`, for its song and its cards, and `switches.ask()`. When it loses sight, its clip stops.
- The taps at the top follow section 7.2: no votes from there.
- After `songs` changed over to a newer list the page stays on its song.

It must feel like a finished music app: the title large, the cards inviting, nothing jumps when late parts come.

Build on src/parts/ (`theme`, `rows`), src/apple/parts.tsx, src/go.ts and useApp(); in tests use `pretendApp` of src/test/pretend.tsx (from `glue`).

Tests: 10, 11, 12, 14, 15, 17, 20 and 28 of section 13 as far as they concern this page, each line of 7.2 for the top of the page, Back after three songs, quick double taps, leaving before the cards came.

You own: src/pages/song.tsx, files that you split off from it, and their tests.

## Messages it got later

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am the subagent **`songpage`**. The launching agent's (coordinator's) message, verbatim, is my task:

> You are `songpage`: the page of a song, the heart of the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/songpage, branch app-songpage, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts and HANDOVER-APP.md sections 2, 4.5, 6.2 to 6.6, 7.1 to 7.4, 7.6, 7.7 and 13 in your worktree, and the website's page.ts, song.tsx, cards.tsx, apple-parts.tsx, words.ts, lists.ts and style.css, whose look this is.
>
> Build src/pages/song.tsx, SongPage: reads `id` and `from`. On a wall of the song's colour: painted title, film, singers, year, language, "Explicit"; cover, clip and badge through Cover and Listen; OpenFull, Like (a heart that a second tap empties), "Add to playlist", Share if `site` is set. Film and singers lead to their lists where `moreOf` has an address, the language always. Below: five SongCards from `visit.deal()` and "Five more" in yellow.
> - The wall colours of the song and its cards come from one call of `wallsOf` for the page.
> - The songs may still be opening, or the song may be a chart song that comes late: `songs.wait(id)`, room for the cards kept free,

## Its last notes

- RULES.md has been changed since I read it, and it is binding, so I read it again in full.
- `Sign` has no `ROOM` yet, so I use the website's number until it arrives. A tool for pictures of pages came with the merge; I look at that and at what else is new.
- Glue has just finished new ways between the pages (`useHere`). I take them over and read `go.ts` again.
- Two files were written, three were refused, because I have to read the existing ones first. I read those and write them again.
- They are unchanged since I wrote them. Now the new versions.
- React Native's types name these things differently now. I look up the right names in its index file.
