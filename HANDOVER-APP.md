# Song Next Door: handover for the phone app

Prepared 24 December 2026, for Android first and iPhone second. **Decided by the owner on 25 December 2026: Android only, in India only. No iPhone app in the store for now (HANDOVER.md, section 3).** Read `HANDOVER.md` before this file. It has the rules, the data shapes and the recommender, and this file does not repeat them. About the app, this file decides. About the website, `HANDOVER.md` decides.

**Status.** The app is built: steps 1 to 5 of section 12, step 6 up to the reading of the catalogue, and the parts of step 7 that need no account. About 770 tests run on a pretend phone, in Node. On 24 December 2026 an installable file for Android was built and driven through all pages in two emulators, Android 7 and Android 16 (`docs/NOTES.md`). On 29 December a file with the new look and build number 3 did the same (commit `69ee66b`), also over the second file with its likes and lists. On Android 7 it never got the lists of next songs from the site: section 15. **It has never run on a real phone, nor on anything of Apple's.** Nothing is in a store. In builds for the stores, clips and the player are off. **Next: this file on a cheap Android phone** (`app/README.md` says how it is made) (tests 6, 18, 33, 34, 43 in section 13), then the owner's list in `app/store/release.md`. Step 6 waits for a lawyer.

**Start here:** read `HANDOVER.md`, `AGENTS.md`, `app/AGENTS.md` and this file. Then do the first open step that you were given (section 12).

---

## 1. The job

Build a free app for people who like Indian songs. It feels like a full music app: search, playlists, likes, a player, picks for you. Two kinds of songs are in it, and they are never mixed up:

- **Listed songs:** the 14,634 songs of the website, 2,000 of them international, plus Apple's chart songs. The app plays Apple's 30-second clip after a tap. The full song opens in the music app that the listener already uses.
- **Artist songs:** full songs from artists who gave us written permission. Only these play in full inside the app, with the screen off too.

No login, no adverts, no payment.

**What matters most, in this order**
1. We play and show only what we may.
2. The picks and reasons are true.
3. Nobody loses their likes and playlists.
4. It works on a cheap Android phone, on a slow connection, and with none.
5. It stays useful with all clips switched off, and without a single artist song.
6. Running it costs close to ₹0.

**Words used here,** on top of those in `HANDOVER.md`
- *Key*: how the app names a song in everything it stores. `a:1635014240` is a listed song with its Apple song number. `o:k3x9m2p7qa` is an artist song with our own id. Never store a row: rows change with every new song list.
- *The site*: our own web address, `ADDRESS`. It also serves the app's data.
- *Song page*: the page of one listed song. It is the only place with Apple's clips, covers and badges.
- *Stand-in list*: next songs worked out on the phone while the real list cannot be loaded (section 6.4).
- *Test build*: a build with `EXPO_PUBLIC_TEST=1`. It has a self-check page, the player and clips, and a computer on the same network may stand in for the site (section 4.7).

---

## 2. The rules, in the app

Every rule in section 2 of `HANDOVER.md` holds here too. This is what they mean in an app:

1. **Apple's clip, cover and badge exist only on the song page.** Never in Home, Search, "Your songs", a playlist, the queue, the mini-player, the lock screen, a notification, a shared picture or a store screenshot. Lists show a coloured tile of our own.
2. **A clip plays only after a tap on it,** one at a time. When it ends, nothing starts. It stops when its page or the app leaves the screen.
3. **Never save anything of Apple's:** no `downloadFirst`, no `preload`, no database, and `cachePolicy="none"` for covers. Nothing that a server answers stays in the phone's own cache (section 4.4).
4. **Beside Apple's things, no other service is named.** The button says "Open in app", without a name or a logo.
5. **No full song without written proof.** Every artist song carries the number of a signed permission. No proof, no song. This includes songs "for testing": use sounds that we made ourselves.
6. **Nothing is sent about a listener without a clear yes.** No library for adverts, statistics or crash reports.
7. **No look or word of Spotify's:** no green on black, no round wave icon, no name with "-potify", and none of its names such as Blend, Jam, Wrapped or Canvas. Our look is a street of doors in our own colours and patterns (section 7.7).
8. **No hidden switches.** What the site can switch off from afar (section 7.4) is written into the notes for both stores.
9. **A public repo holds no songs, no permissions, no contracts and no signing keys.**

---

## 3. Who decides what

| Decided. Do not reopen | You choose | Ask the owner first |
|---|---|---|
| Clips plus links for listed songs, full songs only with permission | Layout and wording, within section 2 | Spending any money |
| Android first, then iPhone, one code base | How you split files and components | Accounts, contracts, uploading to a store, putting anything online |
| React Native with Expo SDK 58, in the folder `app/` | Extra tests | Writing to Apple, artists, IPRS or anyone else |
| Search and ranking come from the website's files, unchanged | Icons, drawn by us or from a free set | Any new outside service, and any package that sends data |
| No login, no adverts, no tracking | Order of work inside a step | Changing anything in section 2 |

**Do not build:** accounts, sync between phones, adverts, payments, push messages, lyrics, comments, chat, uploads by listeners, a YouTube player, unofficial access to other music services, a download button, or AI-written text. Section 14 has the reasons for most of these.

If this file is silent or contradicts itself, take the cautious reading, write your assumption into `docs/NOTES.md`, and go on.

**Where to push.** To a branch of your own, never to `main`: once the website is online, every push to `main` publishes it. A push starts the automatic checks. The owner merges.

**Changes to the website.** The app needed a few additions there. Done: `/app.json` (section 7.4), the privacy page of the app and the files for app links (section 11). Open, all in step 6: the play counter, the commands `songs` and `plays`, and one more launch check. For anything else, `HANDOVER.md` decides.

---

## 4. What is there to build on

### 4.1 Reused from the website, unchanged

One file, `app/src/shared.ts`, brings these in. Apart from it, only `data.ts`, the folder `tools/` and the tests may read files outside `app/`.

| Website file | What the app uses |
|---|---|
| `fold.ts`, `search.ts` | `fold(text)`; `lib.index.find(text)` for five songs |
| `library.ts`, `incoming.ts` | `openLibrary(file, new Map(), rest)`; `addChart(lib, songs)`, 20 songs at a time |
| `rank.ts` | `lib.shop.rowOf`, `song`, `popular`, `next`, `shipped`; `NEWEST`; `fromClues(shop, song)` |
| `memory.ts` | `NOTHING`, `choose`, `skip`, `deal(shop, memory)` returns `{ cards, memory }`: up to five cards, the best one first and the others mixed |
| `words.ts` | `factsOf`, `shortFacts`, `nextFacts`, `answer`, `buttonLanguages`, `languageName`, `reasonText`, `nothingFound` |
| `address.ts`, `list-link.ts` | The website's addresses, for sharing and for links from outside (`asked`, `songPage`, `songLink` and others). A list of songs written into a link, and read back |
| `lists.ts` | `listOf(lib, asked)`: the songs of a singer, film, language, decade or chart. `moreOf(lib, row)`: where the names under a title lead |
| `mixes.ts`, `numbers.ts`, `suggest.ts`, `related.ts` | Mixes, the listener's numbers, ideas for a playlist, singers and films next door. They take a record `Mine`, which `taste.ts` makes from the phone's library |
| `wall.ts`, `sign.ts` | `new Paint().page(songs)`: the colour of each song. `sign(title, room)`: how large and wide a title is painted |
| `apple.ts` | `new Apple(tell)`, `want(ids)`, `track(id)`: the calls to Apple with all their limits |
| `types.ts`, `mine.ts` | Only the shapes |

**Do not import** `settings.ts` or `apps.ts`: they read a value that only Vite has. The app has its own `settings.ts` and `apple/apps.ts`, and `src/rules.test.ts` compares the settings.

### 4.2 Folder

```
app/
  AGENTS.md  README.md  RELEASES.md     how to work here; what this is; the numbers of all uploads
  app.config.ts        name, build numbers, permissions, links, and what is in a build (player, clips)
  eas.json  expo.env   Expo's build service; no usage statistics for Expo
  plugins/             one line for the iPhone app: the phone keeps no answers of servers
  assets/              icons, sign.png, apple-music-badge.svg (an exact copy), fonts/ (cut by tools/fonts.py), test-sounds/
  store/               for the owner: release.md first, then android.md, ios.md, pictures.md, review-notes.md. pictures.cjs draws the store's pictures, sheet.cjs puts all on one sheet
  tools/data.mjs       writes src/data.ts and src/selfcheck/examples.json
  tools/look.mjs       after an export: is the test code left out of a normal build?
  tools/patterns.mjs   draws the patterns of the tiles from the website's art.svg (section 7.7)
  tools/look/          pictures of any page in a browser (section 4.7)
  tools/release-check.mjs   looks into a finished build (test 49)
  tools/               also fonts.py, licences.mjs, pictures.cjs
  src/
    app/               one file per page (expo-router). They only name the page
    pages/             the pages themselves: welcome, home, search, song, list, library, liked, history, playlist,
                       numbers, shared, settings, about, app-privacy, licences
    contracts.ts       what the parts promise each other. Read it first
    start.ts           makes the real parts. app-context.tsx hands them to the pages: useApp(), useWatch()
    shared.ts  data.ts  settings.ts    the website's files; the built-in song list; addresses and switches
    texts.ts  privacy-text.ts          every sentence on screen, so that Hindi can be added later
    links.ts  go.ts    from an address of the website to a page; the ways between pages
    share.ts  share-list.tsx           Share, for a song and for a list
    songs/             opening and renewing the song list, next songs, film and singer names
    visit.ts  taste.ts the visit, skips, cards; the library as the record that mixes and numbers need
    store/             database, library, save and restore, what happens to a broken file
    find/  mixes/      decades, chart, next door, ideas for a playlist; mixes
    apple/             clip, cover, badge, other apps, /app.json, the question and the sending of taps
    player/            section 8
    parts/             row, card, tile, painted title (sign.tsx), head of a list (board.tsx), shelf (street.tsx), buttons, menu, panels, colours
    selfcheck/         only in test builds
    test/  whole/      stand-ins for tests; whole stories on a pretend phone
```

### 4.3 What the trial app proved

A trial outside this repo came first. Its files are now in `app/`, and the tests repeat most of its results. Only these are not repeated:

| Tried | Result |
|---|---|
| The examples of `check/` on an older version (0.12, from 2022) of Hermes, the phone's JavaScript engine | No wrong answer. The newest Hermes compiled the same code, but could not run here |
| Opening 12,000 songs on that old Hermes, on a server | 0.6 seconds. The browser's engine needed 0.2 on the same machine |
| Search there | 7 ms for a typical text, 32 ms for the slowest |

