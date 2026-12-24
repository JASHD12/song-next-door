# whole

## Task

You are `whole`: you prove that the phone app of Song Next Door (Expo, React Native) works as a whole, while about 20 other agents build its parts at the same time. Worktree /home/user/wt/whole, branch app-whole, common branch app-build. Read /home/user/wt/RULES.md first (binding), then all of app/src/contracts.ts and HANDOVER-APP.md sections 1, 2, 4.5 to 4.7, 5 to 8 and 13 in your worktree.

1. While the parts are still being written: src/whole/ with a pretend phone for Jest: the real `makeApp()` of src/start.ts and the real pages with `renderRouter`, on stand-ins for SQLite, files, sound, clock, app state, links, share window, and a pretend fetch that plays the website (`/data/version.json`, `songs.json` and `next/` files from the repo, `/app.json`, `/api/new`, `/api/event`) and Apple (`/lookup`; its shape is in e2e/fake-apple.cjs). Any other address makes the test fail. A restart keeps database and files and makes everything else new.
2. Whole stories, each like a listener would live it, against the texts on screen: first start and Welcome; search `tumhi ho`, open, like a card, go on, Back; the same after a restart; no connection from the first start on (five cards, no error text); a newer song list with all rows different (test 19); a song that left our list (20); clips off, on, and off again after an hour (24, 26, 29); votes with yes, no and no answer (32); a link that opens the app (12); a playlist made, sorted, saved, restored on an empty phone (21); no artist songs anywhere while the player is off (41), and with it on the whole player with the pretend sound (35 to 40).
3. As soon as parts arrive on app-build, run the stories. For every fault find the cause. A small fault in another agent's file: repair it there with a test, hand it over at once, and name it in your report. A large one: describe it exactly in your report.

Go on until all parts are on app-build and all stories pass, at most until every other branch has been quiet for twenty minutes (`git log --all --since="20 minutes ago" --oneline`). Use /home/user/wt/heavy for the whole suite, and keep it below about two minutes: one opened list of 12,000 songs for each file.

You own: src/whole/**.

## Messages it got later

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am the agent **`whole`** (a subagent; a coordinating agent launched me and reads only my final report; nobody can answer questions). I have to **prove that the phone app of Song Next Door (Expo, React Native) works as a whole, while about 20 other agents build its parts at the same time.** Worktree `/home/user/wt/whole`, branch `app-whole`, common branch `app-build`. I own only `app/src/whole/**`. The full task text is verbatim in section 6. In short:

1. Build `src/whole/`: a pretend phone for Jest that runs the real `makeApp()` of `src/start.ts` and the real pages with `renderRouter`, on stand-ins for SQLite, files, sound, clock, app state, links, share window, plus a pretend `fetch` that plays the website (`/data/version.json`, `songs.json`, `next/` files from the repo, `/app.json`, `/api/new`, `/api/event`) and Apple (`/lookup`, shape in `e2e/fake-apple.cjs`). Any other address makes the test fail. A restart keeps database and files and makes everything else new.
2. Whole stories against the texts on screen (list in section 7 below).
3. As soon as parts arrive on `app-build`, run the stories; find the cause of every fault; repair small faults in other agents' files with a test, hand over at once, name them in the report; describe large ones exactly in the report.
4. Continue u

## Its last notes

- I know what I need. First the SQLite stand-in on the native layer.
- Two flaws on re-reading: a `play()` while loading would cancel the load, and seeking would count as a new load. Fixing both, then writing the web stand-in.
- An important point: on a phone `new URL()` is React Native's own class, not Node's. I'll check what it can do, since the website's `apple.ts` and the link code depend on it.
- On a phone, Expo replaces `URL` and `fetch` with its own. I'll read Expo's `fetch` to copy its answers and errors.
- Good: Expo installs a full `URL`, also in Jest. Now the pretend web: the website with its real server code, Apple, and the artists' songs.
- Now the phone itself.
