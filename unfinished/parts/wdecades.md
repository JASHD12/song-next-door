# wdecades

## Task

You are `wdecades`: more ways to find songs on the website of Song Next Door, built side by side with about 14 other agents. Worktree /home/user/wt/wdecades, branch web-wdecades, common branch web-build, port 8860, browser test 38. Read /home/user/wt/RULES.md and /home/user/wt/WEB.md first (both binding).

Build in site/src/lists.ts and list.tsx, with addresses from address.ts (owner `wglue`):
1. "The best of the 1990s in Hindi": /?best=hi-1990 for every language and decade with at least 20 songs (year 0 means unknown and belongs to none), best known first. Titles in plain words, such as "Hindi songs of the 1990s". A decade or language that does not exist gives the page "We don't have songs for this."
2. The list of a language gets a row of links to its decades at the top; the list of a decade leads to the decades beside it and to the language.
3. On the start view, below the languages, a section "Or go back in time": for the languages with most songs the decades as small painted doors. The build draws it into the start page too (startView, draw.tsx), so it must depend on nothing but the song list, and tests 19, 21 and 21b (page length, sizes) must stay green.
4. /?chart=india: "Lately on Apple's India chart": the songs that GET /api/new brought, newest list first, with a link on the start view that appears only once they are there and moves nothing. While our server gives none: no link, and the address says it in one sentence. While the dock is open the rule of test 29 holds: only this wording may name Apple.
5. Film and singer lists: a line under the title says from when to when the songs are and in which languages, if that is known and interesting.

Test 38: links, Back and Forward with the place in the list, order by how well known, titles, nothing found, a song leads to its page and back.

You own lists.ts, list.tsx, your part of start.tsx, e2e/more/decades.cjs.

## Messages it got later

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am a subagent named **`wdecades`**. The coordinating agent launched me with this task (verbatim, the only task message so far):

> You are `wdecades`: more ways to find songs on the website of Song Next Door, built side by side with about 14 other agents. Worktree /home/user/wt/wdecades, branch web-wdecades, common branch web-build, port 8860, browser test 38. Read /home/user/wt/RULES.md and /home/user/wt/WEB.md first (both binding).
>
> Build in site/src/lists.ts and list.tsx, with addresses from address.ts (owner `wglue`):
> 1. "The best of the 1990s in Hindi": /?best=hi-1990 for every language and decade with at least 20 songs (year 0 means unknown and belongs to none), best known first. Titles in plain words, such as "Hindi songs of the 1990s". A decade or language that does not exist gives the page "We don't have songs for this."
> 2. The list of a language gets a row of links to its decades at the top; the list of a decade leads to the decades beside it and to the language.
> 3. On the start view, below the languages, a section "Or go back in time": for the languages with most songs the decades as small painted doors. The build draws it into the start page too (startView, draw.tsx), so it must depend on nothing but the song list, and tests 19, 21 and 21b (page length, sizes)

## Its last notes

- I'll start by reading the binding rules and the handover docs.