**Not proved by it:** anything on a phone, real sound, the speed on a cheap phone. What emulators showed later: section 12, step 1.

### 4.4 Settings that worked

The files themselves say why each line is there: `app/app.config.ts`, `app/metro.config.js`, `app/jest.config.js`, `app/tsconfig.json`. What you should know before you change them:

- **Versions that work together:** expo 58.1.5, react-native 0.88.2, react 19.3.0, typescript 6.0.3 (Expo's choice; the website's own version stays), jest 30.5.2, @testing-library/react-native 14.1.1. Node 22.19 or newer. The app runs on Android 7.1 and iOS 16.4 or newer, and building for iPhone takes Xcode 26.4 or newer.
- **A new package:** `npm run expo -- install <name>`, so that Expo picks the version. It also goes into the list of `src/rules.test.ts`. `react-dom` is only there because `expo-router` asks for it.
- **Left out of the Android and iPhone build:** `react-native-gesture-handler`, `react-native-reanimated` and `react-native-worklets`, by `expo.autolinking.exclude` in `package.json`. `expo-router` names them as optional and npm installs them, but our code uses none. The newest worklets broke the build. Whoever wants one of them takes it off that list and installs it with `expo install`.
- **Usage statistics:** always start Expo's tools with `npm run expo -- …`. It reads `expo.env`, which switches them off.
- **Metro** must be told to look into `site/src`, `check` and `site/public/data`. **Jest** needs `modulePaths`, or it cannot find `@babel/runtime`.
- **`src/data.ts`** is written by `tools/data.mjs`. The song list is read only when asked for, so the first screen does not wait for it.
- **`eas.json`** counts build numbers in `app.config.ts` (`appVersionSource: local`), never on Expo's side.

**Switches and addresses**

| Where | Name | Now | What it does |
|---|---|---|---|
| `app/app.config.ts` | `player` | only in test builds | Artist songs, the player and sound with the screen off. True from step 6 on |
| | `clips` | only in test builds | Apple's clips, covers and badges are part of this build. True only for a version that the stores see with clips (section 7.4) |
| `app/src/settings.ts` | `ADDRESS` | `https://listen.song-nextdoor.workers.dev` | The website. Also in `site/src/settings.ts`: a test compares both. App links come from it too, so a new address needs a new build |
| | `ONE_TAP` | true | Section 7.6 |
| | `SONGS`, `MAIL` | empty | The catalogue and the project's mailbox (section 9) |
| `site/src/settings.ts` | `APP_CLIPS`, `APP_OLDEST` | empty, `1,1` | Section 7.4 |
| | `APP_ID`, `APP_FINGERPRINTS`, `APP_TEAM` | id set, others empty | The website's half of app links (section 11) |

**Permissions.** INTERNET and MODIFY_AUDIO_SETTINGS remain. The finished app may also show ACCESS_NETWORK_STATE and `com.songnextdoor.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`, which Android's own libraries add. With background sound come FOREGROUND_SERVICE and FOREGROUND_SERVICE_MEDIA_PLAYBACK. Tests 3 and 49 keep this list. `expo-audio` brings WAKE_LOCK along through Android's player library. `app.config.ts` blocks it, and the library then only writes a warning. **Before step 6 decide this again:** it may be what keeps a song from the web going with the screen off.

**Calls to the web** go through `call()` or `QUIET` in `src/apple/tools.ts`: no cookies, nothing kept by the phone. React Native keeps no cache on Android. On an iPhone the plugin `plugins/no-url-cache.ts` gives the app a cache without any room.

### 4.5 Pages and tabs

Each tab has its own pile of pages, so a song opened in Search stays in Search, and the tabs and mini-player stay visible on every page. The names in brackets are part of the folder names:

```
src/app/_layout.tsx                                 the outer pile: tabs, and the player over them
src/app/player.tsx  welcome.tsx  selfcheck.tsx      full player, first start, self-check (test builds only)
src/app/+native-intent.tsx  +not-found.tsx          turns the website's links into the app's; anything unknown leads Home
src/app/(tabs)/_layout.tsx                          the three tabs, with the mini-player above the bar
src/app/(tabs)/(home,search,library)/_layout.tsx    one pile per tab
src/app/(tabs)/(home,search,library)/…              in all three tabs: song/[id], artist-song/[id], list, mix, shared
src/app/(tabs)/(home)/index.tsx
src/app/(tabs)/(search)/search.tsx
src/app/(tabs)/(library)/…                          library, liked, history, numbers, playlist/[id], settings, about, app-privacy, licences
```

| Address in the app | What it shows |
|---|---|
| `/song/1073359419` | The page of a listed song |
| `/list?singer=Arijit+Singh`, `/list?film=Aashiqui+2&of=1073359419`, `/list?language=Tamil` | The songs of a singer, film or language. `of` is a song of that film, because some film names belong to more than one film |
| `/list?best=hi-1990`, `/list?chart=india` | The best known songs of a decade; songs lately on Apple's India chart |
| `/mix?number=1` | A mix of today |
| `/shared?list=…` | A playlist that came in a link. The letters are those of the website's link |
| `/numbers` | "Your songs in numbers" |
| `/search?type=1` | Search with the keyboard open. The page takes the `type` away again |

**Links.** The website's addresses have one meaning, and `asked` in its `address.ts` knows it. The app uses the same function for links from outside and for the names on the song page (`moreOf`): see `src/links.ts` and `src/app/+native-intent.tsx`. A page that only the website has opens in the browser, but never `/list` or an address below `/song/`: the browser would send it straight back. `/?find=…`, the website's page of all finds, opens Home. A shared playlist whose `#` a program has written as `%23` opens too (`mended` in `address.ts`). The same address twice within five seconds opens once. A link that opened the app has its tab's first page behind it (`anchor` in the layouts).

**Sharing** sends `ADDRESS` with `songPage(title, id)`, for example `/song/tum-hi-ho-1073359419`. Chart songs and songs that have left our list have no page on the website: `songLink(id, chart)`. Liked songs and playlists travel inside the link itself, the first 200 listed songs at most, at `/list#<code>`, and nothing goes to our server. Artist songs are not in such a link.

**Fonts.** A phone app cannot set how wide the letters of a font are, and phones do not read `.woff2`. So `tools/fonts.py` cuts the website's title font into three files, 49 KB each. `src/parts/sign.tsx` paints a title in the letters that `sign.ts` chooses.

### 4.6 Traps

| Trap | What to do |
|---|---|
| Opening the real 14,634 songs in Jest takes seconds and can pass its limit of five | Open them once for each test file, with a limit of 60 seconds. Tests that need no real song take the nine made-up ones of `site/test/small.ts` |
| Node cannot load `rank.ts` by itself ("parameter property is not supported") | Tools read the data files, and tests compare the result with the website's functions |
| `site/src/settings.ts` cannot be imported outside Vite | Read it as text, as `src/rules.test.ts` does |
| A normal build must not hold test code | Write `process.env.EXPO_PUBLIC_TEST` out in full. `tools/look.mjs` checks the result |
| Expo replaces `fetch` with its own. We found no handling of `cache` in it, and `keepalive` does nothing | `QUIET` in `src/apple/tools.ts`. For a random id use `randomUUID()` from `expo-crypto` |
| `expo-image` stores pictures on the phone by itself | `cachePolicy="none"` for covers, and never `placeholder` for a picture of Apple's |
| A font of our own together with `fontWeight` shows the phone's font on Android | Painted titles set no weight |
| `expo-audio`: reading `playlist.loop` on Android is the one property that does not run on the main thread. Seen in its code, not tried | Our own state keeps the repeat setting |
| `expo-audio` on an iPhone: putting a song in after the one that plays starts that one again. It also reports no error for a song that does not load | `player/phone-sound.ts` works around both (section 8.2) |
| `expo-audio`: a playlist does not store songs on the phone, and on Android it ignores `headers` | Section 8.3 |
| Without `setActiveForLockScreen`, Android stops background sound after about three minutes | It is switched on with the first play |
| `expo-audio` says its media controls need the notification permission. Android's own guide says that media controls are free of it | Do not ask for it. Check the controls in test 43 |
| Android cuts a text at its line box: the tail of a "g" in a painted title, the top of Hindi letters in large type. A browser does not show it | `overflow: "visible"` in the style of the text |
| A box with only some of its sides drawn, and round corners, is a few dots on Android 7 | Draw icons from short lines (`HEART` in `parts/icon.tsx`) |
| A radial gradient on the sky of Home. With its middle outside of the picture (`at 85% -10%`) Android puts it into the middle of that side. With its middle on the edge (`at 85% 0%`) the emulator of Android 16 itself ended at the first start of the app, three times of three (commits `c939655`, `f180bfa`), and Android 7 drew it well. The build before (`195417f`) ran there two times of two. We found it by leaving things out, without a message from the emulator | A linear gradient, as on all walls: with it Android 16 starts the app (`69ee66b`). `theme.test.ts` watches that it ends before the picture does |
| Two texts beside each other in a box with `flexWrap`: Android measures them a little too narrow, and the second one falls into a line of its own | One text with a second one inside, as in the language buttons of Search. Urdu in front turns the line round, so an unseen `\u200e` stands before it (not yet seen on a phone) |
| A tap on a panel while the keyboard is open only closes the keyboard, if the page below the panel scrolls without `keyboardShouldPersistTaps="handled"`. The panel's own setting is not enough | Every page whose songs or buttons open "Add to playlist" has it. `test/keyboard.ts` looks at everything around a field |
| `renderToHardwareTextureAndroid` on the sky of Home was suspected first. The emulator of Android 16 ended without it too | It stays out: Android 7 drew Home hardly faster with it |
| When the phone's letter size changes, Android makes the app anew, and it opens on Home | Normal. Nothing is lost |
| An emulator on an ordinary computer cannot start our ARM file unless the libraries are packed (`expo.useLegacyPackaging`) | Build for `x86_64` there. We did not find out more |
| Android's own backup is on and stops above 25 MB | Only the database lies outside the cache folder (section 5) |
| A file `.easignore` replaces every `.gitignore` | Never add one: `data/` and `permissions/` would be uploaded |
| `android/` and `ios/` stay from the last build, also its switches | Delete the folder before you build with other settings |
| Pushing files in `.github/workflows` can be refused for lack of a permission | Then the owner adds the file on GitHub's website |

