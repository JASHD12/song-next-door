# save

## Task

You are `save`: "Save my library" and "Restore" in the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/save, branch app-save, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts (Store, Kept, Key) and HANDOVER-APP.md sections 2, 5 (tables, "Save and restore"), 13 (test 21) and 16 (sqlite.ts) in your worktree.

Build:
1. src/store/save.ts with `writeLibrary(db: SQLiteDatabase, now: number): Promise<string>` and `readLibrary(db: SQLiteDatabase, text: string): Promise<boolean>`: exactly the format of section 5. Reading only adds and never deletes. A playlist with the same name gets the songs that it does not have yet. The file is outside text: at most 5 MB, only the known fields, keys, numbers and languages checked, texts cut at 300 characters, no more than 20,000 songs and 500 playlists. If anything is wrong, nothing changes and the answer is false. All in one transaction. Newer formats are refused.
2. src/store/file.ts: `saveToPhone(text, name)` writes the file into the cache folder and opens the phone's share window (`expo-sharing`), `pickFile()` lets the listener choose one (`File.pickFileAsync` of `expo-file-system`) and gives its text, or null if they gave up, or "too big". No leftovers in the cache folder.

Tests with the SQLite stand-in of section 16: 21 of section 13 in all its parts, plus wrong types in every field, `__proto__` as a name, a file that ends in the middle, likes for songs that are missing in `songs`, times in the future, the same playlist twice, a library of 5,000 likes in a few seconds.

You own: src/store/save.ts, src/store/file.ts and their tests. The rest of src/store/ belongs to the agent `store`.

## Messages it got later

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am the agent **`save`**, launched by a coordinating agent (not a human; nobody can answer questions). The task, verbatim:

> You are `save`: "Save my library" and "Restore" in the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/save, branch app-save, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts (Store, Kept, Key) and HANDOVER-APP.md sections 2, 5 (tables, "Save and restore"), 13 (test 21) and 16 (sqlite.ts) in your worktree.
>
> Build:
> 1. src/store/save.ts with `writeLibrary(db: SQLiteDatabase, now: number): Promise<string>` and `readLibrary(db: SQLiteDatabase, text: string): Promise<boolean>`: exactly the format of section 5. Reading only adds and never deletes. A playlist with the same name gets the songs that it does not have yet. The file is outside text: at most 5 MB, only the known fields, keys, numbers and languages checked, texts cut at 300 characters, no more than 20,000 songs and 500 playlists. If anything is wrong, nothing changes and the answer is false. All in one transaction. Newer formats are refused.
> 2. src/store/file.ts: `saveToPhone(text, name)` writes the file into the cache folder and opens the phone's share window (`expo-sharing`), `pi

## Its last notes

- Hermes has its own `TextDecoder` now. Let me confirm how it treats `fatal` and the byte order mark, and that Expo's own `fetch` depends on it too.
- The store already queues its work (`inLine`), keeps places dense from 0, and breaks ties by `rowid`. Let me read it in full, because my code has to fit exactly.
- The stand-in has arrived. A look at how the library page makes playlists, then I write `save.ts`.
- The `settings` agent is writing against `file.ts` right now, so the signatures come first. I'll check the native facts and who owns the app's start, so that what I tell them is right.
- Reading through a handle would break files from cloud folders (it relies on a size they may not have), so `bytes()` it stays. Now `file.ts`.
- The types pass. Before I write the tests, I'll check how the app uses stored languages, because I check those only by form, and whether other parts have landed on the common branch meanwhile.
