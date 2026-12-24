# wsuggest

## Task

You are `wsuggest`: suggestions under a listener's own list on the website of Song Next Door ("Songs that fit this list"), built side by side with about 14 other agents. Worktree /home/user/wt/wsuggest, branch web-wsuggest, common branch web-build, port 8910, browser test 42. Read /home/user/wt/RULES.md and /home/user/wt/WEB.md first (both binding), then rank.ts, memory.ts, files.ts, words.ts, cards.tsx.

Build:
1. site/src/suggest.ts: `suggest(lib, rows, without, luck): Pick[]`: ten songs that fit the whole list, not only its last five: take several draws of up to NEWEST songs spread over the list as visits, add up what `picks` finds, prefer songs that several draws agree on, no more than two of one singer, none that is in the list, none that was refused. The reason names a song that is really in the list. Load at most ten files of next songs, and none again that is there.
2. site/src/suggest.tsx, `<Suggestions page lib own list />`: below the songs of an own list: five at a time, each as a line with its reason and "Add"; an added song moves up into the list and a new suggestion takes its place, nothing else moves, the reading position stays. "Five others". With an empty list: suggestions from the likes, or the best known songs of the listener's languages. While the files load: room kept free; when they cannot be loaded: one plain sentence and "Try again".
3. The same component below "Liked songs" if `wyour` shows it there.

Measure and report with 100 made-up lists of 10 songs each, made from real sessions in check/next.json or from one singer, film or decade: how often a song that you took out of the list beforehand comes back among the ten suggestions, compared with `picks` on the last five songs alone.

Test 42: a list with three songs of one film gets five fitting suggestions with true reasons; "Add" works five times in a row with the keyboard; refused and added songs do not come back; reload keeps the list.

You own suggest.ts, suggest.tsx, e2e/more/suggest.cjs.

## Messages it got later

none

## Its last notes

- I'll start with the two binding documents, then the files named in the task.
- The glue has arrived on the common branch. I'll merge it and look at what it promises while the tuning run finishes in the background.
- The glue gives me `page.painted`, `page.fetched` and the marked places, so I need nothing new in `page.ts`. Next, the tuning result:
- `suggest.ts` will also be used by the phone app (`asuggest`), so it has to stay plain and go over early. `RULES.md` has grown since I read it, so I'll check what changed.
- Now I know the constraints: `suggest.ts` has to be plain logic with distinct export names, because the app re-exports it with `export *`. A few data facts first, about languages and long titles.
- The placeholder has to be read before I replace it. I'll also put the part that remembers what's on the page into the same plain file, so that unit tests can cover it without a browser.