### 4.7 Trying it out

**First:** `npm ci` in the repo and in `app/`, then `npm run data` in `app/`.

**In a browser,** the quickest way to see a page. It makes pictures of the real pages with a pretend phone around them:

```bash
node app/tools/look/look.mjs /library "/song/1073359419>Share"
```

`all` takes every page, `serve` opens them at `http://localhost:8099`. `WIDTH`, `TEXT=2`, `DARK`, `CLIPS=off`, `LIBRARY=new|empty|few` and `OFFLINE=1` change the phone; the head of the file has the whole list. It needs Chromium, and the internet for the first time. **It is not a phone:** letters, sound, speed and the badge can look different there. A folder that `app.config.ts` needs must also be named in its `copyApp()`.

**On a phone or emulator.** The commands stand in the head of `.github/workflows/checks.yml`. We built with Gradle directly (`app/README.md`), and nobody has run this one yet:

```bash
rm -rf android && EXPO_PUBLIC_TEST=1 npm run android -- --variant release
```

**With a site.** Your computer stands in for the website. In the repo: `npm run dev -- --ip 0.0.0.0`. Then build with `EXPO_PUBLIC_TEST=1` and `EXPO_PUBLIC_SITE` set to `http://10.0.2.2:8787` for an Android emulator, `http://localhost:8787` for the iPhone simulator, or the computer's address in your Wi-Fi for a real phone. Only test builds may use plain `http`. We have not tried this yet.

**In Jest.** Phone code does not run there, so each part has a stand-in:

| Part | Stand-in |
|---|---|
| A page inside the app | `src/test/pretend.tsx` makes the whole app with pretend parts. Links: `src/test/phone.ts` |
| `expo-sqlite`, the cache folder, sound, the catalogue | `sqlite.ts`, `disk.ts`, `sound.ts` and `catalogue.ts` in `src/test/` |
| A whole story, with restarts | `src/whole/phone.ts`: the real `makeApp()` and the real pages, on a pretend phone and a pretend web |

---

## 5. What is stored on the phone

**One database,** `library.db`, with `expo-sqlite`. `src/store/tables.ts` makes it, and `PRAGMA user_version` counts its steps.

```sql
CREATE TABLE songs (key TEXT PRIMARY KEY, title TEXT NOT NULL, singers TEXT NOT NULL, film TEXT NOT NULL, year INTEGER NOT NULL, language TEXT NOT NULL);
CREATE TABLE likes (key TEXT PRIMARY KEY REFERENCES songs (key), at INTEGER NOT NULL);
CREATE TABLE skips (key TEXT PRIMARY KEY REFERENCES songs (key), at INTEGER NOT NULL);
CREATE TABLE history (key TEXT PRIMARY KEY REFERENCES songs (key), at INTEGER NOT NULL);
CREATE TABLE playlists (id INTEGER PRIMARY KEY, name TEXT NOT NULL, made INTEGER NOT NULL);
CREATE TABLE playlist_songs (playlist INTEGER NOT NULL REFERENCES playlists (id) ON DELETE CASCADE, key TEXT NOT NULL REFERENCES songs (key), place INTEGER NOT NULL, PRIMARY KEY (playlist, key));
CREATE TABLE settings (name TEXT PRIMARY KEY, value TEXT NOT NULL);
```

- `songs` keeps title, singers (a JSON list), film, year and language as they were when the song was stored. A song that later leaves our list stays readable in the library.
- `history` gets a listed song when its page opens, and an artist song when it starts to play. It has one row per song, the newest 200. `skips` keeps 30 days. A song that nothing points to any more is deleted from `songs`.
- `settings` holds, by name:

| Name | What |
|---|---|
| `welcome`, `languages`, `usual_app` | `done`; `hi,ta`; the music app of section 7.6 |
| `send`, `question` | `yes` or `no` to section 7.5, missing: not asked; when the question was passed over |
| `visit` | `{"songs": [Apple song numbers, newest last, 50 at most], "tap": time of the last tap in the app}` |
| `list`, `chart` | Version and day of the song list in the cache folder; the last answer of `/api/new` with its time |
| `charts` | The last answers of `/api/new?chart=…` for the chosen languages, each with its time |
| `save_data`, `player` | `yes`; the queue, its place and its modes |
| `send_plays` | Kept free for section 9.4. Nothing uses it yet |

- Every change of more than one table runs in one transaction. Times are milliseconds since 1970. A time that is still to come, from a clock that was wrong, becomes now.
- **A no to section 7.5 counts at once,** even if a full phone cannot write it. It then holds until the app ends.
- **Later versions** change the tables in numbered steps at the end of `STEPS`. A step that was released never changes again. After a new step, `MAKE_DATABASE=1 npx jest src/store/released.test.ts` keeps a small database of that version as a test file.
- **A file that cannot be used:** a broken one gets another name and stays on the phone, and a new library begins. One from a newer version of the app is not touched. The app then works from memory, and Home says so.

**The cache folder** (`Paths.cache`) holds everything that can be loaded again. The phone may empty it at any time, and the app must then still work:

| Folder | What |
|---|---|
| `songs/<version>/songs.json` | A newer song list than the built-in one |
| `next/<version>/<n>.json` | Next songs, as on the website. All 256 files together are about 18 MB, unpacked |
| `catalog.json` | The last list of artist songs |
| `sound/` | Artist songs and their covers, 200 MB at most, the longest unused deleted first (step 6, not built) |

A file is written under another name first, checked, then renamed. A half-written file is never used.

**Save and restore.** "Save my library" writes one JSON file and opens the phone's share window. "Restore" reads one:

```json
{"app": "song-next-door", "format": 1, "made": "2027-02-01T10:00:00Z",
 "songs": {"a:1073359419": {"title": "Tum Hi Ho", "singers": ["Arijit Singh"], "film": "Aashiqui 2", "year": 2013, "language": "hi"}},
 "likes": [["a:1073359419", 1801476000000]], "history": [], "playlists": [{"name": "Night", "made": 1801476000000, "songs": ["a:1073359419"]}]}
```

Restoring only adds, and never deletes. A playlist with the same name gets the songs that it does not have yet. The history fills only what is free of its 200 places. Skips and settings are not in the file. It is outside text: at most 5 MB, 20,000 songs and 500 playlists, keys and numbers checked, texts cut at 300 letters. If anything is wrong with it, nothing changes, and the app says "This file is not a saved library." Otherwise Settings says how much was added. On Android the shared file stays in the cache folder until the next save, restore or start, because the other app may read it late.

---

## 6. Songs and picks

### 6.1 Opening the song list
1. Home stands at once, with the search box at its top: a tap on it opens Search with the keyboard. Whoever types before the songs are there reads "Loading songs…"
2. The newest complete list on the phone opens. That is the one in the cache folder, unless it was made before the day `MADE` in `data.ts`. Otherwise the built-in one. A broken one is deleted. `rest` lets the app answer taps meanwhile.
3. Then the search runs for whatever was typed meanwhile.

### 6.2 A newer list
Once per start, the app asks the site for `/data/version.json`. If the version is new, its `songs.json` goes into the cache folder in the background, is checked (JSON, the same version inside, more than 1,000 songs), and is used **from the next start on.** While the app runs, rows stay the same.

**One exception:** the site keeps only its two newest versions. If a `next` file answers 404, the list on the phone is too old. The app loads the new list and changes over at once: songs on screen and in the visit are found again by their Apple numbers.

**Songs whose number changed** (`moved` in `songs.json`, `HANDOVER.md` section 5): before anybody sees the newly opened list, `songs.ts` lets the store give likes, skipped songs, history, playlists and the kept queue their new numbers, in one step (`src/store/moved.ts`). A restored copy and a saved visit get them too. Links and shared lists find the song by either number. Songs with a number from 900001 to 999999 are not at Apple: `clips.ts` never asks for them.

**Publish the website before an app whose built-in list is newer.** Otherwise that app asks for next songs which the site does not have, and shows stand-ins.

### 6.3 Next songs
As on the website: `/data/<version>/next/<Apple song number modulo 256>.json`, each loaded once and kept in the cache folder. `deal` needs the lists of the last five songs of the visit (`NEWEST`).

### 6.4 Without a connection
If a list cannot be loaded within five seconds, the app works out a stand-in for that song with `fromClues`. Its reasons are the same film or album, the same singer, or "Popular in", and they are true.
- No error message. Cards on screen never change by themselves; the next set of cards tries the real list again.
- Votes on cards that were dealt with a stand-in are never sent: they would measure something else than our engine.
- Chart songs always have a list that was worked out on the spot, on the website too. That is not a stand-in, and votes on it count.

### 6.5 Chart songs
The app asks `/api/new` in the background, once per start and again after six hours. After no answer, the next search or song page asks again, but not before five minutes have passed. It keeps the last answer and uses it for 30 days when there is no connection. `addChart` adds the songs, 20 at a time, with a rest in between. A link to an unknown song waits for them, three seconds at most.

**The charts by language** (`/api/new?chart=kn`). The code is there, but since 29 December 2026 our server answers with no songs: see section 15.
- After India's chart the app asks for those of the chosen languages, one after the other. **Only after a yes to the question of section 7.5,** because a chosen language says something about the listener. Without a chosen language there is no call.
- Six hours and five minutes count here too, for each language. A new start within six hours takes the kept answer and does not ask.
- A link may name a chart: `/?song=<number>&chart=kn`, or a shared list (`readLink(…).charts`). Then `songs.wait(id, charts)` loads it, also without a yes, because the listener opened that link. Our server hears the language, never the song. Such an answer is not kept.
- `lib.charts` knows which chart a song came with. `share.ts` and `share-list.tsx` name it in links. The library does not keep it: for a song that is not in our list now, the link of a list names the song's own language, and the link of a single song names none.
- Home does not show these songs under "Lately on Apple's India chart". Search and the cards have them.

### 6.6 The visit
- As on the website, the visit is the songs that the listener opened, or liked on a card, newest last, and the last five count. Unlike there, **it is saved** and survives a restart. Only listed songs are in it: the engine does not know artist songs.
- **A new visit starts** when a song is opened from Search, a list, a playlist or a link, and the last tap in the app is more than four hours ago. The tap that ends the pause does not count. A song from a card or from "Next after …" on Home always continues the old visit.
- `skipped` in memory: only the skips of this run of the app. Each of them halves the scores of other songs by the same main singer and from the same film, and a month of skips would bury everybody.
- `shown` in memory: every song that was on a card in this visit, plus the skips of the past 30 days. It is emptied, except for the skips, when a new visit starts, and once more when `deal` gives fewer than five cards.
- **Back** shows the earlier page as it was left and does not change the visit. "Five more" on it first moves that page's song to the end of the visit.
- "Clear history" ends the visit too.

