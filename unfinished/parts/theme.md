# theme

## Task

You are `theme`: the look of the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents who use your components. Worktree /home/user/wt/theme, branch app-theme, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts (the block "Components of src/parts/" and Theme) and HANDOVER-APP.md sections 2, 7.1, 7.7 and 13 (tests 14, 15, 18) in your worktree, HANDOVER.md section 7.7, and site/src/style.css, wall.ts and sign.ts of the website, whose look this is: a street of painted houses, warm walls, large painted titles, yellow only for the app's own voice.

Build in src/parts/: theme.ts, paint.ts, words.tsx, button.tsx, icon.tsx, screen.tsx, panel.tsx, with exactly the names and props of contracts.ts (extend them if a page needs it, and say so). Colours from the table of section 7.7 for light and dark, following the phone. Every target at least 48 by 48, a label and a role for the screen reader, a clear mark for the pressed, chosen and switched-off state, not by colour alone. Text grows with the phone's setting up to twice the size, and nothing is cut at a width of 360. Screen: safe areas, a head in yellow or plain, a back button, scrolling, the keyboard does not cover a field. Panel covers the whole screen, takes the screen reader into it and gives it back, and Android's Back closes it. Icons: heart, heart filled, search, back, more, up, down, close, play, pause, next, previous, shuffle, repeat, repeat one, timer, share, gear, plus, check, drawn by us with plain views so that no new package is needed.

It must look like a finished, well made app, not like a form. Hand over a first version of all files within minutes, because the pages wait for them, then refine.

Tests: the colours equal those in site/src/style.css; contrast of every text and button colour at least 4.5 to 1 (3 to 1 for large painted titles) in light and dark, worked out by a function; `wallsOf` keeps a song's colour, gives songs of one film the same and two others on a page never the same; sizes and labels of buttons.

You own: src/parts/{theme.ts,paint.ts,words.tsx,button.tsx,icon.tsx,screen.tsx,panel.tsx} and their tests.

## Messages it got later

[Image: original 720x3264, displayed at 568x2576. Multiply coordinates by 1.27 to map to original image.]

[Image: original 720x3264, displayed at 568x2576. Multiply coordinates by 1.27 to map to original image.]

[Image: original 1860x2448, displayed at 1680x2211. Multiply coordinates by 1.11 to map to original image.]

[Image: original 1860x4548, displayed at 1054x2576. Multiply coordinates by 1.76 to map to original image.]

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am the subagent **`theme`**: the look of the phone app "Song Next Door" (Expo / React Native), built side by side with about 20+ other agents who use my components. Worktree `/home/user/wt/theme`, branch `app-theme`, common branch `app-build`. `/home/user/wt/RULES.md` is binding. (Full text of the task in section 6.)

I own **only** `app/src/parts/{theme.ts,paint.ts,words.tsx,button.tsx,icon.tsx,screen.tsx,panel.tsx}` **and their tests**. The names and props come from `app/src/contracts.ts` (block "Components of src/parts/" and `Theme`), which I may extend with small changes, handed over at once in a commit of their own and named in my report.

Wanted: colours of HANDOVER-APP.md section 7.7 for light and dark, following the phone; every target ≥ 48×48 with label and role; a clear mark for pressed, chosen and switched-off, not by colour alone; text grows with the phone's setting up to 2×, nothing cut at width 360; Screen (safe areas, yellow or plain head, back button, scrolling, keyboard never covers a field); Panel (whole screen, takes the screen reader in and gives it back, Android's Back closes it); icons drawn with plain views. "It must look like a finished, well made app, not like a form." First version quickly (**done and handed over**), then refine (**in progress**), plus te

## Its last notes

- Already close to a finished look. Let me check it with text at twice the size, where problems show.
- At twice the size the fixed head eats most of a list page, and words in the narrow buttons break in the middle. Before choosing the fix, I'll check how the page agents use these parts right now.
- Now I know what to change. Checking how two neighbours built on the first version, so my changes stay compatible:
- The first version is out and the neighbours use it. Next come the refinements, starting from the newest common state.
- The rules gained a section on saving the machine. Checking whether anything else in the shared folder concerns my part:
- Re-reading the binding sections of the plan once more, so that the refinement stays inside them:
