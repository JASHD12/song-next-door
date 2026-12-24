# songs

## Task

You are `songs`: opening, renewing and searching the song list in the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/songs, branch app-songs, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts (Songs, Disk, Found) and HANDOVER-APP.md sections 2, 4.1, 4.6, 4.7, 5 ("The cache folder"), 6.1 to 6.5 and 13 in your worktree, and the website's files.ts, library.ts, incoming.ts, rank.ts, search.ts, lists.ts, page.ts and their tests.

Build in src/songs/: `PhoneSongs implements Songs` (constructor takes store, disk, site, fetch, now, rest), and disk.ts, the real Disk on `expo-file-system` in `Paths.cache`. Everything in sections 6.1 to 6.5: the newest complete list opens, a broken one is deleted and the built-in one taken; a newer version is loaded in the background, checked, renamed into place and used from the next start on; the change-over at once when a `next` file answers 404, with rows translated by Apple numbers; lists of next songs loaded once and kept; stand-ins with `fromClues` after five seconds or an error, remembered row by row; chart songs once per start and after six hours, kept in the setting `chart`, added 20 at a time; `find` with songs, films and singers as section 7.1 describes for Search; `wait` for late chart songs. An empty `site` means: no network at all, stand-ins only. Never two loads of the same file at a time. Old versions in the cache folder are cleared away.

Tests with a pretend fetch, a pretend clock and the pretend disk (src/test/disk.ts comes from `glue`; write a small one of your own meanwhile): the logic of tests 8, 9, 10, 11, 16 and 17 of section 13, a full or failing disk, two quick searches, a watcher that ends in the middle. The speed of `find` with the real 12,000 songs: below 60 ms here, measured once and written in your report.

You own: src/songs/**.

## Messages it got later

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am **`songs`**, one of about 20 agents that build the phone app of Song Next Door (Expo SDK 58, React Native) side by side. The one task message (verbatim, from the coordinating agent) is in section 6. In short: build `src/songs/songs.ts` (`PhoneSongs implements Songs`) and `src/songs/disk.ts` (the real `Disk` on `expo-file-system` in `Paths.cache`), with tests, following sections 6.1 to 6.5 of HANDOVER-APP.md, own only `app/src/songs/**`, hand over to the common branch `app-build`, and send a final report under 250 words that includes the measured speed of `find` with the real 12,000 songs (below 60 ms here).

**Binding rules file `/home/user/wt/RULES.md` (verbatim, still in force):**

> # Rules for all agents that build side by side (24 December 2026)
>
> The owner wants the website and the phone app finished fast, by many agents at the same time. The coordinating session has split the work so that nobody edits another one's files. Nobody can answer questions: take the recommended or the cautious way, note it, go on.
>
> **Machine.** All agents share 4 cores and 13 GB. Start everything heavy (jest on many files, tsc, vite build, browser tests, expo export) through `/home/user/wt/heavy <command>`: it waits until one of three places is free. While you work, run only the test files

## Its last notes

- The middle part was cut off in the output, so I'll read it in pieces (this is the part with sections 5 and 6, the heart of my task).
- Now the website's files that I build on, and their tests.
- The base is already ready. I'll merge the common branch, link the packages, and look at what `glue` assumes about my class and the disk.
- The package brings an in-memory file system for Jest, so `PhoneDisk` itself can be tested. Let me read the native code for the calls I need, since the mock may be more forgiving than a real phone.
- I know enough about the engine room. A few remaining facts: how the site answers for a missing file, and how the package joins paths.
- The contract now says what the disk's calls do. Next I check the state of my worktree and read the stand-ins that came with the merge.