### 6.7 Mixes, numbers, decades, ideas
All of it is worked out on the phone by the website's files, and nothing is sent.
- **Mixes for you** (`src/mixes/`): on Home from five liked songs on, up to six, each with 30 songs and a reason for each. At most six are the listener's own. A mix is named after a singer, a language with its years, or "Something new". They stay the same all day; the day begins at 4 in the morning, and likes of today count from tomorrow, except on the first day. History does not count for them. "Keep as a playlist" adds the day to the name.
- **Your songs in numbers** (`/numbers`): from ten songs on that were liked, opened or put into playlists. Share sends a text without a picture, and needs a site address.
- **Go back in time** (`src/find/decades.tsx`): a decade of a language has a door only if it has 20 songs or more.
- **Ideas for a playlist** (`src/find/suggest.tsx`): under the songs of a playlist, five with a reason and "Add", and "Five others". An empty playlist gets "Songs to begin with".
- **Next door** (`src/find/related.tsx`): singers or films next door, at the end of a list, eight at most.

---

## 7. The screens

### 7.1 What is on them

| Screen | What is on it |
|---|---|
| **Welcome**, first start | 1. Languages, several or "Skip". 2. "Where do you listen to full songs?": YouTube, Spotify, YouTube Music, Amazon Music, JioSaavn, Apple Music, "Ask me each time". 3. The question of section 7.5. Question 2 is missing without `ONE_TAP`, question 3 without a site. It comes again until the last one is answered or passed over. A link that opened the app shows its song first, and Welcome comes at the next start |
| **Home** | From top to bottom: name and search box. Notices, if there are any: trouble with the library, "Please update the app". "Next after *title*", five songs with their reasons, or without a visit the six `EXAMPLES` under "Try one of these". "Mixes for you". "Full songs by artists" (if there are any). For each chosen language "Best known in *language*", 12 songs and "All". "Go back in time". "Lately on Apple's India chart", only songs that our list did not have. Whoever chose no language gets the first three of `LANGUAGES` |
| **Search** | Search box. Five songs from `find` on every pause in typing (80 ms), up to three films and three singers or composers whose name, or a word of it, begins with the typed text, and artist songs. Chart songs that come late stand below as "More songs". The sentence of `nothingFound` appears only if all of these are empty. Before typing: the last five finds (kept only while the app runs), `LANGUAGES`, decades, the chart |
| **Your songs**, in the code `library` | "Liked songs", "History", a wall that leads to "Your songs in numbers", and the playlists. A wheel at the top leads to Settings |
| **Playlist, Liked songs** | Search inside from ten songs on. "Edit" in a playlist: move, take out, rename, delete, with "Undo". Share. Below a playlist, ideas for more songs |
| **Song page** | On a wall of the song's colour: painted title, film, singers, year, language, "Explicit". Cover, "Hear a clip", badge with "provided courtesy of iTunes". "Open in app", Like, "Add to playlist", Share. Film and singers lead to their lists where `moreOf` has an address for them, the language always. Below: five cards and "Five more" |
| A card | On a wall of its own colour: painted title, `nextFacts`, the reason, cover, clip and badge as above, Like, Skip, "Open in app". A tap on its front goes to that song |
| **List** | The songs of a film, singer, language, decade or the chart. A language has a row of its decades. Below it, singers or films next door |
| **Mix** | Its 30 songs with their reasons, and "Keep as a playlist". The page stays as it was opened |
| **Your songs in numbers** | Songs, singers, films, languages, decades, and Share |
| **A shared playlist** | The songs of the link, how many of them we do not have, and "Keep this playlist" |
| **Artist song** | Our own cover or a tile, title, artist, "Play", Like, "Add to playlist", Share, "Report this song", more songs by this artist |
| **Mini-player, player** | Section 8 |
| **Settings** | Languages, usual app, the question with today's answer, "Save data" (only with the player), "Save my library", "Restore", "Clear history", About, Privacy policy, Licences, Contact, version and build. All of these pages are in the app itself |

- Every row in a list has: tile, title, `shortFacts`, and a menu with Like, "Add to playlist" and Share, for an artist song also "Play next" and "Add to queue". A tap opens the song page. For an artist song in a list, a tap plays it.
- **Tile:** the first letter of the title and the pattern of its decade, on the colour of its wall (section 7.7). It stands where other apps show a cover, and on a song page without clips too.
- **Walls:** one `Paint` for the whole run of the app. Songs from one film share a colour, two different songs on a page never do, and a song keeps its colour when it is opened. Artist songs take the sum of the letters of their id, modulo 6.
- **Home's five cards** come from `deal`, but they carry no Like or Skip and do not go into `shown`. They are dealt again only when the newest song of the visit has changed.
- **A song that has left our list** is in the library, but has no row, and most of the website's functions need one. Its page is made from the table `songs`: title, film, singers, Like, "Add to playlist", "Open in app", and the line "This song is no longer in our list." No cards, no clip, no Share, and it goes neither into the visit nor into the history.
- If the site has no address yet (`SITE` is empty): no Share button, no chart songs, stand-in lists only. Everything else works.

### 7.2 What happens when

| The listener | On screen | Visit and library | Sent, if the answer was yes |
|---|---|---|---|
| opens a song from anywhere | its song page, five new cards | end of the visit, history | nothing |
| taps Like on a card | the card says "Liked" and the words of `answer`, nothing moves | end of the visit, liked songs | `like` |
| taps Skip on a card | the card says "Skipped" and the words of `answer`. Its text and wall fade, its badge does not | skips | `skip` |
| taps "Five more" | five new cards | no change | nothing |
| starts a clip on a card | the button says "Stop" | no change | `clip` |
| taps the badge or "Open in app" of a card | the other app opens | no change | `open` |
| taps Like at the top of the song page or in a list | the heart is filled; a second tap empties it | liked songs only | nothing |
| taps clip, badge or "Open in app" at the top of the song page | as on a card | no change | nothing |

A vote on a card cannot be taken back, as on the website. The song itself can be taken out of the liked songs. Votes come only from cards on a song page, never from Home or a list.

### 7.3 Apple's clip, cover and badge
- Section 7.5 of `HANDOVER.md` holds word for word: which addresses are accepted, at most 15 calls a minute, one minute of quiet after an error, no cover or clip without a badge link. `apple.ts` does all of that.
- **Cover:** as in `site/src/apple-parts.tsx`: first the same picture at 264 pixels, and Apple's own address if that one fails.
- Several song pages can lie on top of each other. Only the page in sight calls `want`.
- **Room:** the place of cover and clip is there from the start and stays, so nothing moves when Apple answers or has nothing.
- **Badge:** the exact file of the website, at least 30 high with space around it, label "Listen on Apple Music". Compare its look on both phones with the website. If `expo-image` draws it wrongly, show the same file with `react-native-svg`. Never convert or redraw it.
- **Clip:** one `createAudioPlayer` for the whole app, made at the tap and released at the end. Before it: `setAudioModeAsync({ playsInSilentMode: true, interruptionMode: "doNotMix", shouldPlayInBackground: false })`. With this mode, other apps go on playing afterwards. Never call `setActiveForLockScreen` for it. It stops when it ends, when its page loses sight, when the panel opens, and when the app leaves the screen (`AppState`).
- Starting a clip pauses an artist song, which stays paused until the listener starts it again. An artist song that starts, also from the lock screen, stops the clip.

### 7.4 The off switch
**Clips need two yeses:** the build must have them (`clips` in `app/app.config.ts`), and the website must allow them. So the website can only take clips away from a build, and never bring them into one that a store has seen without them. The website's build writes `/app.json`:

```json
{"clips": {"android": false, "ios": false}, "oldest": {"android": 1, "ios": 1}}
```

- `clips` comes from `APP_CLIPS` in `site/src/settings.ts`, which the owner sets to `android`, `ios` or `android,ios`. For tests on your own computer, `VITE_APP_CLIPS` takes its place while building. A build without clips writes `false` for both. So the owner's switch for the website (`VITE_CLIPS=off`, or `npm run deploy-without-clips`) takes the clips off the app too, within an hour.
- The app asks at every start, and again when the last answer is more than an hour old and a song page opens, the app comes back to one, or the hour ends on an open one. **Without an answer it is "off".** Clips, covers and badges appear only while a yes is less than an hour old. The answer is never stored: without a connection, no clip could play anyway.
- With clips off, the app makes no call to Apple. "Open in app" may then name its services, Apple Music included.
- `oldest` comes from `APP_OLDEST` (Android, iPhone). A build with a lower `versionCode` or `buildNumber` shows "Please update the app" at the top of Home. Nothing else stops working.
- Tests use a pretend answer. Test 33 needs the real file.

### 7.5 The question about likes and skips
Apple wants a clear yes, even for data that names nobody. Both buttons look the same, and nothing is chosen beforehand:

> **May the app tell us which picks you like?**
> If you say yes, it sends us the song when you like or skip a pick, play its clip or open it. We learn if our picks are good. We cannot tell who you are, and we delete it after 180 days. It also asks us for new songs in the languages you chose.
> **[Yes, send it]  [No, keep it on my phone]**

- No answer means no. It can be changed in Settings at any time, and a no counts from that moment on.
- With a yes, send the same body as the website to `POST /api/event` (section 8.1 of `HANDOVER.md`), and ignore the answer (`src/apple/votes.ts`). `sid` is new at every start of the app and with every new visit, and is never stored. The server accepts calls without an `Origin` header, as an app sends them.
- With a yes, the app also asks for Apple's charts of the chosen languages (6.5). The server stores nothing of that.
- The report then counts votes from the website and the app together.

### 7.6 "Open in app"
- The same words as on the website. They fit here too: the songs of artists play in full in this app, and this button leads to another one.
- With a usual app chosen, one tap opens it at the search for title and main singer, with the addresses of section 7.6 of `HANDOVER.md`. For Apple Music, it is the link of the badge, or the search of section 7.5 of `HANDOVER.md` if there is no badge.
- With "Ask me each time", it opens a panel that covers the whole screen, with the names in plain text, no cover, no clip and no badge. As on the website, it does not name Apple Music while clips are on, because the badge is on the page below. The panel can also remember the choice.
- **Why one tap is allowed:** the listener chose the service, not we, and beside Apple's clip no service is named. This is our reading of Apple's rules, and the owner asks Apple about it. If Apple says no, or has not answered before the launch, set `ONE_TAP = false` in `src/settings.ts`: then the button always opens the panel.
- Open links with `Linking.openURL`. The phone picks the app or the browser. Do not ask which apps are installed.

