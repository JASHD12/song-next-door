# search

## Task

You are `search`: the pages Search and List of the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/search, branch app-search, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts and HANDOVER-APP.md sections 2, 4.1, 4.5, 6.1, 7.1, 7.7 and 13 (tests 7, 8, 12, 15, 17) in your worktree, and the website's search-box.tsx, search.ts, lists.ts, list.tsx, address.ts, words.ts and style.css, whose look this is.

Build:
1. src/pages/search.tsx, SearchPage: the box with the keyboard open when it was reached from Home; results 80 ms after a pause in typing: five songs, below them up to three films and three singers, and artist songs; the matching part of a name stands out; `nothingFound` only if all are empty; "Loading songs…" while they open, then the search runs for what was typed meanwhile. Before typing: large buttons for `LANGUAGES`, and the last few things the listener opened from Search in this run of the app (memory only, never stored). A clear button, "Search" on the keyboard opens the first result, the list stays usable with the keyboard open. A late answer never replaces a newer one.
2. src/pages/list.tsx, ListPage: `/list?singer=…`, `/list?film=…&of=…`, `/list?language=…` through `listOf`: the title in a yellow head, how many songs, the songs as SongRow, best known first. A language has thousands of songs: use FlatList so that it opens at once and scrolls smoothly. A list that does not exist says so in one plain sentence with a way on.

Build on src/parts/ (`theme`, `rows`), src/go.ts and useApp(); in tests use `pretendApp` of src/test/pretend.tsx (from `glue`), and once per file the real 12,000 songs.

Tests: 7, 8, 15 and the lists of 12 in section 13; spelling mistakes that the website forgives (`tumhi ho`, `तुम ही हो`); fast typing and deleting; a song opened from Search has from "search", from a list "list"; labels for the screen reader, among them how many results there are.

You own: src/pages/{search,list}.tsx and their tests.

## Messages it got later

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am the agent **`search`**, started by a coordinating agent (its message is my task; it reads only my final report). Verbatim task:

> You are `search`: the pages Search and List of the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/search, branch app-search, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts and HANDOVER-APP.md sections 2, 4.1, 4.5, 6.1, 7.1, 7.7 and 13 (tests 7, 8, 12, 15, 17) in your worktree, and the website's search-box.tsx, search.ts, lists.ts, list.tsx, address.ts, words.ts and style.css, whose look this is.
>
> Build:
> 1. src/pages/search.tsx, SearchPage: the box with the keyboard open when it was reached from Home; results 80 ms after a pause in typing: five songs, below them up to three films and three singers, and artist songs; the matching part of a name stands out; `nothingFound` only if all are empty; "Loading songs…" while they open, then the search runs for what was typed meanwhile. Before typing: large buttons for `LANGUAGES`, and the last few things the listener opened from Search in this run of the app (memory only, never stored). A clear button, "Search" on the keyboard opens the first result, the list stays usable with the keyb

## Its last notes

- `rows` will write "Explicit" itself, so I leave it out of the facts. For the head I make the smallest possible change in `screen.tsx`, as a commit of its own, and tell it in the report.
- There is also a new tool `look.mjs`. First the hand-over of the small change, then I look at that tool.
- It is waiting for one of the three heavy places. I check what holds them and meanwhile adapt the search page to the new frame.
- The machine is loaded (20 agents on 4 cores), so I use the time to fit the page to the new frame.
- I fix one thing I see while reading: artist songs must not show up while the listed songs are still opening, because the five songs would later push them down.
- While the queue moves I write the tests. First the one for Search.
