# clipparts

## Task

You are `clipparts`: the components around Apple's cover, clip and badge, "Open the full song" and the question about likes in the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/clipparts, branch app-clipparts, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts (Switches, Clips, the components of src/apple/parts.tsx) and HANDOVER-APP.md sections 2, 7.1, 7.3, 7.5, 7.6, 7.7 and 13 (tests 24 to 32) in your worktree, HANDOVER.md sections 7.5 and 7.6, and the website's apple-parts.tsx, panel.tsx, apps.ts and style.css. Apple's rules are the strictest of the project: read section 2 twice.

Build src/apple/parts.tsx (split it into files if it grows, and export all from there) with exactly the names and props of contracts.ts:
- Cover: `expo-image` with `cachePolicy="none"`, first the picture at 264 pixels, Apple's own address if that one fails, its room kept free so that nothing moves; nothing at all without a good badge link.
- Listen: "Hear a clip" and "Stop", the state "loading", the badge (the exact file, at least 30 high with room around it, label "Listen on Apple Music", opens the link), "provided courtesy of iTunes". Room kept free while Apple has not answered; gone without a word if it has nothing. Decide between `expo-image` and `react-native-svg` for the badge file; no new package if `expo-image` can draw it.
- OpenFull: one tap with a usual app, otherwise the panel over the whole screen with names in plain text and "Remember my choice"; it stops the clip; it names no service on the page itself. `ONE_TAP = false` always opens the panel. For songs that have left our list it works too.
- Question: the exact words of section 7.5, two buttons that look the same, nothing chosen beforehand; stores `send`.
- UsualApp: the choice of Welcome and Settings.

The logic behind it (which clip plays, links, switch) comes from src/apple/{switches,clips,apps}.ts of the agent `clips`; use it only through useApp() and the functions of apps.ts. Buttons and panel come from src/parts/ of `theme`.

Tests: 24 (these components draw nothing with clips off), 25 to 27, 29 and 31 of section 13: wherever a cover or clip is, badge, link and courtesy line are in the same card; no other service is named beside them; the panel covers everything; every cover has `cachePolicy="none"`.

You own: src/apple/parts.tsx, files that you split off from it, and their tests.

## Messages it got later

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am the subagent **`clipparts`**, launched by a coordinating agent (session `main`). The task, verbatim:

> You are `clipparts`: the components around Apple's cover, clip and badge, "Open the full song" and the question about likes in the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/clipparts, branch app-clipparts, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts (Switches, Clips, the components of src/apple/parts.tsx) and HANDOVER-APP.md sections 2, 7.1, 7.3, 7.5, 7.6, 7.7 and 13 (tests 24 to 32) in your worktree, HANDOVER.md sections 7.5 and 7.6, and the website's apple-parts.tsx, panel.tsx, apps.ts and style.css. Apple's rules are the strictest of the project: read section 2 twice.
>
> Build src/apple/parts.tsx (split it into files if it grows, and export all from there) with exactly the names and props of contracts.ts:
> - Cover: `expo-image` with `cachePolicy="none"`, first the picture at 264 pixels, Apple's own address if that one fails, its room kept free so that nothing moves; nothing at all without a good badge link.
> - Listen: "Hear a clip" and "Stop", the state "loading", the badge (the exact file, at least 30 high with room around it, label "Listen 

## Its last notes

- The badge's bytes are already compared there, so my test only needs its shape. Next `full.test.tsx`, `question.test.tsx` and the source scan.
- Two small type slips. I'll fix them, take my old trial out of the queue and queue the real tests.
- Maven Central answers 429 for the large file, because many agents share this address. I'll fetch it slowly in the background with pauses, into empty folders of its own.
- The mirror answers unevenly (404 where it was 200 a minute ago), so the loop will keep trying. Meanwhile I'll look at how `weblook` draws components in a browser, to see my own at 360 dp.
- `theme` has a quick look with esbuild and react-native-web. I'll reuse that approach in a folder of my own.
- I'll make a small look of my own outside the repo: my real components on a pretend app in a 360-wide window, by day, by night and with text twice the size.
