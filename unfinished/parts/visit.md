# visit

## Task

You are `visit`: the visit (what the picks are based on), links from outside and sharing in the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/visit, branch app-visit, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts (Visit, From, Dealt, Songs, Store) and HANDOVER-APP.md sections 2, 4.1, 4.5 ("Links", "Sharing"), 6.6, 7.2, 13 and 16 (links.ts, +native-intent.tsx, links.test.tsx) in your worktree, and the website's memory.ts, page.ts, address.ts, share.ts and their tests.

Build:
1. src/visit.ts: `PhoneVisit implements Visit` (constructor takes songs, store, now, random, uuid). Everything in section 6.6: the five newest count; a new visit after four hours without a tap, except from "card" and "home"; saved in the setting `visit` and there again after a restart; `skipped` only of this run; `shown` with the skips of the past 30 days, emptied for a new visit and once more when fewer than five cards come; Home's five cards without `shown`; `sid` new at every start and with every new visit, never stored; `Dealt.real` false if a list behind the cards was a stand-in; rows translated when `songs` changes over to a newer list. A late answer of an earlier deal never replaces a newer one. `liked` and `skipped` also tell the store.
2. src/links.ts and src/app/+native-intent.tsx (section 16): every address of the website leads to the right page of the app or, for /about, /privacy and unknown ones, to the browser. No endless circle between app and browser.
3. src/share.ts: shares `site` with `songPage(title, id)`, for chart songs `songLink(id)`, nothing while `site` is empty; artist songs share title and artist.

Tests: 12 (logic), 13 and the links of section 13, with the nine made-up songs of site/test/small.ts and, once per file, the real list. Fifty times "Five more" still gives cards.

You own: src/visit.ts, src/links.ts, src/share.ts, src/app/+native-intent.tsx and their tests.

## Messages it got later

none

## Its last notes

- The base is ready, so I'll take it over as the rules say.
- Names like `100% Love`, `#A$Hi$#` and `How Are You? …` do exist in the data, so links to them have to survive the router's own decoding. I'll check how this version decodes parameters.
- Now I've seen the placeholders, so I'll replace the visit's.
- Next, the tests. I'll time glue's stand-ins first, and check which `URL` the test environment uses, because phones have a smaller implementation.
- The machine is heavily shared, and jest prints only a summary here. I'll write the probe's result to a file instead.
- Tests run with the phone's own `URL` (`whatwg-url-minimum`), so link tests will cover what phones do. Next come the visit's tests.
