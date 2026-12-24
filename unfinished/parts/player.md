# player

## Task

You are `player`: the logic of the music player for full artist songs in the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/player, branch app-player, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts (Player, Playing, Artists, ArtistSong) and HANDOVER-APP.md sections 2, 4.6, 5 (setting `player`), 7.3 (last line), 8 and 13 (tests 35 to 43) in your worktree. The website's site/src/queue.ts on the branch origin/claude/practical-gauss-g5jlut may help as an example (`git show origin/claude/practical-gauss-g5jlut:site/src/queue.ts`). The owner has said that the code of step 5 is to be built now.

Build in src/player/:
1. sound.ts: the interface of section 8.2, word for word, and phone-sound.ts, its real version on `createAudioPlaylist` of `expo-audio` (audio mode, `playlistStatusUpdate`, `trackChanged`, lock screen data renewed on each of them, the place in the list, errors on Android). Read the types and the source of the installed expo-audio in node_modules, not your memory: names may differ. Nothing is created while the player is switched off.
2. src/test/sound.ts: a pretend Sound that tests can drive (end of a song, error, 404, a call, headphones).
3. queue.ts: plain functions without side effects for queue, shuffle, repeat, previous, "Play next", "Add to queue", take out, move.
4. player.ts: `PhonePlayer implements Player`: everything in section 8.1. The last song, its place and the queue are kept in the setting `player` and are there again after a restart, paused. The sleep timer works from status events alone. A song that fails says so and offers "Try again"; one that is gone (404) is passed over, and after three in a row it stops. Starting a clip pauses it (offer `pause`). A song that leaves the catalogue leaves the queue. Every started song goes to `store.heard`.

Tests: 35 to 39 and 41 (logic) of section 13 with the pretend sound; shuffle keeps each song once; repeat one, all, none at the end of the queue; two quick taps on next; a status event of the song before that comes late.

You own: src/player/{sound,phone-sound,queue,player}.ts, src/test/sound.ts and their tests. The catalogue and everything on screen belongs to `playerui`.

## Messages it got later

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am a subagent called **`player`**. The coordinating agent gave me this task (verbatim, it is binding):

> You are `player`: the logic of the music player for full artist songs in the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/player, branch app-player, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts (Player, Playing, Artists, ArtistSong) and HANDOVER-APP.md sections 2, 4.6, 5 (setting `player`), 7.3 (last line), 8 and 13 (tests 35 to 43) in your worktree. The website's site/src/queue.ts on the branch origin/claude/practical-gauss-g5jlut may help as an example (`git show origin/claude/practical-gauss-g5jlut:site/src/queue.ts`). The owner has said that the code of step 5 is to be built now.
>
> Build in src/player/:
> 1. sound.ts: the interface of section 8.2, word for word, and phone-sound.ts, its real version on `createAudioPlaylist` of `expo-audio` (audio mode, `playlistStatusUpdate`, `trackChanged`, lock screen data renewed on each of them, the place in the list, errors on Android). Read the types and the source of the installed expo-audio in node_modules, not your memory: names may differ. Nothing is created while the player is switched off.
> 2. src/test

## Its last notes

- The `base` agent has moved it into its own worktree. I'll read it there without touching anything.
- The TypeScript type of the playlist status has no `error`. I'll check what the native code really sends.
- Key facts are in the native code: insert and remove rebuild the list on iOS, and errors come only on Android. Next: the module, the lock screen service and the iOS media controller.
- The base is ready. I'll merge it and set up the packages in my worktree.
- The base has fixed a shape for the player's constructor. I'll look at what `glue`, `playerui`, `clips` and `store` have in progress, read-only, so the parts fit.
- Someone already had the same thought: the placeholder now has `sound(song, small)`. I'll check what the contract says now.