### 7.7 Look and access
The look of the website since 25 December 2026 (`HANDOVER.md`, section 7.7). The colours stand in `app/src/parts/theme.ts`, and `theme.test.ts` compares every one with `site/src/style.css`; `sign.test.tsx` compares the room for titles with `site/src/song.tsx`. So whoever changes the website's colours has to change the app's too.

| | Light | Dark |
|---|---|---|
| Page, text, quiet text | `#fbf8f3`, `#1c1436`, `#594f78` | `#100d1f`, `#fff6e6`, `#bcb3d8` |
| Cards, soft areas | `#ffffff`, `#eee8f6` | `#1b1732`, `#29224a` |
| Lines, edge of what can be tapped | `#ddd4ea`, `#7d7199` | `#362e5c`, `#8075ab` |
| Yellow, text on it | `#ffc31f`, `#1a1230` | `#ffc31f`, `#1a1230` |
| `lamp`: the current place, a heart | `#1c1436` | `#ffc31f` |
| Text on a wall | `#1c1436` | `#fff6e6` |
| Walls 0 to 5 | `#ffb3c6` `#ff9b55` `#bddb82` `#6bb8ea` `#5ecaa8` `#cbb0f2` | `#842a56` `#843a11` `#33601f` `#1a5490` `#0c5759` `#4c35a3` |
| `deep`: where a wall fades to | `#ffd3de` `#ffd0a8` `#dcefb8` `#b5def8` `#b0ead6` `#e4d5fb` | `#35122e` `#3a180e` `#142c19` `#0f224c` `#0a2935` `#201851` |
| `foot`: buttons on it | `#ff8fab` `#f5813a` `#a3c95f` `#4ba3dd` `#3fb591` `#b491e8` | `#9e3d6c` `#9b4c1d` `#44772c` `#2766a4` `#17696a` `#5e45b6` |
| `glow`: large signs, bars | `#d6336c` `#c94f0a` `#4e8a12` `#1467b8` `#0d7f6d` `#6a3fd0` | `#ff6fa5` `#ff9142` `#a6e05a` `#5fb4ff` `#3fdcc0` `#a78bff` |
| `rim`: lines around it | `#f0799a` `#e58344` `#8db546` `#4a9bd4` `#3aab8a` `#a37fdf` | `#b8487d` `#bd6330` `#5c9a3a` `#3b82c4` `#2a8f8b` `#7c62d6` |
| `tint`: words in its colour on the page | `#8c1c47` `#853407` `#365f0c` `#0f4b86` `#0a5a4e` `#4c2a9e` | `#ffc6da` `#ffd2af` `#d6f2b0` `#c3e3ff` `#b4f2e4` `#dacfff` |

- **Walls fade.** A card and a tile go from `wall` to `deep`, a head of a page from `wall` to the page. React Native draws them with `backgroundImage`; a plain `backgroundColor` lies below, in case a phone does not. The page of a song has light behind its picture. Corners: 8 for buttons, tiles and covers, 16 for cards. Between two things 8, from the edge of the screen 16.
- **Yellow is only for the app's own voice:** the main button of a page, "Five more", the clip of the song on screen and of the first card, "Play", and in the dark the current place.
- **Artwork of our own:** a tile has the first letter of the title and the pattern of its decade, the same as on the website. The app has no way to draw the website's `art.svg` without another package, so `node app/tools/patterns.mjs` makes small pictures of it in `assets/patterns/` (0.4 MB) and `parts/patterns.ts`. `sign.test.tsx` fails if the drawings or the colours have changed since. Decades and mixes are doors with the same patterns.
- **Painted titles** with `Sign`: `room` 0.38 for the song on screen, 0.28 for the first card, 0.26 for the others, as on the website. Page titles and headings are in the same font, everything else in the phone's own. Tamil, Telugu and other scripts fall back to it by themselves.
- **The reason** is a sign on the upper edge of its card, and a line joins it to the card before.
- **A list** has no lines between its songs. Its head has a picture, the name and the buttons (`parts/board.tsx`). An empty page has five doors, one sentence and one yellow button.
- **The bar at the bottom** has the signs of the website: door, lens, heart. The current place has a line over it too, so it does not depend on its colour.
- **While the app starts** (`expo-splash-screen` in `app.config.ts`): the door on the colour of the page, light or dark. `tools/pictures.cjs` draws `start-light.png` and `start-dark.png`, and `config.test.ts` compares the colours with `theme.ts`.
- **Light or dark** follows the phone. The website is dark unless the visitor chooses "Light".
- Cards 2 to 5 look alike in every way, because the report compares how people like them. Nothing moves by itself.
- Everything that can be tapped is at least 48 by 48 and has a label for the screen reader. Text grows with the phone's setting, up to twice the size (titles of pages up to 1.3 times), and nothing is cut off at a width of 360. Painted titles do not grow: they already fill their wall. A quick second tap on the same button does not count.
- Android's Back closes a panel first, then goes one page back, then leaves the app.

---

## 8. The player (step 5)

Only for artist songs. **It is built, but it is not in a public release** until step 6 is finished: `player` in `app.config.ts` is true in test builds only. While it is false there is no "Play" button, no mini-player, no artist song anywhere and no background sound. A test build plays three short sounds that we made ourselves (`assets/test-sounds/`), with a pretend catalogue in `src/test/catalogue.ts`. Their keys are `o:test000001` and so on.

### 8.1 What it does
- **Mini-player** above the tabs: tile, title, play or pause, next. A tap opens the player. It is there as soon as an artist song was started, also after a restart, then paused at the old place. The place is kept about every ten seconds.
- **Player:** cover, title, artist, a bar to move in the song, previous, play, next, shuffle, repeat (off, all, one), sleep timer, the queue, Like, "Add to playlist".
- **Queue:** the list in which the song was tapped, with that song on. In a playlist with both kinds, only the artist songs. "Play next" and "Add to queue" in the menu of a song; a song that is waiting already moves. At the end the last song stands paused at its start.
- **Shuffle** mixes what comes after the current song, each song once. Off: back to the list's order from the current song on.
- **Previous** goes back to the start of the song if more than three seconds have played, otherwise to the song before. Previous and next also start a paused player.
- **Sleep timer:** 15, 30, 45 or 60 minutes, or the end of the song. If its time ran out during a pause, a tap in the app starts the music as usual. A start from outside, by the lock screen, a headset or the end of a call, does so only when the time ran out two minutes ago or more. So a call that nobody took does not start the music again.
- **Lock screen and notification:** title, artist, our cover, previous, play, next.
- **Phone call, another app's sound:** pause. After a call it goes on by itself, unless a clip has started since; after another music app it does not. **Headphones pulled out:** pause (the library does that by itself).
- **Clips:** a clip pauses the song, which stays paused. A song that starts, also from the lock screen or a headset, stops the clip.
- **No connection:** "Could not play this song. Check your connection." with "Try again", which goes on at the same place. If the song is gone (404), it goes on to the next one, three in a row at most.
- **A song that leaves the catalogue** leaves the queue too.

### 8.2 How it is built
The library hides behind an interface of our own, `Sound` in `src/player/sound.ts`, with one real version (`phone-sound.ts`, `expo-audio`) and a pretend one for tests. Queue (`queue.ts`), shuffle, repeat and timer (`player.ts`) are our code and are tested with the pretend one. Pages take `player/parts.tsx`.

- `createAudioPlaylist` of `expo-audio`, not `createAudioPlayer`: its list is the phone's own, so the next song follows without a gap and the buttons on the lock screen work while our code sleeps.
- Before every start: `setAudioModeAsync({ playsInSilentMode: true, interruptionMode: "doNotMixPersistent", shouldPlayInBackground: true })`, because a clip may have changed the mode.
- `playlistStatusUpdate` brings place, length and, on Android, an `error`. `trackChanged` brings the new place in the list. The words on the lock screen are renewed only when the song has changed.
- The sleep timer is checked in these events. Ordinary timers can sleep with the screen off.
- **Every new list is a new playlist.** The old one is silent at once and goes when the new one is heard.
- **An iPhone** says nothing about a song that does not load: after 20 seconds the app asks the server for it. It jumps to a place only once the song is loaded. A playlist that the phone itself had paused is replaced at our next pause, or the phone could start it again later.

All of this follows from reading the code of `expo-audio`. Nobody has heard it yet (tests 42 and 43).

### 8.3 Little data, and the next song at once (step 6, not built)
- The tapped song plays from its web address at once. As soon as it plays, the **next one song** is loaded into the cache folder. When it is complete, the file takes the place of the web address: `insert(file, index + 1)`, then `remove(index + 2)`. Never load more than one song ahead.
- **Open question:** on an iPhone, `insert` after the running song starts that song again (section 4.6). `phone-sound.ts` takes the later songs out and adds them again instead. Try on an iPhone if that is enough for this swap.
- A song that is in the cache folder plays from there.
- "Save data" in Settings takes the small file of every song. This part is built.

---

## 9. Artist songs (step 6)

Built so far: the app reads the catalogue, checks it, and shows its songs (`src/player/artists.ts`). `SONGS` is empty, so there are none. Everything else in this section is open.

**Do not go on before the owner says that a lawyer has approved the permission form and has answered the question about words and tune** (section 10).

### 9.1 Where things are
- **Songs:** Cloudflare R2, behind an address of our own such as `songs.example.in`. R2's own test address is not meant for this. No streaming format is needed: `.m4a` files, asked for in pieces, start fast.
- **Catalogue:** `catalog.json` at the same address, kept for five minutes. Its address is `SONGS` in the app's `settings.ts`. While that is empty, there are no artist songs. The app asks for it once per start, without the phone's own cache, and keeps the last answer in the cache folder. **Before `SONGS` is set,** the privacy text must name that address and the counting of plays: `src/pages/app-privacy.test.tsx` fails until it does.
- **Permissions:** the folder `/permissions/` with the signed papers and `register.json`. It is in `.gitignore`, and the launch check fails if git knows a file in it. The owner keeps a second copy.

```json
{"P0001": {"artist": "Name on the paper", "songs": ["Title"], "rights": ["recording", "tune", "words"], "signed": "2027-03-01", "until": "2032-02-28", "places": ["IN"], "paper": "P0001.pdf"}}
```

