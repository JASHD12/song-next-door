# library

## Task

You are `library`: the Library with liked songs, playlists and history in the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/library, branch app-library, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts and HANDOVER-APP.md sections 2, 4.5, 5, 7.1, 7.2, 7.7, 8.1 ("Queue") and 13 (tests 19, 20, 23, 24, 40, 41) in your worktree.

Build in src/pages/:
1. library.tsx, LibraryPage: "Liked songs" with their number, the playlists, "History", a wheel at the top to Settings, "New playlist". Friendly words and a way on while it is empty.
2. liked.tsx, LikedPage, and history.tsx, HistoryPage: rows, newest first, "Clear history" after a second question.
3. playlist.tsx, PlaylistPage: name, number of songs, rename, delete after a second question, take songs out, sort them. Sorting must work with a thumb and with a screen reader: "Up" and "Down" for each song in a mode "Edit", no new package for dragging. Songs that have left our list stay readable, can be moved and deleted, and open their page. "Play" and "Shuffle" at the top only if the player is on and the list holds artist songs: in a mixed list only those are played.
4. Search inside a long list (liked songs, a playlist) by title, film or singer, with the website's `fold`.

Everything through `useApp().store`; pages follow changes by useWatch. Lists of 1,000 songs open at once and scroll smoothly (FlatList). No cover, clip or badge anywhere here, and no call to Apple.

It must feel like a finished music app and look like ours: painted walls and tiles, clear order. Build on src/parts/ (`theme`, `rows`) and src/go.ts; in tests use `pretendApp` of src/test/pretend.tsx (from `glue`), and once the real store on the SQLite stand-in.

Tests: 20, 23, 24, 40 and 41 of section 13 as far as they concern these pages; names with quotes, 300 letters, only spaces, the same name twice; deleting a playlist keeps its songs in other lists; two quick taps on "Up"; labels for the screen reader.

You own: src/pages/{library,liked,history,playlist}.tsx and their tests.

## Messages it got later

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am a **subagent** named `library`. The coordinator's task (the only user message, verbatim):

> You are `library`: the Library with liked songs, playlists and history in the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/library, branch app-library, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts and HANDOVER-APP.md sections 2, 4.5, 5, 7.1, 7.2, 7.7, 8.1 ("Queue") and 13 (tests 19, 20, 23, 24, 40, 41) in your worktree.
>
> Build in src/pages/:
> 1. library.tsx, LibraryPage: "Liked songs" with their number, the playlists, "History", a wheel at the top to Settings, "New playlist". Friendly words and a way on while it is empty.
> 2. liked.tsx, LikedPage, and history.tsx, HistoryPage: rows, newest first, "Clear history" after a second question.
> 3. playlist.tsx, PlaylistPage: name, number of songs, rename, delete after a second question, take songs out, sort them. Sorting must work with a thumb and with a screen reader: "Up" and "Down" for each song in a mode "Edit", no new package for dragging. Songs that have left our list stay readable, can be moved and deleted, and open their page. "Play" and "Shuffle" at the top only if the player is on and the list holds arti

## Its last notes

- The common branch also brought in new handover texts. I check whether something in my sections has changed.
- The parts' real interfaces are clear now. I write my texts first, then the shared piece of my four pages.
- Now the shared piece of my pages.
- Confirmed in the source: inside a panel, `autoFocus` comes too early on Android, so the keyboard would stay closed. I focus the field a moment later instead. Now the rest of the playlist page.
- While the type check waits for its turn, I write the tests. First the shared logic and the list pages.
- While the type check waits its turn, I'll write the tests for the other three pages.
