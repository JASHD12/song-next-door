# amixes

## Task

You are `amixes`: "Mixes for you" in the phone app of Song Next Door (Expo, React Native). About 50 other agents build side by side. Worktree /home/user/wt/amixes, branch app-amixes, common branch app-build. Read /home/user/wt/RULES.md and /home/user/wt/WAVE2.md first (both binding), then /home/user/wt/WEB.md (mixes.ts, mine.ts), app/src/contracts.ts, HANDOVER-APP.md sections 2, 4.6, 6, 7.1, 7.7.

1. First and quickly, because others wait: app/src/taste.ts with `mineOf(store): Mine`, which turns the app's library (likes, history, playlists) into the record that the website's functions take, with a test. Hand it over. Only our own songs count (keys that begin with `a:`).
2. The logic is the website's site/src/mixes.ts, which the agent `wmixes` writes at this moment on web-build. Do not copy or change it; if the app needs something else from it, ask for it in your report or make a small insertion on web-build that keeps its tests green. It must run on Hermes: no `Intl` for sorting, no lookbehind (check with src/check.test.ts how the others do it).
3. src/mixes/shelf.tsx, `<MixShelf />` for Home, after "Next after": a row of large painted tiles that can be swiped, one for each mix, with its honest name. Not there with fewer than five likes. src/mixes/page.tsx, MixPage at the route /mix?number=1: painted head, from which likes it comes, 30 songs as SongRow with their reasons, "Keep as a playlist". A mix is worked out only when it is opened, the lists of next songs come through `songs.next`, and stand-ins are fine without a connection.
4. The same mix all day, a new one tomorrow.

It must feel like a finished music app and look like ours: painted walls. No cover, clip or badge there.

Tests: ten likes give at least two mixes, a restart gives the same, the next day others, skipped songs stay out, no connection from the first start on, "Keep as a playlist" once and twice; labels for the screen reader.

You own app/src/taste.ts, app/src/mixes/**, their route file and tests.

## Messages it got later

none

## Its last notes

- I'll start with the binding rules and the documents.
- Nothing there yet, so I will make the small insertion on `web-build` at once and tell its owner.
- Fast with `--project site`. Now I hand the small change to `web-build` in a commit of its own, built from its tip.
