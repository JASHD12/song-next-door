# wmixes

## Task

You are `wmixes`: "Mixes for you" on the website of Song Next Door, built side by side with about 14 other agents. Worktree /home/user/wt/wmixes, branch web-wmixes, common branch web-build, port 8880, browser test 40. Read /home/user/wt/RULES.md and /home/user/wt/WEB.md first (both binding), then rank.ts, memory.ts, files.ts, words.ts and docs/ML-PLAN.md.

Build:
1. site/src/mixes.ts: `mixes(lib, mine, day): Mix[]`, worked out on the device from likes and lately played songs, nothing sent. Up to six mixes that are clearly different from each other: group the liked songs by what they really share (language, decade, singer; the engine's next lists say which songs belong together), one mix for each group with at least three songs, plus "Something new" with songs whose singers the listener has not liked yet. 30 songs each: mostly our best next songs (`picks` with the group's songs as the visit, NEWEST at a time in turns), a few of the listener's own likes in between, no song twice, no two songs of one singer in a row where it can be avoided, none that they skipped. The same mix all day long, a new one tomorrow (the day is the seed of a small random function of our own; no Math.random). Honest names from the group: "Tamil songs of the 2000s", "Around Arijit Singh". Every song with its reason in the words of `reasonText`.
2. It must be quick on a cheap phone: next lists are files of about 25 KB each, so load at most ten of them for one mix, and only when the mix is opened. The names of the mixes need no file at all.
3. site/src/mix.tsx, `<MixPage page lib own number />` at /?my=mix-1: painted title, one sentence on which likes it comes from, `<PlayAll>`, the songs with reasons, "Keep as a list". With fewer than five likes the page says what is missing.
4. `<Mixes page lib own />`: a row of painted houses for "Your songs" (`wyour` shows it).

Measure and report: for 200 made-up listeners how different the mixes are, how often a mix has fewer than 20 songs, and how long it takes.

Test 40: ten likes give at least two mixes, the same after a reload, others on the next day; nothing is sent; skipped songs stay out.

You own mixes.ts, mix.tsx, e2e/more/mixes.cjs.

## Messages it got later

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am a subagent (`wmixes`), launched by a coordinating agent. The one task message, verbatim:

> You are `wmixes`: "Mixes for you" on the website of Song Next Door, built side by side with about 14 other agents. Worktree /home/user/wt/wmixes, branch web-wmixes, common branch web-build, port 8880, browser test 40. Read /home/user/wt/RULES.md and /home/user/wt/WEB.md first (both binding), then rank.ts, memory.ts, files.ts, words.ts and docs/ML-PLAN.md.
>
> Build:
> 1. site/src/mixes.ts: `mixes(lib, mine, day): Mix[]`, worked out on the device from likes and lately played songs, nothing sent. Up to six mixes that are clearly different from each other: group the liked songs by what they really share (language, decade, singer; the engine's next lists say which songs belong together), one mix for each group with at least three songs, plus "Something new" with songs whose singers the listener has not liked yet. 30 songs each: mostly our best next songs (`picks` with the group's songs as the visit, NEWEST at a time in turns), a few of the listener's own likes in between, no song twice, no two songs of one singer in a row where it can be avoided, none that they skipped. The same mix all day long, a new one tomorrow (the day is the seed of a small random function of our own; no Math.random). 

## Its last notes

- I'll start with the binding files, then the code named in the task.
- wglue has handed over the addresses, views and placeholders. I'll merge the common branch now.
- The common branch has no `Mixes` export yet and `wyour` will want to import it, so I'll hand that stand-in over right away.
- Stand-in is on the common branch. Now a prototype outside the repo, with made-up listeners built on the shipped data, so I can judge grouping rules by results rather than by taste.
- `wmine` is already making `mine.ts` free of page imports for the app, so I can import from it. Now the real module, with names that can't clash in the app's `export *`.
- The module type-checks and the names read honestly. Next I'll look at the songs themselves, especially the thin mix (#21, 16 songs).
