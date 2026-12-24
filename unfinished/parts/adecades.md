# adecades

## Task

You are `adecades`: decades and chart lists in the phone app of Song Next Door (Expo, React Native). About 50 other agents build side by side. Worktree /home/user/wt/adecades, branch app-adecades, common branch app-build. Read /home/user/wt/RULES.md and /home/user/wt/WAVE2.md first (both binding), then /home/user/wt/WEB.md (addresses, views), app/src/contracts.ts, HANDOVER-APP.md sections 2, 4.1, 4.5, 6.4, 7.1, 7.7.

1. The logic is the website's site/src/lists.ts and address.ts, which `wdecades` and `wglue` extend at this moment on web-build (`bestList(code, decade)`, `chartList`, `listOf`). Do not copy it.
2. The page List of the app (src/pages/list.tsx, owner `search`) also opens /list?best=hi-1990 and /list?chart=india, by small insertions: titles such as "Hindi songs of the 1990s", at the top of a language's list a row of its decades, at a decade the ones beside it. The chart list grows while songs come (20 at a time) without moving what is there.
3. src/find/decades.tsx, `<Decades />`: "Go back in time": for the chosen languages the decades as painted doors in a row that can be swiped; on Home below "Best known in", and in Search before typing below the languages. src/find/chart.tsx: the way from Home's shelf "Lately on Apple's India chart" to the full list.
4. The links of the website open in the app: /?best=hi-1990 and /?chart=india (src/links.ts, owner `visit`, small insertion).

It must feel like a finished music app and look like ours. Lists of thousands of songs open at once.

Tests: every language and decade with at least 20 songs has its list, order by how well known, no language chosen, a decade that does not exist, the links, Back; labels for the screen reader.

You own app/src/find/{decades,chart}.tsx and their tests.

## Messages it got later

none

## Its last notes

- I'll start with the binding documents.
