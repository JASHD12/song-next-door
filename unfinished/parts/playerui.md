# playerui

## Task

You are `playerui`: the screens of the music player and the pages of artist songs in the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/playerui, branch app-playerui, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts (Artists, ArtistSong, Player, Playing and the components named there) and HANDOVER-APP.md sections 2, 7.1, 7.7, 8, 9.1, 9.3, 9.5 and 13 (tests 35 to 44) in your worktree. The owner has said that the code of step 5 is to be built now. Songs of real artists come later, after a lawyer: use only sounds that we make ourselves.

Build in src/player/:
1. artists.ts: `PhoneArtists implements Artists`: reads the catalogue of section 9.1 from `SONGS` in src/settings.ts, checks every entry and drops wrong ones, accepts files only from the catalogue's own address, keeps the last answer through the Disk, and is empty while `extra.player` is false or `SONGS` is empty. src/test/catalogue.ts: a pretend catalogue with the keys o:test000001 and so on. Three short sounds made with `ffmpeg` (`sine`), a few KB each, in app/assets/test-sounds/, that a normal build leaves out.
2. mini.tsx: MiniPlayer above the tabs: tile or cover, title, play or pause, next, how far the song is; a tap opens the player; nothing at all while `player.on` is false or nothing was ever started.
3. page.tsx: PlayerPage, the full player: cover or a large painted tile, title, artist, a bar to move in the song that also works with a screen reader (plus and minus ten seconds), previous, play, next, shuffle, repeat, sleep timer, the queue with "Up", "Down" and "Remove", Like, "Add to playlist". It must feel like a finished music app and look like ours: painted walls, not green on black, no look or word of Spotify's.
4. song-page.tsx: ArtistSongPage, and shelf.tsx: ArtistShelf, the row "Full songs by artists" on Home. "Report this song" only if `MAIL` is set in settings.ts.

Build on src/parts/ of `theme` and `rows`, and on `player` through useApp().

Tests: 36, 38, 40, 41, 44 of section 13 as far as they concern the screens; every button does what its label says; labels for the screen reader.

You own: src/player/{artists.ts,mini.tsx,page.tsx,song-page.tsx,shelf.tsx}, src/test/catalogue.ts, app/assets/test-sounds/ and their tests.

## Messages it got later

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am a **subagent named `playerui`**; another agent (the coordinator) launched me and reads only my final report. The task message, verbatim:

> You are `playerui`: the screens of the music player and the pages of artist songs in the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/playerui, branch app-playerui, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts (Artists, ArtistSong, Player, Playing and the components named there) and HANDOVER-APP.md sections 2, 7.1, 7.7, 8, 9.1, 9.3, 9.5 and 13 (tests 35 to 44) in your worktree. The owner has said that the code of step 5 is to be built now. Songs of real artists come later, after a lawyer: use only sounds that we make ourselves.
>
> Build in src/player/:
> 1. artists.ts: `PhoneArtists implements Artists`: reads the catalogue of section 9.1 from `SONGS` in src/settings.ts, checks every entry and drops wrong ones, accepts files only from the catalogue's own address, keeps the last answer through the Disk, and is empty while `extra.player` is false or `SONGS` is empty. src/test/catalogue.ts: a pretend catalogue with the keys o:test000001 and so on. Three short sounds made with `ffmpeg` (`sine`), a few KB each, in app/ass

## Its last notes

- Good. Now the catalogue reader with its checks, and the pretend catalogue.
- The catalogue is on the common branch. Before drawing the screens, I want to see how the website paints houses and doors, because the player should look like it.
- The theme's parts are taking shape. I'll read their drafts (read-only) so that my screens fit them, and look at the picture of the website's look.
- I know enough now. First the shared pieces of my screens, then the texts. I'll write against the theme's drafts and the promises in contracts.ts.
- I'll now write the whole page properly (the first draft had a component nested in another one, which React would rebuild on every drawing).
- Only the placeholder of `Sign` lacks the `width` that the contract promises. Next: the page of an artist song and the row on Home.
