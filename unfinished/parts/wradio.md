# wradio

## Task

You are `wradio`: a radio on the website of Song Next Door that starts from one song, a singer or a film and never ends, built side by side with about 14 other agents. Worktree /home/user/wt/wradio, branch web-wradio, common branch web-build, port 8890, browser test 41. Read /home/user/wt/RULES.md and /home/user/wt/WEB.md first (both binding), then listening.ts, queue.ts, page.ts (`after`), rank.ts, memory.ts, files.ts and sections 7.9 and 7.10 of HANDOVER.md on origin/claude/practical-gauss-g5jlut.

Build:
1. site/src/radio.ts: a radio has a seed (a song; or the best known songs of a singer or film) and goes on with our picks. It stays near its seed: every pick is weighed with the seed songs as part of the visit, however long it plays, so that a radio around an old Tamil song does not end in new Hindi pop after an hour. Likes and quick skips during the radio steer it. No song twice within the radio, at most two songs of one singer in five unless the seed is that singer. Plain functions with unit tests, no network of their own.
2. `page.radio(seed)`, in listening.ts a small hook (owner `wplay`: agree through small insertions), so that our picks come from the radio while it is on. "Up next" says "Radio: Tum Hi Ho". It ends when the listener plays something else or closes the dock. Radio implies that songs keep going, whatever the switch says.
3. site/src/radio.tsx, `<Radio page seed />`: one quiet button "Radio" on the board of the song on screen and at the top of singer and film lists. Only on a site with full songs, only if the seed has a video. Find a place where it does not add a row of buttons on a phone (the sheet behind ⋯ is one).

Measure and report with the real song list and 30 different seeds: after 40 songs, how many are still in the seed's language and within 15 years of it, with the radio and with today's "keep going".

Test 41: a radio plays 15 songs by itself, each with a true reason, stays in the language of its seed, reacts to a skip, ends as described; the notice comes first if it was never answered.

You own radio.ts, radio.tsx, e2e/more/radio.cjs.

## Messages it got later

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am a **subagent named `wradio`**, launched by a coordinating agent. The coordinator reads only my **final report (under 250 words)**. I cannot ask the user anything. My one task message (the only real user-role message besides this summary request) says, verbatim:

> You are `wradio`: a radio on the website of Song Next Door that starts from one song, a singer or a film and never ends, built side by side with about 14 other agents. Worktree /home/user/wt/wradio, branch web-wradio, common branch web-build, port 8890, browser test 41. Read /home/user/wt/RULES.md and /home/user/wt/WEB.md first (both binding), then listening.ts, queue.ts, page.ts (`after`), rank.ts, memory.ts, files.ts and sections 7.9 and 7.10 of HANDOVER.md on origin/claude/practical-gauss-g5jlut.
>
> Build:
> 1. site/src/radio.ts: a radio has a seed (a song; or the best known songs of a singer or film) and goes on with our picks. It stays near its seed: every pick is weighed with the seed songs as part of the visit, however long it plays, so that a radio around an old Tamil song does not end in new Hindi pop after an hour. Likes and quick skips during the radio steer it. No song twice within the radio, at most two songs of one singer in five unless the seed is that singer. Plain functions with unit tests, no networ

## Its last notes

- No listening data here, so the measure stays the one asked for. `wglue` is already writing placeholders; reading its worktree (not touching it) lets me match the types from the start.
- RULES.md is binding for my work, so I'll read the changed version before going on.
- The rules now ask for light checks (4 cores for 50 agents); noted. `wglue` has handed over, so I'll merge the common branch before writing code.
- That note is about my own scripted edit; I'll re-read the file to have its current state before the next edits.
- Good state to build on. Let me take over the common branch, and check how `wmine` records likes, because likes during a radio should steer it wherever they are given.
- Now `page.ts`: the method itself, the picks while a radio is on, and one place that passes on likes and skips.
