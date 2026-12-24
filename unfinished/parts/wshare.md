# wshare

## Task

You are `wshare`: sharing a list on the website of Song Next Door, built side by side with about 14 other agents. Worktree /home/user/wt/wshare, branch web-wshare, common branch web-build, port 8850, browser test 37. Read /home/user/wt/RULES.md and /home/user/wt/WEB.md first (both binding).

Build:
1. site/src/list-link.ts: `listLink(list): string` and `readLink(hash): { name: string; songs: Saved[] } | null`. Name and up to 200 songs behind the # of /?shared=list, so that it never reaches our server. Short enough for WhatsApp: 200 songs in clearly less than 2,000 characters if you can (Apple numbers sorted or not, order must stay: think of differences in base 64, with a version letter and a short check sum at the end). Titles are not in the link; a song that we do not have is counted, not named. A cut, changed or foreign link gives null. Everything outside is checked: numbers, count, length of the name.
2. "Share this list" as a component for the page of an own list and for liked songs, with share.ts (the phone's share window, otherwise copy the link and say so). A list of more than 200 songs shares the first 200 and says so.
3. site/src/shared-list.tsx, `<SharedList page lib own />`: what a friend sees: the painted name, "A list that somebody shared with you", number of songs, `<PlayAll>`, the songs, "Keep this list" (into the own lists, asks the question of `<Keep>`), and "Mix it with my likes" if the visitor has likes: a list in which both take turns, songs that both have first. A link that cannot be read says so with a way on.
4. page.ts `follow()` must notice another # on the same address (small insertion at your mark).

Unit tests: every order of 200 songs survives, names with emoji, Tamil letters, quotes and `<`; random changes of single letters never give a wrong list. Test 37: a list opens in a second, fresh browser in the same order; the server's log never saw the list; "Keep this list" stores nothing before a yes.

You own list-link.ts, shared-list.tsx, the share button for lists, e2e/more/share.cjs.

## Messages it got later

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am a subagent called **`wshare`**, launched by a coordinating agent. The task, word for word:

> You are `wshare`: sharing a list on the website of Song Next Door, built side by side with about 14 other agents. Worktree /home/user/wt/wshare, branch web-wshare, common branch web-build, port 8850, browser test 37. Read /home/user/wt/RULES.md and /home/user/wt/WEB.md first (both binding).
>
> Build:
> 1. site/src/list-link.ts: `listLink(list): string` and `readLink(hash): { name: string; songs: Saved[] } | null`. Name and up to 200 songs behind the # of /?shared=list, so that it never reaches our server. Short enough for WhatsApp: 200 songs in clearly less than 2,000 characters if you can (Apple numbers sorted or not, order must stay: think of differences in base 64, with a version letter and a short check sum at the end). Titles are not in the link; a song that we do not have is counted, not named. A cut, changed or foreign link gives null. Everything outside is checked: numbers, count, length of the name.
> 2. "Share this list" as a component for the page of an own list and for liked songs, with share.ts (the phone's share window, otherwise copy the link and say so). A list of more than 200 songs shares the first 200 and says so.
> 3. site/src/shared-list.tsx, `<SharedList page lib

## Its last notes

- The new part is about saving the machine: a quick type check, `git grep`, and single test files. I'll follow it. Now I'll write the link functions.
- The app will reuse `list-link.ts` too (`asharelist` in the second plan), so it has to run in the app's engine as well. I'll check what the app handover says about that.
- Now the final version of the link functions, without anything that only browsers have.
- The link functions are done and tested. I'll merge what's new, then write the share button and hand both over early, so `wlists` and `wyour` can use them.
- `wglue` added `E2E_FILE` for taking pictures, which I'll use later. Next is the share button, in a file of its own.
- I'll compute the link afresh at each drawing, so it can't go stale if a list changes in place. When a link must be copied by hand, the box gets the keyboard's place and its text is selected.
