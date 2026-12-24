# glue

## Task

You are `glue`: you connect the parts of the phone app of Song Next Door (Expo, React Native) that about 20 agents build at the same time. They wait for your first part, so be quick. Worktree /home/user/wt/glue, branch app-glue, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts and HANDOVER-APP.md sections 2, 4.2, 4.5, 4.7, 6, 7.1 and 16 (router.test.tsx, sqlite.ts) in your worktree.

**Part 1, within minutes:** src/app-context.tsx (AppProvider, useApp, useWatch), src/go.ts, src/texts.ts (one exported block for each part, with a marked place: home, welcome, search, list, song, library, playlist, settings, clips, player, panels, words that several use), all layouts and route files of section 4.5 in src/app/ (each only shows its page from src/pages/), src/start.ts (makeApp with the real classes named in contracts.ts), and a small placeholder with the right name, props and types for every component, class and page that contracts.ts names, so that everybody's type check works from the start. Hand over at once, then again after every step.

**Part 2:** src/test/disk.ts, src/test/sqlite.ts with its test (section 16), and src/test/pretend.tsx: `pretendApp(changes)` with the nine made-up songs of site/test/small.ts, plain in-memory versions of every interface in contracts.ts, no network, no sound; plus a small helper that draws a page inside AppProvider for tests. Page agents build on it, so keep it simple and documented in three lines.

**Part 3:** the first start in src/app/_layout.tsx: fonts, `makeApp()`, `songs.open()`, Welcome on the first start (not when a link opened the app: section 7.1), the tab bar with the mini-player above it, light and dark. Home is drawn at once, before the songs are open. src/router.test.tsx: tabs, links, Back, each tab with its own pile of pages. When the real parts arrive on app-build, replace the placeholders in start.ts and repair what does not fit together.

You own: src/app/**, src/app-context.tsx, src/start.ts, src/go.ts, the skeleton of src/texts.ts, src/test/{disk,sqlite,pretend}.*, src/router.test.tsx.

## Messages it got later

none

## Its last notes

- I'll read the rules and contracts first.
- Base is ready. I'll take it over and run the type check.
- That merge brought in a new `answered` in the contracts, and I pushed without checking types again, so the common branch doesn't type check right now. I'm fixing it now.
- The script caught the clash before anything went out. The contracts have moved on, so I'll read the changes and bring my parts in line.
- The scratchpad is shared, so another agent's `handover.sh` seems to have replaced mine. I'll look before I run anything again.