A song may be added only if its title and artist are in the entry, all three rights are there, `until` has not passed, and India is among the places.

```ts
interface Catalog { format: 1; made: string; songs: ArtistSong[] }
interface ArtistSong {
  id: string;         // ten characters, a to z and 0 to 9. Never used twice
  title: string; artists: string[];
  language: string;   // a code from songs.json
  year: number; seconds: number; explicit: boolean;
  high: string; low: string; cover: string; // file names, made from the content: "<hash>.m4a", "<hash>.jpg". cover "" for none
  proof: string;      // number in the register, "P0001"
}
```

The app drops an entry with anything wrong in it, and accepts files only from the catalogue's own address.

### 9.2 The tool
`npm run songs` on the owner's or agent's computer, with `ffmpeg`. The commands that touch the live storage are the owner's, like `npm run deploy`.

| Command | What it does |
|---|---|
| `add <folder>` | The folder holds the sound file, `cover.jpg` if there is one, and `song.json` with title, artists, language, year, explicit and proof. Refuses without a matching entry in the register. Measures the file, writes both versions and the cover into `songs/`, which is in `.gitignore`. A person must listen to the result and type "yes" (`--yes` in tests) |
| `check` | Every song in the catalogue has a proof that has not run out, both files, the right length and loudness |
| `publish` | The owner only. `check`, then uploads files first and the catalogue last |
| `remove <id>` | The owner only. Takes the song out of the catalogue, deletes its files, and tells the owner to empty Cloudflare's cache for them |

- **Two versions:** AAC, 128 kbit/s (about 1 MB a minute), and 64 kbit/s HE-AAC for "Save data". Ready-made `ffmpeg` often lacks the encoder for HE-AAC (`libfdk_aac`); then take AAC with 96. Both with `-movflags +faststart`, so that they start before they are complete.
- **Loudness:** −14 LUFS, peaks at most −1 dB, in two passes (`loudnorm`), once, when the song is added.
- **Is it really theirs?** Look the recording up with a sound fingerprint before accepting it (AcoustID is free only for non-commercial use, AudD costs money: ask the owner). A hit under another name means: do not add it, and ask.

### 9.3 Taking a song away
Indian law gives 36 hours after a complaint about copyright. `CONTACT` is a public page on GitHub and not made for this, so step 6 needs the project's own mailbox (`MAIL` in `settings.ts`). "Report this song" opens a mail to it with the song's id (built; it needs `MAIL`). The owner runs `remove`. The app drops the song at its next look at the catalogue, from lists, queue and cache folder. In playlists it stays as a grey line, "No longer available", which can be deleted.

### 9.4 Counting plays
Artists want to know how often their songs are played. It is a new purpose, so **ask again,** in the words of section 7.5: once, after the first artist song that has played for 30 seconds, and in Settings. The answer is stored as `send_plays`. With a yes, a song that has played for 30 seconds sends `POST /api/play` with `{"song": "k3x9m2p7qa"}`, once per start of the song. No `sid`, no time. The server checks size, id and the limit per address as for `/api/event`, and only counts:

```sql
-- worker/migrations/<the next free number>_plays.sql
CREATE TABLE plays (song TEXT NOT NULL, day TEXT NOT NULL, count INTEGER NOT NULL, PRIMARY KEY (song, day));
```

`npm run plays` prints songs and months for the owner. These are counts from people who said yes, not all plays. Say so to the artists.

### 9.5 Sharing
The website has no pages for artist songs. "Share" is to send the title, the artist and the address of the app's own store page. Today it sends "*title* by *artist*", because there is no such page yet.

---

## 10. What the permission must contain

This is a list for the lawyer, not a legal text. The questions for the lawyer are in `docs/OWNER.md`.

- In writing and signed, with the names of the songs. Each right that is given is named.
- The recording, the tune and the words are three rights. **Every owner of each** must agree: singer, composer, writer, producer, label.
- Which territory and for how long. If the paper is silent, Indian law assumes five years and India only.
- What is paid, even if it is nothing.
- That the app may stream the song, keep temporary copies on phones, change format and loudness, and show the cover and the artist's name.
- No cover version of a film song and no sample of another recording without the permission of its owners.
- How the artist can end it, and how fast we remove the song.
- An address where we can reach the artist. It stays in the private folder.

**The open question: words and tune.** Two texts do not fit together:
- The Copyright Act lets owners give licences for their own works (sections 30 and 33).
- In May 2026 the Calcutta High Court wrote, in a case about a label's licence, that a licence from a songwriter is void unless it goes to the heirs or to a copyright society (paragraph 83).

If the second one holds, not even the signature of an artist covers the words and tune that they wrote themselves, and the app needs a licence from IPRS, the society for songwriters. In its price list of 2025, a free service pays at least 1.5 paisa a play, plus a yearly minimum that the list does not name. For a similar kind of service it is ₹15 lakh. **That would end the idea of running this app at ₹0.**

A way that may be free of this, also for the lawyer to confirm: new recordings of traditional songs, and of songs whose writers died more than 60 years ago. The Act protects words and tune only that long.

---

## 11. The stores

The pictures for Google are drawn in the new look (`app/store/pictures.md`). The papers for both stores are written: `app/store/release.md` (the way, step by step), `android.md`, `ios.md` (every field), `pictures.md` and `review-notes.md`. `src/papers.test.ts` checks lengths, words and numbers in them. Whoever changes what the app sends or shows also changes them.

| | Google Play (step 7) | App Store (step 8) |
|---|---|---|
| Account | US$25 once. Name, country and an email address become public | US$99 a year. From India only through the Apple Developer app on an iPhone, iPad or Mac |
| Before the launch | New personal accounts: a closed test with at least 12 people for 14 days without a break | TestFlight, then review |
| Build | App bundle, `targetSdkVersion` 36 or newer, which Expo 58 sets. Libraries must fit 16 KB pages | Made by Expo's build service, no Mac needed |
| Slow rollout | **Only for updates.** The first release reaches everybody in India at once, so the closed test counts | The same: seven days, updates only |

- **Clips at the launch:** only if Apple has said yes, or the owner decides it without an answer. Otherwise the app goes out without them, as it is set now. A build gets them with `clips = true` in `app.config.ts` and a higher build number (section 7.4).
- **Build numbers:** `versionCode` and `buildNumber` go up by one with every upload. Write each one with its date into `app/RELEASES.md`.
- **India only** in version 1: our permissions are for India, and so is the song list.
- **Privacy answers,** both stores: no account, no tracking, no adverts. If the listener says yes: "app activity" (Google) and "product interaction" (Apple), optional, not linked to a person, not shared, encrypted on the way, deleted after 180 days.
- **Privacy page:** `src/privacy-text.ts` is the one source for the page in the app and for `/app-privacy` on the website. After a change, set `CHANGED` and run `cp app/src/privacy-text.ts tools/app-privacy-copy.ts` in the repo.
- **Age:** in India's privacy law everybody under 18 is a child, and Google adds rules for apps made for children. The cautious choice in Google's form is "18 and over". The owner decides, best with the lawyer.
- **Background sound** (only with step 6): Google wants a form and a short video that shows the listener starting a song and leaving the app.
- **Pictures and texts:** no cover of a listed song, no other service's name or logo, no "Spotify", no "all songs free". Say plainly: 30-second clips, full songs open in your own music app. Numbers only from `docs/results.json`.
- **Notes for the reviewers:** what the clips are and where they come from; that `/app.json` can switch them off; that the library works without a connection; from step 6 on, that every full song has written permission, which can be shown.
- **App links:** the app takes over addresses that begin with `/song/`, and exactly `/list` and `/list/`, where shared playlists are (`/list#<code>`). Android looks at the path and not at what follows a `?`, so every other page of the website stays in the browser, also chart songs (`/?song=`). `app.config.ts` makes both halves of the app (`intentFilters`, `associatedDomains`) from `ADDRESS`, and none while it is empty. The website's half, the two files in `/.well-known/`, comes from `APP_ID`, `APP_FINGERPRINTS` and `APP_TEAM` in `site/src/settings.ts`. The owner gets the last two from the stores.
- **After the launch:** watch the crash figures that Google and Apple show by themselves. Updates go to 5% first, then 20%, 50% and all, with at least a day in between. Stop if the share of crashes grows.
- **Signing key:** Expo's build service makes and keeps it, for both stores. Never in the repo, never in a chat.

---

## 12. Steps

One step at a time. After each: run the checks of section 13, commit, and write the owner three lines into `docs/NOTES.md`: what works now, what you did not check, what comes next.

**Do not wait for a phone.** Tests by hand (*H* in section 13) hold up no step. Those that are open stand on a list in `docs/NOTES.md`. **Tests 6, 18, 33 and 34 must be done before the launch,** and test 43 too if the player goes out. The risk: if the app is too slow on a cheap phone, we learn it late. So everything that opens the song list is inside `songs/`, where it can be exchanged. An emulator does not replace a cheap phone.

| Step | State | What is left, and who can do it |
|---|---|---|
| **1. Start and proof** | Built. Tests 1 to 4 pass, test 5 on Android too | Test 5 on an iPhone, and test 6 on a cheap Android phone: the owner |
| **2. Find songs** | Built. Its J tests pass | Test 16 in a build with `EXPO_PUBLIC_SITE`; without a site it passed. Test 18 by hand |
| **3. Library** | Built. Tests 19 to 23 pass | Nothing. A saved file should once go from one real phone to another |
| **4. Clips and other apps** | Built, and off in builds for the stores | Tests 33 and 34 by hand. Apple's written yes: the owner. Only then `clips = true` in a new version |
| **5. Player** | Built with test sounds, and off in builds for the stores | Test 42 in an emulator, test 43 by hand |
| **6. Artist songs** | Built: reading and checking the catalogue, its pages, "Save data" | **Not before a lawyer has approved the form** and has answered the question about words and tune (section 10). Then an agent: the storage, the tool, loading ahead, taking songs away, counting plays, sharing. Tests 45, 47 and 48, and the rest of 46 |
| **7. Android launch** | Built: About, Privacy policy, Licences, `/app-privacy`, app links on both sides, store texts and pictures, the check of a finished build | The owner, by `app/store/release.md`: website online, mailbox, account, first build at Expo, closed test, and the go. Tests 49 to 51 |
| **8. iPhone launch** | The code and the texts are there | The same for the App Store, with an Apple device. Tests 49 to 52 on an iPhone |

Built beyond the plan: section 6.7, shared playlists, decades and the chart as lists.

