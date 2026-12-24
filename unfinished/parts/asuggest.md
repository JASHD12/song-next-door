# asuggest

## Task

You are `asuggest`: suggestions under a playlist and "Singers next door" in the phone app of Song Next Door (Expo, React Native). About 50 other agents build side by side. Worktree /home/user/wt/asuggest, branch app-asuggest, common branch app-build. Read /home/user/wt/RULES.md and /home/user/wt/WAVE2.md first (both binding), then /home/user/wt/WEB.md (suggest.ts), app/src/contracts.ts, HANDOVER-APP.md sections 2, 6.2 to 6.5, 7.1, 7.7.

1. The logic is the website's: site/src/suggest.ts (`wsuggest`: songs that fit a whole list) and site/src/related.ts (`wrelated`: singers and films that belong together), both written at this moment on web-build. Do not copy or change them; a small insertion on web-build is fine if the app needs one, with their tests green. They get their lists of next songs through `songs.next`, so stand-ins count without a connection.
2. src/find/suggest.tsx, `<SuggestedSongs playlist />` below the songs of a playlist (src/pages/playlist.tsx, owner `library`): five songs as SongRow with a reason that names a song in the list, and "Add" with a thumb-sized button. An added song goes to the end of the playlist and a new suggestion takes its place; nothing else moves. "Five others". An empty playlist gets suggestions from the likes, or the best known songs of the chosen languages.
3. src/find/related.tsx, `<RelatedSingers name />` and films in the same way, at the end of the list of a singer or film (src/pages/list.tsx, owner `search`): up to eight painted tiles in a row that can be swiped; a tap opens that list.
4. Work is done only when the listener gets near these parts, and never delays the page itself.

It must feel like a finished music app and look like ours.

Tests: a playlist with three songs of one film gets five fitting suggestions with true reasons; "Add" five times quickly; refused and added songs do not come back; no connection; playlist with 500 songs; singer with one song; labels for the screen reader.

You own app/src/find/{suggest,related}.tsx and their tests.

## Messages it got later

none

## Its last notes

- I'll start with the binding rules and the map of the work.
- `suggest.ts` has just been written. Let me read it.
