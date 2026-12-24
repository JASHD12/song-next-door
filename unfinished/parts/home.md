# home

## Task

You are `home`: the pages Home and Welcome of the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/home, branch app-home, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts and HANDOVER-APP.md sections 2, 4.5, 6.1, 6.5, 6.6, 7.1, 7.2, 7.5, 7.6, 7.7 and 13 in your worktree, and the website's start.tsx, start view in app.tsx, words.ts, lists.ts and style.css, whose look this is.

Build:
1. src/pages/home.tsx, HomePage: exactly the order of section 7.1: the search box (a tap opens Search with the keyboard), "Please update the app" when `switches.old`, "Next after *title*" with five songs and their reasons, ArtistShelf, "Best known in *language*" with 12 songs and "All" for each chosen language, "Lately on Apple's India chart" in the chosen languages, "Try one of these" without a visit. It is drawn at once, before the songs are open ("Loading songs…" where they will be, nothing jumps), and scrolls smoothly on a cheap phone: shelves draw only what is near the screen. The five cards carry no Like, Skip, cover, clip or badge, and do not go into `shown`. A tap opens the song with from "home" only for "Next after", otherwise "list". In a test build a line "Self-check" that opens /selfcheck.
2. src/pages/welcome.tsx, WelcomePage: the three questions of section 7.1, one after the other, each with "Skip" or an equal way out: languages from `LANGUAGES` (several), the usual app (UsualApp of src/apple/parts.tsx), the question of section 7.5 (Question). Back leads one question back. At the end `welcome` = "done". With clips not yet built or `site` empty, leave out what makes no sense.

It must feel like a finished, warm app: large painted titles, coloured walls, clear order, not a list of grey boxes.

Build on src/parts/ (`theme`, `rows`), src/apple/parts.tsx and useApp(); in tests use `pretendApp` of src/test/pretend.tsx (from `glue`).

Tests: each state of Home (no songs yet, no visit, a visit, no language chosen, no site, no chart, no player); no call to Apple and no cover, clip or badge on Home; the five cards stay until the newest song changes; Welcome in every order of answers, also "no answer"; the screen reader's labels.

You own: src/pages/{home,welcome}.tsx and their tests.

## Messages it got later

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am the subagent **`home`**, launched by a coordinating agent. The full task, verbatim:

> You are `home`: the pages Home and Welcome of the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/home, branch app-home, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts and HANDOVER-APP.md sections 2, 4.5, 6.1, 6.5, 6.6, 7.1, 7.2, 7.5, 7.6, 7.7 and 13 in your worktree, and the website's start.tsx, start view in app.tsx, words.ts, lists.ts and style.css, whose look this is.
>
> Build:
> 1. src/pages/home.tsx, HomePage: exactly the order of section 7.1: the search box (a tap opens Search with the keyboard), "Please update the app" when `switches.old`, "Next after *title*" with five songs and their reasons, ArtistShelf, "Best known in *language*" with 12 songs and "All" for each chosen language, "Lately on Apple's India chart" in the chosen languages, "Try one of these" without a visit. It is drawn at once, before the songs are open ("Loading songs…" where they will be, nothing jumps), and scrolls smoothly on a cheap phone: shelves draw only what is near the screen. The five cards carry no Like, Skip, cover, clip or badge, and do not go into `shown`. A tap opens the song with f

## Its last notes

- The base is ready. Merging and linking the packages.
- The search agent already settled the way into Search. Let me take that over.
- Good, that is settled. The format of the setting `languages` is not, and Settings and Search need the same names in their own letters. I'll hand over a small shared part for that at once.
- Agents cannot be messaged, so the contracts file is the channel; that is done. Now let me look at what the router and React Native offer here.
- The theme agent's pieces are taking shape. While they finish, I'll set up a way to see my pages: a preview outside the repo (react-native-web in Chrome) in my scratchpad.
- The theme's first version is handed over. Merging it, and reading what the contracts say about it now.
