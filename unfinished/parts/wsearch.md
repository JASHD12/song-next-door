# wsearch

## Task

You are `wsearch`: the search of the website of Song Next Door, built side by side with about 14 other agents. Worktree /home/user/wt/wsearch, branch web-wsearch, common branch web-build, port 8940, browser test 45. Read /home/user/wt/RULES.md and /home/user/wt/WEB.md first (both binding), then search-box.tsx, search.ts, fold.ts, lists.ts, words.ts, check/search.json and the section about search in HANDOVER.md. search.ts and the fixed examples in check/ stay as they are: the engine in Python has the same rules.

Build:
1. site/src/find-names.ts: `findNames(lib, text): { films: { name: string; of: number; songs: number }[]; singers: { name: string; songs: number }[] }`: up to three of each whose name, or a word of it, begins with what was typed, compared through `fold`, the ones with most songs first. Two films with the same name are told apart by year or language. Spelling as forgiving as for songs where it can be had cheaply (Indian names have many spellings). Quick: below 5 ms for each letter with 12,000 songs on this machine, below 60 ms on a phone ten times slower.
2. search-box.tsx: under the five songs, films and singers, each as a line that says what it is and how many songs, and leads to its list. The songs stay first and where they are; what comes later never moves what is there. "All songs with …" leads to a full list of results when there are more than five songs, if you can find them with the public functions of search.ts without changing it; otherwise leave it out and say why.
3. Before typing, when the box is empty and open: the last searches of this visit (memory only) and for listeners who said yes to keeping things their lately opened songs, in a list that can be closed. Only if it does not get in the way of the start view; decide by looking at it on a phone.
4. Everything with the keyboard (Up, Down, Enter, Escape, Home, End) and read aloud properly; the matching part of a name stands out.

Test 45: `arij` shows Arijit Singh among the singers and leads to the list; a film; typing fast and deleting; nothing moves; keyboard only; no result says the sentence of `nothingFound` only if all are empty. Tests 1 to 6 of today stay green, unchanged.

You own search-box.tsx, find-names.ts, e2e/more/search.cjs.

## Messages it got later

none

## Its last notes

- I'll start with the binding rules and the files named in the task.
- Now the code around it: page, app, addresses, song lines, styles and the browser test kit.
- The glue agent is still at work, so I begin with the logic. First the data: how names look, which films share a name, and what tells them apart.
- The shared rules changed while I was measuring, and they are binding, so I read them again before going on.
- The glue is in place (`wglue.ready`). I take over the common branch and look at what it set up for my part.