**Step 6 can wait.** Without it, version 1 launches with links, with clips if Apple agrees, and without the player. The plan was to build step 5 only after the lawyer's answer, or on the owner's word. It is there now, and it is in no public build.

**When to start step 8:** publish there only if Android listeners stay. A fair sign is that clearly more than 4 of 100 new listeners still use the app after 30 days. One public figure for music apps worldwide is 3.5 (2024). Google's console shows ours by itself.

### Step 1 in detail
The folder, the icons, the scripts and the checks are made. What still counts:

1. After a fresh copy: `npm ci` in the repo and in `app/`, `npx playwright install chromium`, then `npm run data` in `app/`.
2. `app/android/` and `app/ios/` are made anew by `npm run expo -- prebuild`. Never edit them by hand, and never commit them. The `.gitignore` of the repo also keeps out keys, permissions and songs.
3. `.github/workflows/checks.yml` starts with every push and by hand. For public repos these machines are free. It uses only GitHub's own actions, each pinned to a commit.

| Job | What it does |
|---|---|
| Website, Browser tests | The website's checks. The browser tests run in four parts |
| App | Types, the test of `release-check`, the self-check with its 1,110 examples, the code for both phones as a normal and as a test build |
| App tests | All Jest tests, in three parts |
| Engine | The recommender's own tests |

**No job builds or starts the app on a phone,** and there are no Maestro flows. It was done once, on 24 December 2026, by a workflow on another branch that is not kept: GitHub's Linux machines can run Android emulators. The self-check gave "0 wrong of 1109" on Android 7 and Android 16, and "0 wrong of 1110" with the new look on 29 December. Whoever has Android Studio, or a Mac with Xcode, uses the commands in the head of `checks.yml`, and can open `songnextdoor:///selfcheck`.

**Goals on a cheap phone** (my choice, not measured): the first screen within 2 seconds, the songs open within 5, results within 100 ms after a pause in typing. If opening takes longer, prepare the search index in advance while the app is built, and load it ready-made. The website's files stay unchanged, and the examples of `check/` prove the new way too. Do this only if the numbers demand it.

**What the website has and the app does not** (25 December 2026). None of it is decided for the app; ask the owner first.

- The five new features of section 7.14 of `HANDOVER.md`: the song finder, "Ten for today", "Mix songs", "From song to song", and taking the songs along to another device. The app has "Save my library" as a file.
- The assistant that answers in words, once the website has it.
- "Start with singers you like". The app asks for languages only.
- Mixes as a place of its own in the bar at the bottom. In the app they stand on Home.
- Song covers on the start page. The app may not show them there (section 2, rule 1).
- A tap on the reason that explains it, the choice "Light", the parts that say how the site works, and bringing songs from another service.

---

## 13. Tests

**Four kinds.** *J*: Jest, on any computer. *E*: emulator or simulator, by hand or by a script of your own; the repo holds none. *W*: the website's own checks. *H*: by hand on a real phone, with date, phone and result in `docs/NOTES.md`.

`npm run check` in the repo and in `app/` before every commit. **No automatic test calls the real Apple or another music service:** use pretend answers (section 4.7). Never weaken a test to make something pass.

**Which file proves which number.** Paths start at `app/src/`, and `whole/` tells whole stories on the pretend phone. All of it runs in Node: it proves our own code, not the phone.

| Test | Proven by | Open |
|---|---|---|
| 1 | `check.test.ts`, `selfcheck/run.test.ts` | |
| 2, 3, 4 | `rules.test.ts`, `config.test.ts` | 3: seen in a finished Android build on 24 December 2026 |
| 5 | `selfcheck/run.test.ts` | E: Android done on 24 December 2026, iPhone open |
| 7, 8 | `songs/real.test.ts`, `songs/songs.test.ts`, `pages/search.test.tsx` | |
| 9, 10, 11 | `songs/songs.test.ts`, `pages/song/next.test.tsx`, `whole/newer.test.ts`, `whole/offline.test.ts` | |
| 12, 17 | `links.test.tsx`, `share.test.ts`, `whole/links.test.ts`, `songs/songs.test.ts` | |
| 13 | `visit.test.ts` | |
| 14, 15 | `parts/card.test.tsx`, `parts/paint.test.ts`, `parts/theme.test.ts`, `parts/sign.test.tsx` | |
| 16 | `songs/songs.test.ts`, `whole/offline.test.ts`, both only J | E: done without `EXPO_PUBLIC_SITE`, and not from the very first start |
| 19, 20, 23 | `store/store.test.ts`, `pages/playlist.test.tsx`, `whole/library.test.ts`, `whole/newer.test.ts` | |
| 21, 22 | `store/save.test.ts`, `store/file.test.ts`, `store/released.test.ts` | |
| 24, 26, 27 | `apple/rules.test.ts`, `apple/listen.test.tsx`, `whole/clips.test.ts` | |
| 25, 28, 29 | `apple/clips.test.ts`, `apple/switches.test.ts`, `whole/clips.test.ts` | |
| 30 | the website: `tools/test/app-files.spec.ts`, `e2e/more/wappjson.cjs` | |
| 31, 32 | `apple/apps.test.ts`, `apple/full.test.tsx`, `apple/votes.test.ts`, `whole/votes.test.ts` | |
| 35 to 41 | the tests in `player/`, `whole/player.test.ts` | |
| 44, 46 | `player/artists.test.ts`, `player/player.test.ts` | 46: the tool and the cache folder |
| 49 | `tools/release-check.mjs`, with its own test | It found nothing in our own APK. Open: the build for the store |
| 50 | `config.test.ts` for the settings only | H |
| 52 | `pages/home.test.tsx`, `apple/switches.test.ts`, `whole/votes.test.ts` | |
| 6, 18, 33, 34, 43, 51 | nothing yet | H, a real phone |
| 42 | nothing yet | E |
| 45, 47, 48 | nothing yet | step 6 |

Tests without a number: mixes, numbers, decades, ideas and next door (`mixes/`, `pages/numbers.test.tsx`, `find/`), shared playlists (`share-list.test.tsx`), the papers for the stores (`papers.test.ts`), the privacy text and the licences.

**Step 1**
1. J: all examples of `check/fold.json`, `search.json` and `next.json` give the same answers through `shared.ts`, chart songs included.
2. J: `BUILT_IN` equals `version.json`, and `LANGUAGES` what `buttonLanguages` gives. Name, line, contact, address and examples in the app equal those in `site/src/settings.ts`.
3. J and E: `npx expo config --type introspect --json` asks for no permission outside section 4.4. The finished APK shows the whole list (`aapt2 dump permissions`), because packages add their own. `package.json` holds only packages from a list in the test, so that nobody adds one unseen.
4. J: `assets/apple-music-badge.svg` is byte for byte the website's file. In `src/`, only `shared.ts`, `data.ts` and tests read files outside `app/`.
5. E: the app starts on Android and iPhone, and the self-check page ends with "0 wrong of 1110". J: the same code gives 0 wrong.
6. H: the numbers of a cheap phone.

**Step 2**

7. J: `tumhi ho`, `तुम ही हो` and `aashiqui` each show "Tum Hi Ho" among the five. `xqzt` shows the sentence of `nothingFound`. The letters `arij` show Arijit Singh among the singers, and a tap leads to that list.
8. J: letters typed while the songs open give results as soon as they are there.
9. J: a broken or half-written list in the cache folder is deleted, and the built-in one opens.
10. J: a new version is loaded, but used only after a restart. A 404 for a `next` file changes over at once, and the song on screen stays.
11. J: a `next` file that fails or takes longer than five seconds gives five stand-in cards without a message. Cards on screen do not change when the real list comes later.
12. J: `/song/tum-hi-ho-1073359419`, an old title with the same number, and `/?song=1073359419` open that song, and Back leads to Home. `/?singer=`, `/?film=` and `/?language=` open the list. Share gives the address that the website uses. An unknown number waits three seconds at most for the chart songs, then says "We don't have this song any more."
13. J: the visit: five newest count; more than four hours and a song from Search start a new one; a song from Home continues; it survives a restart; skips of the past 30 days do not come back; cards still come after 50 times "Five more".
14. J: every card shows the text of `reasonText`, unchanged. Songs from one film share a colour, two others on a page never do, and a song keeps its colour when it is opened. The colours equal those in `site/src/style.css` (section 7.7).
15. J: a title of 300 letters, one with `<b>` in it and one in Tamil letters are shown in full. How they look is part of test 18.
16. E, Android: in airplane mode from the very first start, in a build whose `EXPO_PUBLIC_SITE` is set: search, open a song, five cards, no error text.
17. J: chart songs are found by search and open from a link. Without an answer from `/api/new`, nothing looks broken.
18. H: with TalkBack and with text at twice the size: search a song, open it, go to one of its cards.

**Step 3**

19. J: likes, playlists with their order, history, visit and settings survive a restart and a new song list whose rows are all different.
20. J: a song that is no longer in the list stays readable in the library, and its page opens. In a playlist it can still be moved and deleted.
21. J: save, then restore on an empty app, gives the same library. Restoring twice doubles nothing. A broken, a huge and a foreign file change nothing.
22. J: a database of every released version opens in the newest one, with everything in it. Before the first release, one small database of this step is the first of these files.
23. J: history keeps 200 songs, "Clear history" empties it, and deleting a playlist keeps its songs in other lists.

**Step 4**

24. J: Home, Search, Library, lists and player make no call to Apple and show no cover, clip or badge.
25. J: nothing plays before a tap. One clip at a time. After its end nothing starts. It stops when the page loses sight, when the panel opens and when the app leaves the screen.
26. J: wherever a cover or clip is, the badge with the right link and "provided courtesy of iTunes" are in the same card. Without a good badge link, there is neither.
27. J: no code of the app uses `downloadFirst`, `preload` or `setActiveForLockScreen` with a clip, and every cover has `cachePolicy="none"`.
28. J: many song pages quickly one after the other make at most 15 calls in 60 seconds. After an error there is none for a minute. Hidden pages ask for nothing.
29. J: clips are off if `/app.json` was not read since the start, says no, is broken, or is older than an hour. Then there is no call to Apple at all, and "Open in app" still works, also for a song that has left our list.
30. W: the build writes `/app.json` from `APP_CLIPS` and `APP_OLDEST`, and a build without clips writes `false` twice.
31. J: beside a clip, cover or badge, no other service is named. The panel covers everything. All links are right. With `ONE_TAP = false`, the panel always opens.
32. J: without an answer, or with a no, nothing is ever sent. With a yes, the body is right. Nothing is sent for the song at the top, for Home, or for cards dealt with a stand-in list. `sid` changes with a new visit.
33. H, on Android now, on an iPhone in step 8: with the real Apple, a site on your own computer (section 4.7) and `VITE_APP_CLIPS=android,ios`: five clips, covers, badges. The badge looks like the website's and leads to the song. Afterwards the app's folders hold no clip and no cover. Look with `adb shell run-as` in a debug build (`npm run android`), because a release build does not let you.
34. H, on Android now, on an iPhone in step 8: "Open in app" for all six apps of Welcome, with the app installed and without it.

