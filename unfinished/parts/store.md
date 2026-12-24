# store

## Task

You are `store`: the database of the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/store, branch app-store, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts (Store, Kept, Key, Playlist, Setting) and HANDOVER-APP.md sections 2, 5, 6.6, 7.2, 13 and 16 (sqlite.ts) in your worktree.

Build in src/store/: `openStore(name, now)` in store.ts, which answers the interface Store with the exact tables of section 5 (put them and the numbered steps for later versions into tables.ts: `PRAGMA user_version`, each step in one transaction, a database of a newer app is not touched and the app says so). `isLiked` and `setting` answer at once from memory. Every change of more than one table runs in one transaction. A song that nothing points to any more is deleted from `songs`. History keeps the newest 200, skips 30 days. `move` keeps the places without gaps. Stored facts are renewed when a song is stored again. Several calls at the same moment never mix their transactions (put them in a line). A broken database file must not stop the app from starting: keep the broken file under another name, begin a new one, and tell it.

`save()` and `restore()` call `writeLibrary(db, now)` and `readLibrary(db, text)` of src/store/save.ts, which the agent `save` writes at the same time with these signatures: `(db: SQLiteDatabase, now: number) => Promise<string>` and `(db: SQLiteDatabase, text: string) => Promise<boolean>`. After a restore refresh the memory and tell the watchers.

Tests with the stand-in of section 16 (`glue` brings src/test/sqlite.ts; take the text from the handover meanwhile): 19, 20, 22 and 23 of section 13, names with quotes, Tamil letters and 300 letters, 5,000 likes and a playlist of 1,000 songs without a noticeable wait. Keep a small database of this first version as a test file for later versions.

You own: src/store/** except save.ts, file.ts and their tests.

## Messages it got later

none

## Its last notes

- The base is ready. I'll merge it, take over the packages, and see what's there for the store now.
- Jest already has stand-ins for files, so tests can load my module. Now a look at the parts I'd use to tell the listener about a broken library.
- `save.ts` isn't here yet, so I'll write a placeholder with the agreed signatures, marked the way glue marks its own; its owner replaces the whole file. Then I'll merge to get the test database.
- glue has already taken `trouble` into the pretend store. Next, types and then a first quick test of the core:
- The real store is on the common branch. Next is the piece Home needs: the sentence the listener sees when something was wrong.
- The request from `amixes` is small and falls in my file. First I'll see how my background run ended, then check what the contract on the common branch really says.
