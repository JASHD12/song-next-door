# clips

## Task

You are `clips`: the logic behind Apple's clips, the off switch, the votes and the other apps in the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/clips, branch app-clips, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts (Switches, Clips, Vote, Votes) and HANDOVER-APP.md sections 2, 4.6, 7.2 to 7.6 and 13 (tests 24 to 32) in your worktree, HANDOVER.md sections 7.5, 7.6 and 8.1, and the website's apple.ts, player.ts, events.ts, apps.ts with their tests and e2e/fake-apple.cjs for the shape of Apple's answers. Apple's rules are the strictest of the project: read section 2 twice.

Build in src/apple/ (no components, those belong to `clipparts`):
1. switches.ts: `PhoneSwitches implements Switches`: /app.json as in section 7.4, built in "off", a yes counts for less than an hour, never stored, a broken or missing answer means "off", `old` from `oldest` and this build's number. When the hour is over while a page is open, clips go off by themselves.
2. clips.ts: `PhoneClips implements Clips`: the website's class `Apple` for the calls (its limits stay in force: at most 15 in 60 seconds, a minute of quiet after an error), and one sound for the whole app behind a small interface with a real version on `createAudioPlayer` of `expo-audio` (settings of section 7.3, released at the end, never on the lock screen, no `downloadFirst`, no `preload`) and a pretend one for tests. Plays only after `start`, stops at the end, when the app leaves the screen, on `stop`, and when clips go off. Starting a clip pauses the artist song that plays (take a function for that through the constructor).
3. votes.ts: `PhoneVotes implements Votes`: section 7.5: nothing without the setting `send` = "yes", nothing for `real: false`, the same body as the website to POST /api/event with the visit's `sid`, the answer is ignored.
4. apps.ts: names and addresses of the six apps of section 7.1 and the rules of 7.6, `ONE_TAP` from src/settings.ts, Apple Music only while clips are off or through the badge's link. `usual_app` decides.

Tests with pretend fetch, clock, sound and app state: 25, 28, 29, 31 (links) and 32 of section 13, plus the check of the server's own rules in worker/src/event.ts: the body that you send must be one that it accepts.

You own: src/apple/{switches,clips,votes,apps,sound}.ts and their tests.

## Messages it got later

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am the agent **`clips`** (agent id a1f6feffb62f0403a), launched by a coordinating session, one of about 20 agents that build the phone app of *Song Next Door* (Expo, React Native) side by side. The full task text (from the user/coordinator message, verbatim):

> You are `clips`: the logic behind Apple's clips, the off switch, the votes and the other apps in the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/clips, branch app-clips, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts (Switches, Clips, Vote, Votes) and HANDOVER-APP.md sections 2, 4.6, 7.2 to 7.6 and 13 (tests 24 to 32) in your worktree, HANDOVER.md sections 7.5, 7.6 and 8.1, and the website's apple.ts, player.ts, events.ts, apps.ts with their tests and e2e/fake-apple.cjs for the shape of Apple's answers. Apple's rules are the strictest of the project: read section 2 twice.
>
> Build in src/apple/ (no components, those belong to `clipparts`):
> 1. switches.ts: `PhoneSwitches implements Switches`: /app.json as in section 7.4, built in "off", a yes counts for less than an hour, never stored, a broken or missing answer means "off", `old` from `oldest` and this build's number. When the hour is over while a

## Its last notes

- Two more facts I need to verify: whether React Native's client keeps a disk cache and cookies (Apple's answers may not be saved anywhere), and whether the global `fetch` can be replaced.
- `clipparts` has fixed the names for `apps.ts` in the contract. Let me look at how the neighbours use my parts right now (uncommitted work included), then write.
- I'll check where my worktree and the common branch stand, then write the files.
- The common branch has moved on, so I'll merge it first. Then I'll reread the binding sections before writing anything.
- `clipparts` has begun and has made a stand-in `apps.ts` in its own worktree. I'll read what it expects of me.
- Everything I noted earlier holds. The one rule that would break every clip if I got it wrong is "loaded, not playing, not buffering means over", so I'll read the status code of both phones once more.