**Step 5**

35. J: queue, shuffle, repeat, previous, "Play next" and the end of the queue, with the pretend sound.
36. J: after a restart, the last song is there, paused, at its old place.
37. J: the sleep timer works from status events alone.
38. J: a song that fails says so and offers "Try again". One that is gone is passed over.
39. J: starting a clip pauses the song, and it stays paused after the clip.
40. J: in a mixed playlist, "Play" takes only the artist songs.
41. J: without artist songs there is no player, no mini-player and no "Play" anywhere.
42. E, Android: with a test sound, the media controls of the phone show title, play and next, and work.
43. H, on Android now, on an iPhone in step 8: two hours with the screen off; a phone call; headphones pulled out; a Bluetooth speaker; another music app in between; no notification permission given.

**Step 6**

44. J: the app drops a catalogue entry with a wrong id, a foreign address, a missing proof or an unknown language, and keeps the others.
45. With `npm run songs:test`, apart from `npm run check` because it needs `ffmpeg`: `add` refuses without a proof, with one that has run out, and with a silent or broken file. The finished files have −14 LUFS, give or take 1, and peaks of at most −1 dB.
46. J, and `npm run songs:test`: `remove` takes a song out of the catalogue and the local folder. The app drops it from lists, queue and cache folder and shows "No longer available" in playlists.
47. W: the launch check fails if git knows a file in `/permissions/` or a sound file.
48. J and W: `/api/play` counts once after 30 seconds, only after a yes. Wrong ids, large bodies and too many calls are refused as for `/api/event`. No internet address is stored. The next song is loaded ahead once, and the cache folder stays below 200 MB.

**Steps 7 and 8**

49. By a script, on the finished release build: no text of the self-check page in it, no plain `http`, only the permissions of section 4.4 (`aapt2 dump`), and a higher build number than the last one in `app/RELEASES.md`.
50. H: a link to a song and one to a shared playlist (`/list#…`), sent on WhatsApp, open the app, or the website if the app is missing. `/`, `/about`, `/privacy` and lists of the website (`/?singer=…`) open in the browser. The website serves `/.well-known/assetlinks.json` and `/.well-known/apple-app-site-association`.
51. H: an update from the store keeps likes, playlists and settings.
52. J: a build below `oldest` shows the notice, and the library still works.

---

## 14. What we took from Spotify, and what we dropped

### 14.1 How Spotify is made

| Spotify | In this app |
|---|---|
| Two native apps, Swift and Kotlin, over a shared core in C++. In 2023, more than 200 engineers worked on the iPhone app alone | One code base in React Native. Two apps would need two teams |
| Songs are plain files, fetched in pieces and kept for the next time | Planned, section 8.3 |
| The library is kept sorted on the phone, so it opens at once | The same, section 5 |
| Loudness is evened out to −14 LUFS | Done once, when a song is added |
| Search forgives spelling. Picks come from songs that people put side by side | The website has both |
| Every new thing hides behind a switch with a safe built-in value | One small file, `/app.json` |
| A release every week, to 1% of people first | Updates in stages, section 11 |
| Songs are locked with encryption, adverts pay for the free plan, and about two-thirds of the income from music goes to its owners | Not possible for a free app without contracts. So no film songs in full |

All sources are in `docs/SOURCES.md`.

### 14.2 Dropped, with the reason

| Idea | Why not |
|---|---|
| All film songs in full, free | Needs contracts with every label and with IPRS. The cost likely runs to crores a year (an estimate), and without them it is a crime |
| A YouTube player inside the app | YouTube forbids playing with the screen off, separating sound from picture, and covering the player. That leaves no music app |
| Songs from JioSaavn through unofficial addresses | JioSaavn's access is closed. An app that used songs from YouTube without permission, Musi, was thrown out of the App Store and lost in court |
| Spotify's tools for developers | Tight limits on users, and no commercial streaming apps |
| Lyrics | They belong to the writers and need their own licence |
| Accounts and sync | Names, passwords and duties of the privacy law, for little gain. Save and restore does the job |
| Adverts | Apple's clips may not stand beside them, and the owner promised none |
| Push messages | Need a server that knows every phone |
| Uploads by listeners, comments | Heavy duties under India's IT Rules. We choose every song by hand |
| A download button | Permissions cover streaming. The cache folder already saves data |
| The website in a frame | Apple rejects apps that are only a website. No good offline use, no sound with the screen off |
| Flutter, or Swift and Kotlin | Search and ranking would have to be written and proved again |
| React Native Track Player | Asks for a paid licence. `expo-audio` does what we need |
| Free collections: Saraga, Audius | Saraga forbids commercial use, Audius has its own terms. Perhaps later, after the lawyer |

---

## 15. What nobody has checked yet

- **Real phones:** speed, sound, the badge, links into other apps, Bluetooth, screen readers, memory. Do test 6 as early as you can, because everything rests on it.
- **An installable app:** for Android it is there, made with Gradle. No build with Xcode or Expo's build service has been made. There it is open whether the files outside `app/` come along.
- **Apple's view** of an app on Android that plays its clips. Their text does not name platforms. The owner asks before clips go out.
- **Google's and Apple's reviewers:** they may find the app too thin without full songs. Library, offline search, mixes and our own picks are the answer to that.
- **The name in the two stores.** The owner looks for it before the first upload.
- **`expo-audio` with a list of songs over hours,** and swapping a web address for a file while the song before it plays. We only read its code. If it fails, replace it behind `Sound`.
- **R2 on Jio and Airtel:** how fast a song starts.
- **The new look:** seen in two emulators on 29 December, every page, by day, by night (Android 16) and with large letters. Not on a real phone. There look first at how fast Home scrolls: the emulators, which draw without a graphics chip, need 81 and 105 ms for a picture of it (`69ee66b`), and 53 for the old look.
- **Next songs on Android 7.0: the cause is found, and the app now starts at Android 7.1.** Android 7.0 (API 24) can load nothing from our site, so no list of next songs, no newer song list, no chart and no `/app.json`. Its picks are stand-ins (6.4). Seen on 30 December 2026 in an emulator with a small trial app. There are two causes, one behind the other:
  1. The certificate of our site has a P-384 key. Android 7.0 accepts only P-256 in a handshake: its Conscrypt sets that itself (`SSL_CTX_set_tmp_ecdh` in `NativeCrypto_SSL_CTX_new`), and 7.1.1 has the line no more. The handshake ends with `BAD_ECC_CERT` (`s3_clnt.c:957`). Two servers of our own that differed only in this key showed the same: P-256 loads, P-384 does not.
  2. The chain ends at ISRG Root X1. Android 7.0 does not have it, 7.1.1 has it.

  **Bringing the root along (`networkSecurityConfig`) does not repair it.** With both roots of Let's Encrypt trusted, `letsencrypt.org` (a P-256 key) loads on 7.0, and our site still does not. No setting of an app changes the first cause, and Cloudflare chooses this certificate on its free plan, until the next renewal (this one ends on 24 March 2027). Apple's search answers on 7.0. File 3 on 7.1.1 gets the lists and says "Often played with Mahiya".

  **So `minSdkVersion` is 25** (`app.config.ts`, a test holds it). The owner's plan of 30 December allows that. Only phones on 7.0 lose out, about 0.2% of Android devices worldwide in October 2026 ([a chart made from Google's numbers](https://composables.com/android-distribution-chart); no number for India). File 3 (29 December) is older and still installs on 7.0. No file has been built with 25 yet: the next one shows if it holds. 7.1.0 has the same number 25 and may fail like 7.0 (its source sets P-256 too); only 7.1.1 was tried. Another way would be a TLS library in the app (Conscrypt, 3.7 MB for four kinds of phone), not tried.
- **Painted titles:** the cut fonts look right in two emulators, but nobody has seen them on a real phone. If a phone breaks a line differently, `Sign` can take a slightly smaller size.
- **App links** on a `workers.dev` address, and if Cloudflare serves the folder `/.well-known/`.
- **A computer that stands in for the site** (section 4.7).
- **Words and tune of artist songs** (section 10). It decides if step 6 can happen at all, and at what price.
- **Open: the charts by language in the app.** Since 29 December 2026 our server has none (`/api/new?chart=…` answers no songs), because Apple refuses it. The website's browser asks Apple itself. The app can do the same with `Apple.chart` and `Apple.song` from `shared.ts`, but it is no small change: today the app asks Apple nothing while clips are off (`APP_CLIPS`), the calls must stop with that switch, the answers may not be kept in the setting `charts` (memory only), and the privacy text of the app, `/app-privacy` and the forms of the stores must say that Apple hears the chosen languages. The owner decides if the app may ask Apple before clips are allowed. Until then the app has songs of the Top 100 only, and a link to a song of a language's chart ends with "We don't have this song any more."
- **Open: the chart of the language of the song page in the app.** The website asks for it with every song. The app would ask only for chosen languages, after a yes (6.5).
- **The law in general.** This is research, not legal advice. No lawyer has read the privacy text.

**Open questions, where the code and a rule do not fully meet**

| Question | Who decides |
|---|---|
| A no that a full phone cannot write is forgotten when the app ends. If the earlier answer was a yes, that yes counts again at the next start. The privacy text says that nothing more is sent after a no | The next agent: ask again, or say it in the text |
| All skips older than 30 days are deleted at a start. If the phone's clock is once 30 days ahead at a start, all of them go | The owner: keep them for a year, and leave them out after 30 days? |
| The two minutes of the sleep timer (section 8.1) are our guess | The owner, after test 43 |
| The swap of section 8.3 on an iPhone | Step 6 |

---

## 16. Files from the trial app

They are now part of `app/`, and have changed since. The files there count: `tools/data.mjs`, `tools/fonts.py`, `src/selfcheck/`, `src/test/sqlite.ts`, `src/links.ts`, `src/app/+native-intent.tsx`, `src/parts/sign.tsx`, `src/rules.test.ts`.
