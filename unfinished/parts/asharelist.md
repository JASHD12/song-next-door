# asharelist

## Task

You are `asharelist`: sharing playlists between the phone app and the website of Song Next Door. About 50 other agents build side by side. Worktree /home/user/wt/asharelist, branch app-asharelist, common branch app-build. Read /home/user/wt/RULES.md and /home/user/wt/WAVE2.md first (both binding), then /home/user/wt/WEB.md (list-link.ts, shared-list.tsx), app/src/contracts.ts, HANDOVER-APP.md sections 2, 4.5 ("Links", "Sharing"), 5, 7.1, 7.7.

1. The logic is the website's site/src/list-link.ts, which `wshare` writes at this moment on web-build: `listLink(list): string` (the address with name and up to 200 songs behind the #) and `readLink(hash)`. Do not copy it. It must run on Hermes; if it uses something that Hermes lacks (`atob`, `TextDecoder` …), settle that with a small insertion on web-build that keeps its tests green.
2. src/share-list.ts and a button "Share" on the playlist page (src/pages/playlist.tsx, owner `library`) and for "Liked songs": the phone's share window with the name and the website's address of the list. Nothing while the site has no address yet (`site` is empty). Artist songs (keys that begin with `o:`) are not in the link, and the listener is told how many were left out.
3. src/pages/shared.tsx, route /shared: what a friend sees when the link opens the app: name, number of songs, the songs as SongRow, "Keep this playlist" (a new playlist; if one of that name exists, a number behind the name), songs that this app does not know are counted. The part behind the # must survive the way through src/app/+native-intent.tsx and src/links.ts (owner `visit`) on both phones, for an app that is closed and one that is open: read in the code of expo-router and React Native how the address arrives, and test it with renderRouter.
4. What comes from outside is checked again in the app: count, numbers, length of the name.

Tests: there and back with 1, 50 and 200 songs in order, names with emoji, Tamil letters and `<`, a cut and a foreign link, keeping twice, a link before the songs are open.

You own app/src/share-list.ts, app/src/pages/shared.tsx, their route file and tests.

## Messages it got later

none

## Its last notes

- The stand-in on `web-build` shows the promised signatures. I'll look at what `wshare` has written so far (read only), and at the app's files that touch my part.
- `wshare` has only just begun. Let me read the app's shell (layouts, route files, test stand-ins) and what `visit`, `library`, `rows` and `glue` are doing in their worktrees right now.
- Now the central question: how a link with a `#` arrives. I'll read expo-router's linking code in the installed version.
- The real store is nearly done. Now `URL` on the phone is `whatwg-url-minimum`, not Node's, so tests must run with that one too. Let me read it, plus what restores a playlist in one go.
- Machine is busy, so I'll batch tests. Let me look at how the phone's `URL` parses the fragment, and what the router does with a second link while the page is already open.
- The registry is reachable and has that old Hermes (0.12). I fetch it into my scratch folder only, never into the repo.
