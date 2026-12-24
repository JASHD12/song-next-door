# Song Next Door: handover for the phone app

Prepared 24 December 2026, for Android first and iPhone second. Read `HANDOVER.md` before this file. It has the rules, the data shapes and the recommender, and this file does not repeat them. About the app, this file decides. About the website, `HANDOVER.md` decides.

**Status.** Nothing of the app is built. The owner has approved this plan. A trial app outside this repo proved the riskiest parts (section 4.3), with the website as it is since its new look of 24 December 2026. Nothing has run on a phone yet. **Next: step 1 in section 12.**

**Start here:** read `HANDOVER.md`, `AGENTS.md` and this file. Then do step 1, and only step 1.

---

## 1. The job

Build a free app for people who like Indian songs. It feels like a full music app: search, playlists, likes, a player, picks for you. Two kinds of songs are in it, and they are never mixed up:

- **Listed songs:** the 12,634 film and pop songs of the website, plus Apple's chart songs. The app plays Apple's 30-second clip after a tap. The full song opens in the music app that the listener already uses.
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
- *Test build*: a build with `EXPO_PUBLIC_TEST=1`. It has a self-check page, and a computer on the same network may stand in for the site (section 4.7).

---

## 2. The rules, in the app

Every rule in section 2 of `HANDOVER.md` holds here too. This is what they mean in an app:

1. **Apple's clip, cover and badge exist only on the song page.** Never in Home, Search, Library, a playlist, the queue, the mini-player, the lock screen, a notification, a shared picture or a store screenshot. Lists show a coloured tile of our own.
2. **A clip plays only after a tap on it,** one at a time. When it ends, nothing starts. It stops when its page or the app leaves the screen.
3. **Never save anything of Apple's:** no `downloadFirst`, no `preload`, no database, and `cachePolicy="none"` for covers.
4. **Beside Apple's things, no other service is named.** The button says "Open the full song", without a name or a logo.
5. **No full song without written proof.** Every artist song carries the number of a signed permission. No proof, no song. This includes songs "for testing": use sounds that we made ourselves.
6. **Nothing is sent about a listener without a clear yes.** No library for adverts, statistics or crash reports.
7. **No look or word of Spotify's:** no green on black, no round wave icon, no name with "-potify", and none of its names such as Blend, Jam, Wrapped or Canvas. Our look is the website's street of painted houses.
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

**Changes to the website.** The app needs a few additions there, each named in its step: the file `/app.json` (step 4), the play counter, the commands `songs` and `plays`, and one more launch check (step 6), a privacy page for the app and the files for app links (step 7). Everything else on the website stays as it is, and `npm run check` must still pass.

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
| `address.ts` | `asked`, `songPage`, `songLink`, `singerList`, `filmList`, `languageList`: the website's addresses, for sharing and for links from outside |
| `lists.ts` | `listOf(lib, asked)`: the songs of a singer, film or language. `moreOf(lib, row)`: where the names under a title lead |
| `wall.ts`, `sign.ts` | `new Paint().page(songs)`: the colour of each song. `sign(title, room)`: how large and wide a title is painted |
| `apple.ts` | `new Apple(tell)`, `want(ids)`, `track(id)`: the calls to Apple with all their limits |
| `types.ts` | The shapes of the files and of a chart song |

**Do not import** `settings.ts` or `apps.ts`: they read a value that only Vite has. **Write new ones** for `page.ts`, `files.ts`, `events.ts`, `player.ts`, `share.ts` and `apps.ts`. Read the old ones first. `page.ts` shows how a late answer is dropped (`turn`), and the app needs the same.

### 4.2 Folder

```
app/
  app.config.ts  metro.config.js  jest.config.js  tsconfig.json  package.json  AGENTS.md
  assets/              icons, apple-music-badge.svg (an exact copy), fonts/ (cut by tools/fonts.py)
  tools/data.mjs       writes src/data.ts and src/selfcheck/examples.json
  tools/fonts.py       cuts the title font. Run it once
  flows/               tests for emulator and simulator (Maestro)
  src/
    app/               one file per page (expo-router)
    shared.ts          brings in the website's files
    data.ts            which song list ships inside the app, and its languages. Written by tools/data.mjs
    settings.ts        name, addresses, built-in switches
    selfcheck/         only in test builds
    test/              stand-ins for tests: a database, later a pretend sound and catalogue
    links.ts           from an address of the website to a page of the app
    texts.ts           every sentence the app says, so that Hindi can be added later
    songs/             opening and renewing the song list, next songs, film and singer names
    visit.ts           the visit, skips, cards
    store/             database, library, save and restore
    apple/             clip, cover, badge, the panel of other apps
    player/            section 8
    parts/             song row, card, tile, painted title (sign.tsx), buttons
```

### 4.3 What the trial app proved

| Tried | Result |
|---|---|
| The website's files in an Expo app, with TypeScript set to strict | No change needed |
| Building the code for Android and iPhone (`expo export`) | Works: 3.7 MB each, with the song list and the navigation |
| All 1,109 examples of `check/` in the app's own tests | No wrong answer |
| The same on an older version (0.12, from 2022) of Hermes, the phone's JavaScript engine | No wrong answer. The newest Hermes compiled the same code, but could not run here |
| The self-check page's code, in tests | "0 wrong". A normal build leaves it out: 3.7 MB, against 5.9 MB for a test build |
| A database for tests, on the SQLite that Node brings along | Works |
| The website's title font, cut into three files for phones | Every letter is as wide as `sign.ts` says. Not yet seen on a phone |
| Opening the 12,000 songs on that old Hermes, on a server | 0.6 seconds. The browser's engine needed 0.2 on the same machine |
| Search there | 7 ms for a typical text, 32 ms for the slowest |
| Stand-in lists for each of the 12,000 songs | Five cards for 11,999 of them, one card for one. 0.5 ms for a typical song |
| Tabs, a mini-player above them, links and Back | Works in tests, not yet on a phone |

**Not proved:** anything on a phone or emulator, an installable app, real sound, the speed on a cheap phone.

### 4.4 Settings that worked

Start with exactly this SDK. `latest` may already be a newer one:

```bash
npx create-expo-app@latest app --template blank-typescript@sdk-58
```

```bash
cd app && npx expo install expo-router expo-audio expo-sqlite expo-file-system expo-image expo-font expo-crypto expo-sharing expo-linking expo-constants expo-system-ui expo-status-bar expo-build-properties react-native-safe-area-context react-native-screens react-dom
```

```bash
npx expo install --dev jest-expo jest @types/jest @types/node @jest/globals @testing-library/react-native
```

`react-dom` is only there because `expo-router` asks for it. Unless Expo picks its version, npm takes a newer one, and the last command stops with `ERESOLVE`.

The versions that worked together: expo 58.1.5, react-native 0.88.2, react 19.3.0, typescript 6.0.3 (Expo's choice; the website's own version stays), jest 30.5.2, @testing-library/react-native 14.1.1. Set `EXPO_NO_TELEMETRY=1`: Expo's tools otherwise send usage statistics.

This SDK needs Node 22.13 or newer. The app runs on Android 7 and iOS 16.4 or newer, and building for iPhone takes Xcode 26.4 or newer.

**`metro.config.js`**: the website's files lie outside `app/`, so Metro must be told to look there.

```js
const { getDefaultConfig } = require("expo/metro-config");
const path = require("node:path");

const config = getDefaultConfig(__dirname);
const root = path.resolve(__dirname, "..");
config.watchFolders = [path.join(root, "site/src"), path.join(root, "check"), path.join(root, "site/public/data")];
module.exports = config;
```

**`jest.config.js`**: without `modulePaths`, tests fail with "Cannot find module '@babel/runtime/…'".

```js
module.exports = { preset: "jest-expo", roots: ["<rootDir>/src"], modulePaths: ["<rootDir>/node_modules"] };
```

**`tsconfig.json`**

```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": { "strict": true, "allowImportingTsExtensions": true, "noUncheckedIndexedAccess": true, "exactOptionalPropertyTypes": true, "types": ["node"] },
  "include": ["**/*.ts", "**/*.tsx", ".expo/types/**/*.ts", "expo-env.d.ts"]
}
```

**`src/shared.ts`**

```ts
export * from "../../site/src/address.ts";
export * from "../../site/src/fold.ts";
export * from "../../site/src/library.ts";
export * from "../../site/src/lists.ts";
export * from "../../site/src/memory.ts";
export * from "../../site/src/rank.ts";
export * from "../../site/src/sign.ts";
export * from "../../site/src/wall.ts";
export * from "../../site/src/words.ts";
export { Apple, readTrack, type Track } from "../../site/src/apple.ts";
export type * from "../../site/src/types.ts";
```

**`src/data.ts`** is written by `tools/data.mjs` (section 16). The song list in it is read only when asked for, so the first screen does not wait for it.

**`app.config.ts`**: the parts that matter.

```ts
import type { ExpoConfig } from "expo/config";

const test = process.env["EXPO_PUBLIC_TEST"] === "1";
const player = false; // full songs by artists. Step 5: = test. Step 6: = true

const config: ExpoConfig = {
  name: "Song Next Door",
  slug: "song-next-door",
  scheme: "songnextdoor",
  version: "1.0.0",
  orientation: "portrait",
  userInterfaceStyle: "automatic", // light and dark. Android needs expo-system-ui for it
  icon: "./assets/icon.png",
  android: {
    package: "com.songnextdoor.app", // the owner may change it before the first upload, never after
    versionCode: 1,                  // one higher with every upload
    adaptiveIcon: { foregroundImage: "./assets/icon-front.png", backgroundColor: "#ffc31f" },
    blockedPermissions: ["SYSTEM_ALERT_WINDOW", "READ_EXTERNAL_STORAGE", "WRITE_EXTERNAL_STORAGE", "VIBRATE", "RECORD_AUDIO"].map((name) => `android.permission.${name}`),
  },
  ios: { bundleIdentifier: "com.songnextdoor.app", buildNumber: "1", supportsTablet: false, config: { usesNonExemptEncryption: false } },
  extra: { player },
  plugins: [
    "expo-router", "expo-sqlite", "expo-system-ui",
    ["expo-audio", { microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: player }],
    ["expo-build-properties", { android: { usesCleartextTraffic: test } }],
  ],
};
export default config;
```

In `package.json`, `main` is `expo-router/entry`. The permissions that remain are INTERNET and MODIFY_AUDIO_SETTINGS. The finished app may also show ACCESS_NETWORK_STATE and `com.songnextdoor.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`, which Android's own libraries add. With background sound come FOREGROUND_SERVICE and FOREGROUND_SERVICE_MEDIA_PLAYBACK. Test 3 keeps this list.

### 4.5 Pages and tabs

Each tab has its own pile of pages, so a song opened in Search stays in Search, and the tabs and mini-player stay visible on every page. The names in brackets are part of the folder names:

```
src/app/_layout.tsx                                 the outer pile: tabs, and the player over them
src/app/player.tsx                                  the full player (step 5)
src/app/welcome.tsx                                 first start
src/app/+native-intent.tsx                          turns the website's links into the app's
src/app/selfcheck.tsx                               test builds only
src/app/(tabs)/_layout.tsx                          the three tabs, with the mini-player above the bar
src/app/(tabs)/(home,search,library)/_layout.tsx    one pile per tab
src/app/(tabs)/(home,search,library)/song/[id].tsx  exists in all three tabs. The same for list.tsx, and artist-song/[id].tsx in step 5
src/app/(tabs)/(home)/index.tsx
src/app/(tabs)/(search)/search.tsx
src/app/(tabs)/(library)/library.tsx                and liked.tsx, history.tsx, playlist/[id].tsx, settings.tsx (step 3)
```

```tsx
// (tabs)/_layout.tsx. This import path is the right one: the package @react-navigation is not there
import { BottomTabBar, Tabs } from "expo-router/js-tabs";

<Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <><MiniPlayer /><BottomTabBar {...props} /></>}>
  <Tabs.Screen name="(home)" options={{ title: "Home" }} />
  <Tabs.Screen name="(search)" options={{ title: "Search" }} />
  <Tabs.Screen name="(library)" options={{ title: "Library" }} />
</Tabs>
```

```tsx
// (tabs)/(home,search,library)/_layout.tsx. "anchor" is the page that Back leads to after a link
export const unstable_settings = { home: { anchor: "index" }, search: { anchor: "search" }, library: { anchor: "library" } };
```

```tsx
// src/app/_layout.tsx
export const unstable_settings = { anchor: "(tabs)" };
```

**Links.** The website's addresses have one meaning, and `asked` in its `address.ts` knows it. The app uses the same function for links from outside and for the names on the song page (`moreOf`): see `src/links.ts` and `src/app/+native-intent.tsx` in section 16.

The page `list` shows the songs of a singer, a film or a language: `/list?singer=Arijit+Singh`, `/list?film=Aashiqui+2&of=1073359419`, `/list?language=Tamil`. `of` is a song of that film, because 275 film names belong to more than one film. `listOf` gives its songs.

**Sharing** sends `ADDRESS` with `songPage(title, id)`, for example `/song/tum-hi-ho-1073359419`. Chart songs have no page on the website: use `songLink(id)` for rows from `lib.shop.shipped` on.

Test pages with `renderRouter`, `screen` and `testRouter` from `expo-router/testing-library`. With `@testing-library/react-native` 14, `render` and `fireEvent` must be awaited.

**Fonts.** A phone app cannot set how wide the letters of a font are, and phones do not read `.woff2`. So `tools/fonts.py` cuts the website's title font into three files, 49 KB each. Load them in the outermost layout with `useFonts` from `expo-font`. The licence text `site/public/fonts/OFL.txt` belongs beside them and into the app's list of licences. `src/parts/sign.tsx` paints a title in the letters that `sign.ts` chooses.

### 4.6 Traps

| Trap | What to do |
|---|---|
| `create-expo-app` puts its own `LICENSE`, `AGENTS.md`, `.claude/`, `app.json`, `App.tsx` and `index.ts` into `app/` | Delete all of them. `app.config.ts` and `expo-router` take the place of the last three. Then write a short `AGENTS.md` that points to this file |
| Opening the real 12,000 songs in Jest takes seconds and can pass its limit of five | Open them once for each test file, with a limit of 60 seconds. Tests that need no real song take the nine made-up ones of `site/test/small.ts` |
| Node cannot load `rank.ts` by itself ("parameter property is not supported") | Tools read the data files, and tests compare the result with the website's functions |
| `site/src/settings.ts` cannot be imported outside Vite | Read it as text, as `src/rules.test.ts` does |
| `initialRouteName` in `unstable_settings` is the old name and prints warnings | Use `anchor` |
| Expo replaces `fetch` with its own. We found no handling of `cache` in it, and `keepalive` does nothing | Do not rely on either. For a random id use `randomUUID()` from `expo-crypto` |
| `expo-image` stores pictures on the phone by itself | `cachePolicy="none"` for covers |
| `expo-audio`: reading `playlist.loop` on Android is the one property that does not run on the main thread. Seen in its code, not tried | Keep the repeat setting in our own state |
| `expo-audio`: a playlist does not store songs on the phone, and on Android it ignores `headers` | Section 8.3 |
| Without `setActiveForLockScreen`, Android stops background sound after about three minutes | Switch it on with the first play, and renew its data on every `trackChanged` |
| `expo-audio` says its media controls need the notification permission. Android's own guide says that media controls are free of it | Do not ask for it. Check the controls in test 43 |
| Android's own backup is on and stops above 25 MB | Only the database lies outside the cache folder (section 5) |
| A file `.easignore` replaces every `.gitignore` | Never add one: `data/` and `permissions/` would be uploaded |
| Pushing files in `.github/workflows` can be refused for lack of a permission | Then the owner adds the file on GitHub's website |

### 4.7 Trying it out

**With a site.** The website is not online yet, so your computer stands in for it. In the repo: `npm run dev -- --ip 0.0.0.0`. Then build the app with `EXPO_PUBLIC_TEST=1` and `EXPO_PUBLIC_SITE` set to `http://10.0.2.2:8787` for an Android emulator, `http://localhost:8787` for the iPhone simulator, or the computer's address in your Wi-Fi for a real phone. Only test builds may use plain `http`. We have not tried this yet.

**In Jest.** Phone code does not run there, so each part has a stand-in:

| Part | Stand-in |
|---|---|
| `expo-sqlite` | `src/test/sqlite.ts` (section 16), with `jest.mock` |
| Files in the cache folder | An interface of our own, `songs/disk.ts`, with read, write, move, delete and list. The real one uses `expo-file-system`, the pretend one a `Map` |
| Sound | The pretend `Sound` of section 8.2 |
| The site and Apple | A pretend `fetch`. For the shape of Apple's answers see `e2e/fake-apple.cjs`, which itself only works in the browser tests |

---

## 5. What is stored on the phone

**One database,** `library.db`, with `expo-sqlite`. Set `PRAGMA foreign_keys = ON` at every opening and `PRAGMA user_version = 1`. Leave the journal mode as it is.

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
- All tables are there from step 2 on, also those that only step 3 shows: a Like on a card goes into `likes` at once.
- `settings` holds, by name: `languages` and `usual_app` (step 2 and 4), `visit` as `{"songs": [Apple song numbers, newest last, 50 at most], "tap": time of the last tap in the app}`, `list` as `{"version", "made"}` of the song list in the cache folder, `chart` (the last answer of `/api/new`, with its time), `send` and `send_plays` (`yes`, `no`, or missing: not asked), `save_data`, and from step 5 on `player`.
- Every change of more than one table runs in one transaction. Times are milliseconds since 1970.
- A later version changes the tables in numbered steps, each in one transaction. Keep a small database of every released version as a test file.

**The cache folder** (`Paths.cache`) holds everything that can be loaded again. The phone may empty it at any time, and the app must then still work:

| Folder | What |
|---|---|
| `songs/<version>/songs.json` | A newer song list than the built-in one |
| `next/<version>/<n>.json` | Next songs, as on the website. All 256 files together are 16.5 MB, unpacked |
| `catalog.json` | The last list of artist songs (step 6) |
| `sound/` | Artist songs and their covers, 200 MB at most, the longest unused deleted first (step 6) |

Write a file under another name first, check it, then rename it. A half-written file is never used.

**Save and restore.** "Save my library" writes one JSON file and opens the phone's share window. "Restore" reads one (`File.pickFileAsync`):

```json
{"app": "song-next-door", "format": 1, "made": "2027-02-01T10:00:00Z",
 "songs": {"a:1073359419": {"title": "Tum Hi Ho", "singers": ["Arijit Singh"], "film": "Aashiqui 2", "year": 2013, "language": "hi"}},
 "likes": [["a:1073359419", 1801476000000]], "history": [], "playlists": [{"name": "Night", "made": 1801476000000, "songs": ["a:1073359419"]}]}
```

Restoring only adds, and never deletes. A playlist with the same name gets the songs that it does not have yet. The file is outside text: at most 5 MB, keys and numbers checked, texts cut at 300 characters. If anything is wrong with it, nothing changes, and the app says "This file is not a saved library."

---

## 6. Songs and picks

### 6.1 Opening the song list
1. Draw Home at once. At its top is the search box: a tap on it opens Search with the keyboard. Whoever types before the songs are there reads "Loading songs…"
2. Open the newest complete list on the phone. That is the one in the cache folder, unless the setting `list` says that it was made before the day `MADE` in `data.ts`. Otherwise the built-in one. Pass `rest`, so that the app answers taps meanwhile. If the cached one is broken, delete it and take the built-in one.
3. Then run the search for whatever was typed meanwhile.

### 6.2 A newer list
Once per start, ask the site for `/data/version.json`. If the version is new, load its `songs.json` into the cache folder in the background, check it (JSON, the same version inside, more than 1,000 songs), and use it **from the next start on.** While the app runs, rows stay the same.

**One exception:** the site keeps only its two newest versions. If a `next` file answers 404, the list on the phone is too old. Load the new list and change over at once: translate the songs on screen and in the visit by their Apple numbers, and drop what the new list does not have.

### 6.3 Next songs
As on the website: `/data/<version>/next/<Apple song number modulo 256>.json`, each loaded once and kept in the cache folder. `deal` needs the lists of the last five songs of the visit (`NEWEST`).

### 6.4 Without a connection
If a list cannot be loaded within five seconds, the app works out a stand-in for that song: `shop.next.set(row, fromClues(shop, shop.song(row)))`. Its reasons are the same film or album, the same singer, or "Popular in", and they are true.
- No error message. Cards on screen never change by themselves; the next set of cards tries the real list again.
- Remember which rows have a stand-in. Votes on cards that were dealt with one are never sent: they would measure something else than our engine.
- Chart songs always have a list that was worked out on the spot, on the website too. That is not a stand-in, and votes on it count.

### 6.5 Chart songs
Ask `/api/new` in the background, once per start and again after six hours. Keep the last answer in `settings` and use it when there is no connection. Add the songs with `addChart`, 20 at a time, with a rest in between.

### 6.6 The visit
- As on the website, the visit is the songs that the listener opened, or liked on a card, newest last, and the last five count. Unlike there, **it is saved** and survives a restart. Only listed songs are in it: the engine does not know artist songs.
- **A new visit starts** when a song is opened from Search, a list, a playlist or a link, and the last tap in the app is more than four hours ago. Opening a song from "Next after …" on Home always continues the old one.
- `skipped` in memory: only the skips of this run of the app. Each of them halves the scores of other songs by the same main singer and from the same film, and a month of skips would bury everybody.
- `shown` in memory: every song that was on a card in this visit, plus the skips of the past 30 days, so that these do not come back.
- The app can stay open for days, and `shown` grows. Empty it, except for the skips, when a new visit starts, and once more when `deal` gives fewer than five cards.
- **Back** shows the earlier page as it was left and does not change the visit. "Five more" on it first moves that page's song to the end of the visit.

---

## 7. The screens

### 7.1 What is on them

| Screen | What is on it |
|---|---|
| **Welcome**, first start only | 1. Languages: `LANGUAGES` from `data.ts`, so that nobody waits for the songs. Several may be chosen, "Skip" is there. 2. "Where do you listen to full songs?": YouTube, Spotify, YouTube Music, Amazon Music, JioSaavn, Apple Music, "Ask me each time". 3. The question of section 7.5. A link that opened the app shows its song first, and Welcome comes at the next start |
| **Home** | From top to bottom: the search box (section 6.1). "Next after *title*", five songs with their reasons (if there is a visit). "Full songs by artists" (if there are any). For each chosen language "Best known in *language*", 12 songs and "All". "Lately on Apple's India chart", chart songs in the chosen languages. Without a visit, the six `EXAMPLES` stand first under "Try one of these". Whoever chose no language gets the first three of `LANGUAGES` |
| **Search** | Search box. Five songs from `find` on every pause in typing (80 ms). Below them up to three films and three singers whose name, or a word of it, begins with the typed text (compare the `fold` of both; most songs first), and artist songs whose title or artist does. The sentence of `nothingFound` appears only if all of these are empty. Before typing: buttons for `LANGUAGES` |
| **Library** | "Liked songs", the playlists, "History". Making, renaming, deleting, and sorting a playlist. A wheel at the top leads to Settings |
| **Song page** | On a wall of the song's colour: painted title, film, singers, year, language, "Explicit". Cover, "Hear a clip", badge with "provided courtesy of iTunes". "Open the full song", Like, "Add to playlist", Share. Film and singers lead to their lists where `moreOf` has an address for them, the language always. Below: five cards and "Five more" |
| A card | On a wall of its own colour: painted title, `nextFacts`, the reason, cover, clip and badge as above, Like, Skip, "Open the full song". A tap on its front goes to that song |
| **List** of a film, singer or language | The title and the songs from `listOf`, best known first |
| **Artist song** | Our own cover or a tile, title, artist, "Play", Like, "Add to playlist", Share, "Report this song", more songs by this artist |
| **Mini-player, player** | Section 8 |
| **Settings** | The choices of Welcome again, "Save data" (step 6), "Clear history", "Save my library", "Restore", About, Privacy, Contact. Until step 7, About and Privacy open the website's pages, and are missing while `SITE` is empty |

- Every row in a list has: tile, title, `shortFacts`, and a menu with Like, "Add to playlist" and Share. A tap opens the song page. For an artist song in a list, a tap plays it.
- **Tile:** the first letter of the title on the colour of its wall. It stands where other apps show a cover.
- **Walls:** one `Paint` for the whole run of the app. Call `page()` with the song on screen and its cards together, and once for each row of a list. Songs from one film then share a colour, two different songs on a page never do, and a song keeps its colour when it is opened. Artist songs take the sum of the letters of their id, modulo 6.
- **Home's five cards** come from `deal`, but they carry no Like or Skip and do not go into `shown`. Deal them again only when the newest song of the visit has changed.
- **A song that has left our list** is in the library, but has no row, and most of the website's functions need one. Its page is made from the table `songs`: title, film, singers, Like, "Add to playlist", from step 4 on "Open the full song", and the line "This song is no longer in our list." No cards, no clip.
- If the site has no address yet (`SITE` is empty): no Share button, no chart songs, stand-in lists only. Everything else works.

### 7.2 What happens when

| The listener | On screen | Visit and library | Sent, if the answer was yes |
|---|---|---|---|
| opens a song from anywhere | its song page, five new cards | end of the visit, history | nothing |
| taps Like on a card | the card says "Liked" and the words of `answer`, nothing moves | end of the visit, liked songs | `like` |
| taps Skip on a card | the card says "Skipped" and the words of `answer`. Its text and wall fade, its badge does not | skips | `skip` |
| taps "Five more" | five new cards | no change | nothing |
| starts a clip on a card | the button says "Stop" | no change | `clip` |
| taps the badge or "Open the full song" of a card | the other app opens | no change | `open` |
| taps Like at the top of the song page or in a list | the heart is filled; a second tap empties it | liked songs only | nothing |
| taps clip, badge or "Open the full song" at the top of the song page | as on a card | no change | nothing |

A vote on a card cannot be taken back, as on the website. The song itself can be taken out of the liked songs. Votes come only from cards on a song page, never from Home or a list.

### 7.3 Apple's clip, cover and badge
- Section 7.5 of `HANDOVER.md` holds word for word: which addresses are accepted, at most 15 calls a minute, one minute of quiet after an error, no cover or clip without a badge link. `apple.ts` does all of that.
- **Cover:** as in `site/src/apple-parts.tsx`: first the same picture at 264 pixels, and Apple's own address if that one fails.
- Several song pages can lie on top of each other. Only the page in sight calls `want`.
- **Badge:** the exact file of the website, at least 30 high with space around it, label "Listen on Apple Music". Compare its look on both phones with the website. If `expo-image` draws it wrongly, show the same file with `react-native-svg`. Never convert or redraw it.
- **Clip:** one `createAudioPlayer` for the whole app, made at the tap and released at the end. Before it: `setAudioModeAsync({ playsInSilentMode: true, interruptionMode: "doNotMix", shouldPlayInBackground: false })`. With this mode, other apps go on playing afterwards. Never call `setActiveForLockScreen` for it. It stops when it ends, when its page loses sight, when the panel opens, and when the app leaves the screen (`AppState`).
- Starting a clip pauses an artist song, which stays paused until the listener starts it again.

### 7.4 The off switch
The website's build writes `/app.json`:

```json
{"clips": {"android": false, "ios": false}, "oldest": {"android": 1, "ios": 1}}
```

- `clips` comes from a new line in `site/src/settings.ts`, `export const APP_CLIPS = "";`, which the owner sets to `android`, `ios` or `android,ios`. For tests on your own computer, `VITE_APP_CLIPS` takes its place while building. A build without clips writes `false` for both. So the owner's switch for the website (`VITE_CLIPS=off`, or `npm run deploy-without-clips`) takes the clips off the app too, within an hour.
- The app asks at every start, and again when a song page opens and the last answer is more than an hour old. **Built in is "off".** Clips, covers and badges appear only while a yes is less than an hour old. The answer is never stored: without a connection, no clip could play anyway.
- With clips off, the app makes no call to Apple. "Open the full song" may then name its services, Apple Music included.
- `oldest` comes from a second new line, `export const APP_OLDEST = "1,1";` (Android, iPhone). A build with a lower `versionCode` or `buildNumber` shows "Please update the app" at the top of Home. Nothing else stops working.
- The website's tests check both builds: with and without clips.
- **The website's part is a piece of work of its own:** writing the file, the two new lines in `settings.ts`, and test 30. The app does not need to wait for it. A missing `/app.json` means "off", and tests use a pretend answer. Test 33 needs the real file.

### 7.5 The question about likes and skips
Apple wants a clear yes, even for data that names nobody. Both buttons look the same, and nothing is chosen beforehand:

> **May the app tell us which picks you like?**
> If you say yes, it sends us the song when you like or skip a pick, play its clip or open it. We learn if our picks are good. We cannot tell who you are, and we delete it after 180 days.
> **[Yes, send it]  [No, keep it on my phone]**

- No answer means no. It can be changed in Settings at any time.
- With a yes, send the same body as the website to `POST /api/event` (section 8.1 of `HANDOVER.md`), and ignore the answer. `sid` is new at every start of the app and with every new visit, and is never stored. The server accepts calls without an `Origin` header, as an app sends them.
- The report then counts votes from the website and the app together.

### 7.6 "Open the full song"
- The website calls this button "Full song". Here it needs the longer name, because artist songs play in full in the app itself.
- With a usual app chosen, one tap opens it at the search for title and main singer, with the addresses of section 7.6 of `HANDOVER.md`. For Apple Music, it is the link of the badge, or the search of section 7.5 of `HANDOVER.md` if there is no badge.
- With "Ask me each time", it opens a panel that covers the whole screen, with the names in plain text, no cover, no clip and no badge. As on the website, it does not name Apple Music while clips are on, because the badge is on the page below. The panel can also remember the choice.
- **Why one tap is allowed:** the listener chose the service, not we, and beside Apple's clip no service is named. This is our reading of Apple's rules, and the owner asks Apple about it. If Apple says no, or has not answered before the launch, set `ONE_TAP = false` in `src/settings.ts`: then the button always opens the panel.
- Open links with `Linking.openURL`. The phone picks the app or the browser. Do not ask which apps are installed.

### 7.7 Look and access
The website's look, a street of painted houses: section 7.7 of `HANDOVER.md`. Its colours are in `site/src/style.css`. A test compares the app's with them.

| | Light | Dark |
|---|---|---|
| Page, text, quiet text | `#ffffff`, `#14204a`, `#4a5270` | `#0f1836`, `#fff6e6`, `#f0dcc0` |
| Lines, cards, soft areas | `#d9ddea`, `#ffffff`, `#eceff6` | `#34406a`, `#17224a`, `#1c2850` |
| Yellow, text on it | `#ffc31f`, `#14204a` | the same |
| Walls 0 to 5 | `#ffb3c6` `#ff9b55` `#bddb82` `#6bb8ea` `#5ecaa8` `#cbb0f2` | `#82305a` `#6e2d0d` `#335f1e` `#1a5488` `#0b454a` `#43308c` |
| Foot of each wall, for its buttons | `#ff8fab` `#f5813a` `#a3c95f` `#4ba3dd` `#3fb591` `#b491e8` | `#9b3f6d` `#8a3d17` `#44762b` `#2768a1` `#155a60` `#5641a6` |

- Text on a wall: `#14204a` in light, `#fff6e6` in dark.
- **Yellow is only for the app's own voice:** the head of Home and of a list, "Five more", the chosen tab, and in the dark the clip buttons.
- **Painted titles** with `Sign`: `room` 0.17 for the song on screen, 0.28 for the first card, 0.21 for the others, as on the website. Everything else in the phone's own font. Tamil, Telugu and other scripts fall back to it by themselves.
- Cards 2 to 5 look alike in every way, because the report compares how people like them. Nothing moves by itself.
- Everything that can be tapped is at least 48 by 48 and has a label for the screen reader. Text grows with the phone's setting, up to twice the size, and nothing is cut off at a width of 360. Painted titles do not grow: they already fill their wall.
- Android's Back closes a panel first, then goes one page back, then leaves the app.

---

## 8. The player (step 5)

Only for artist songs. Until step 6 is finished it plays test sounds that we make ourselves, and it is not in a public release: `player` in `app.config.ts` is true in test builds only. While it is false there is no "Play" button, no mini-player, no artist song anywhere and no background sound.

Step 5 also builds everything that shows artist songs: reading and checking the catalogue of section 9.1, the page of an artist song, their row on Home, their place in Search and in playlists. A pretend catalogue in `src/test/` and three short sounds, made with `ffmpeg` (`sine`), stand in for real songs. Their keys are `o:test000001` and so on.

### 8.1 What it does
- **Mini-player** above the tabs: tile, title, play or pause, next. A tap opens the player. It is there as soon as an artist song was started, also after a restart, then paused at the old place.
- **Player:** cover, title, artist, a bar to move in the song, previous, play, next, shuffle, repeat (off, all, one), sleep timer, the queue, Like, "Add to playlist".
- **Queue:** the list in which the song was tapped, from that song on. In a playlist with both kinds, only the artist songs. "Play next" and "Add to queue" in the menu of a song. At the end of the queue it stops.
- **Shuffle** mixes what comes after the current song, each song once. Off: back to the list's order from the current song on.
- **Previous** goes back to the start of the song if more than three seconds have played, otherwise to the song before.
- **Sleep timer:** 15, 30, 45 or 60 minutes, or the end of the song.
- **Lock screen and notification:** title, artist, our cover, previous, play, next.
- **Phone call, another app's sound:** pause. After a call it goes on by itself, after another music app it does not. **Headphones pulled out:** pause (the library does that by itself).
- **No connection:** "Could not play this song. Check your connection." with "Try again". If the song is gone (404), it goes on to the next one.

### 8.2 How to build it
Hide the library behind an interface of our own, `player/sound.ts`, with one real version (`expo-audio`) and one pretend version for tests. Queue, shuffle, repeat and timer live in our code and are tested with the pretend one.

```ts
export interface Playable { key: string; title: string; artist: string; cover: string; address: string }
export interface SoundState { index: number; playing: boolean; waiting: boolean; at: number; length: number; ended: boolean; error: string }

export interface Sound {
  load(songs: Playable[], index: number, at: number): void;
  play(): void;
  pause(): void;
  skipTo(index: number): void;
  seek(seconds: number): void;
  insert(song: Playable, index: number): void;
  remove(index: number): void;
  repeat(mode: "none" | "all" | "single"): void;
  watch(tell: (state: SoundState) => void): () => void;
  close(): void;
}
```

- Use `createAudioPlaylist` of `expo-audio`, not `createAudioPlayer`: its list is the phone's own, so the next song follows without a gap and the buttons on the lock screen work while our code sleeps.
- Before playing: `setAudioModeAsync({ playsInSilentMode: true, interruptionMode: "doNotMixPersistent", shouldPlayInBackground: true })`.
- `playlistStatusUpdate` brings place, length and, on Android, an `error`. `trackChanged` brings the new place in the list. Renew the lock screen's data on each of them (`updateLockScreenMetadata`).
- Check the sleep timer in the status event. Ordinary timers can sleep with the screen off.

### 8.3 Little data, and the next song at once (step 6)
- The tapped song plays from its web address at once. As soon as it plays, the **next one song** is loaded into the cache folder. When it is complete, put the file in place of the web address: `insert(file, index + 1)`, then `remove(index + 2)`. Never load more than one song ahead.
- A song that is in the cache folder plays from there.
- "Save data" in Settings takes the small file of every song.

---

## 9. Artist songs (step 6)

**Do not start before the owner says that a lawyer has approved the permission form and has answered the question about words and tune** (section 10).

### 9.1 Where things are
- **Songs:** Cloudflare R2, behind an address of our own such as `songs.example.in`. R2's own test address is not meant for this. No streaming format is needed: `.m4a` files, asked for in pieces, start fast.
- **Catalogue:** `catalog.json` at the same address, kept for five minutes. Its address is `SONGS` in the app's `settings.ts`. While that is empty, there are no artist songs. The app asks for it once per start and keeps the last answer in the cache folder.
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
Indian law gives 36 hours after a complaint about copyright. `CONTACT` is a public page on GitHub and not made for this, so step 6 needs the project's own mailbox (`MAIL` in `settings.ts`). "Report this song" opens a mail to it with the song's id. The owner runs `remove`. The app drops the song at its next look at the catalogue, from lists, queue and cache folder. In playlists it stays as a grey line, "No longer available", which can be deleted.

### 9.4 Counting plays
Artists want to know how often their songs are played. It is a new purpose, so **ask again,** in the words of section 7.5: once, after the first artist song that has played for 30 seconds, and in Settings. The answer is stored as `send_plays`. With a yes, a song that has played for 30 seconds sends `POST /api/play` with `{"song": "k3x9m2p7qa"}`, once per start of the song. No `sid`, no time. The server checks size, id and the limit per address as for `/api/event`, and only counts:

```sql
-- worker/migrations/0002_plays.sql
CREATE TABLE plays (song TEXT NOT NULL, day TEXT NOT NULL, count INTEGER NOT NULL, PRIMARY KEY (song, day));
```

`npm run plays` prints songs and months for the owner. These are counts from people who said yes, not all plays. Say so to the artists.

### 9.5 Sharing
The website has no pages for artist songs. "Share" sends the title, the artist and the address of the app's own store page.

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

| | Google Play (step 7) | App Store (step 8) |
|---|---|---|
| Account | US$25 once. Name, country and an email address become public | US$99 a year. From India only through the Apple Developer app on an iPhone, iPad or Mac |
| Before the launch | New personal accounts: a closed test with at least 12 people for 14 days without a break | TestFlight, then review |
| Build | App bundle, `targetSdkVersion` 36 or newer, which Expo 58 sets. Libraries must fit 16 KB pages | Made by Expo's build service, no Mac needed |
| Slow rollout | **Only for updates.** The first release reaches everybody in India at once, so the closed test counts | The same: seven days, updates only |

- **Clips at the launch:** only if Apple has said yes, or the owner decides it without an answer. Otherwise the app goes out without them.
- **Build numbers:** `versionCode` and `buildNumber` go up by one with every upload. Write each one with its date into `app/RELEASES.md`.
- **India only** in version 1: our permissions are for India, and so is the song list.
- **Privacy answers,** both stores: no account, no tracking, no adverts. If the listener says yes: "app activity" (Google) and "product interaction" (Apple), optional, not linked to a person, not shared, encrypted on the way, deleted after 180 days.
- **Privacy page** at the site, `/app-privacy`: the text of `/privacy` in the words of an app, plus: likes and playlists stay on the phone, and the phone's own backup may keep a copy; what is sent after a yes; Apple sees the internet address when a song page is open; how to delete everything (remove the app).
- **Age:** in India's privacy law everybody under 18 is a child, and Google adds rules for apps made for children. The cautious choice in Google's form is "18 and over". The owner decides, best with the lawyer.
- **Background sound** (only with step 6): Google wants a form and a short video that shows the listener starting a song and leaving the app.
- **Pictures and texts:** no cover of a listed song, no other service's name or logo, no "Spotify", no "all songs free". Say plainly: 30-second clips, full songs open in your own music app. Numbers only from `docs/results.json`.
- **Notes for the reviewers:** what the clips are and where they come from; that `/app.json` can switch them off; that the library works without a connection; from step 6 on, that every full song has written permission, which can be shown.
- **App links** (step 7): the app takes over only addresses that begin with `/song/`, because Android looks at the path and not at what follows a `?`. Every other page of the website stays in the browser. On Android, `intentFilters` in `app.config.ts` with `autoVerify: true`, the site as `host` and `pathPrefix: "/song/"`. On iPhone, `associatedDomains`, and `/song/*` in the website's file. Links to chart songs (`/?song=`) open the website.
- **After the launch:** watch the crash figures that Google and Apple show by themselves. Updates go to 5% first, then 20%, 50% and all, with at least a day in between. Stop if the share of crashes grows.
- **Signing key:** Expo's build service makes and keeps it, for both stores. Never in the repo, never in a chat.

---

## 12. Steps

One step at a time. After each: run the checks of section 13, commit, and write the owner three lines into `docs/NOTES.md`: what works now, what you did not check, what comes next.

**Do not wait for a phone.** Tests by hand (*H* in section 13) hold up no step. Put those that are still open on a list in `docs/NOTES.md`, and go on. **Tests 6, 18, 33 and 34 must be done before step 7,** and test 43 too if the player goes out. The risk: if the app is too slow on a cheap phone, you learn it late. So keep everything that opens the song list inside `songs/`, where it can be exchanged, and look at the self-check on GitHub's emulator meanwhile. An emulator does not replace a cheap phone.

| Step | Build | Done when |
|---|---|---|
| **1. Start and proof** | Folder `app/` with the settings of section 4, `shared.ts`, `data.ts`, the three tabs with nearly empty pages, a search box in Search that shows five titles, the self-check page of the test build, the automatic checks on GitHub | Tests 1 to 5, and the owner can download the test app. Test 6 as soon as somebody has a cheap Android phone |
| **2. Find songs** | The database of section 5, used for settings, visit and skips. Section 6. Of section 7: Home, Search, the song page with its cards, Like and Skip on them (kept on the phone, nothing is sent), the list page for films, singers and languages, Share, links, and Welcome with the languages only | Tests 7 to 18 |
| **3. Library** | Liked songs, playlists, history, save and restore, Settings | Tests 19 to 23 |
| **4. Clips and other apps** | Sections 7.3 to 7.6, the two other questions of Welcome, sending likes and skips after a yes. Apart from it, and in any order: `/app.json` on the website (section 7.4) | Tests 24 to 34. Test 30 belongs to the website's part |
| **5. Player** | Sections 8.1 and 8.2, the catalogue and the pages for artist songs, all with our own test sounds | Tests 35 to 43 |
| **6. Artist songs** | Sections 8.3, 9 and 10: the storage, the tool, taking songs away, counting plays. **Not before the lawyer has approved the form** | Tests 44 to 48 |
| **7. Android launch** | About, Privacy, licences, `/app-privacy` and app links on the website, store texts and pictures, release build | Tests 49 to 52, the closed test, and the owner's go |
| **8. iPhone launch** | The same for the App Store | Tests 49 to 52 on an iPhone, TestFlight, review, and the owner's go |

**Steps 5 and 6 can wait.** Without them, version 1 launches with links, with clips if Apple agrees, and without the player. Do step 7 then. Without step 6 the player has nothing to play. So start step 5 only when the owner has the lawyer's answer, or says that you should build it anyway.

**When to start step 8:** build and test for iPhone from step 1 on, but publish there only if Android listeners stay. A fair sign is that clearly more than 4 of 100 new listeners still use the app after 30 days. One public figure for music apps worldwide is 3.5 (2024). Google's console shows ours by itself.

### Step 1 in detail
1. In the repo: `npm ci`, `npx playwright install chromium`, `npm run check`. Everything must pass before you add anything. If browser test 21 fails by one pixel, your copy lacks its repair, commit `fa97bdc` (`docs/NOTES.md`).
2. Create `app/` with the commands of section 4.4. Clean up what the tool adds (section 4.6), its pictures in `assets/` too. Keep its `.gitignore`.
3. Add to the `.gitignore` of the repo: `app/.expo/`, `app/android/`, `app/ios/`, `app/src/selfcheck/examples.json`, `*.keystore`, `*.jks`, `*.p8`, `*.p12`, `*.mobileprovision`, `/permissions/`, `/songs/`. The folders `android` and `ios` are made anew by `npx expo prebuild`; never edit them by hand.
4. Put the files of section 4.4 and 16 in place. Run `tools/fonts.py` and `tools/data.mjs`, and copy the badge: `cp site/public/apple-music-badge.svg app/assets/`.
5. Draw two icons from `site/public/icon.svg`, 1024 by 1024 pixels, the way `tools/pictures.cjs` draws the website's: `icon.png` with the yellow ground up to the edges, square and without transparency, and `icon-front.png` with the door alone on a transparent ground, inside the middle 60%, because Android cuts the rest into a shape.
6. Write the layouts and pages of section 4.5, nearly empty. In a test build, Home has a line "Self-check" that opens `/selfcheck`.
7. Scripts in `app/package.json`: `data` (`node tools/data.mjs`), `check` (`data`, then `tsc --noEmit`, `jest`, and `expo export` for both phones), `android` and `ios` (`data`, then `expo run:android` or `expo run:ios`).
8. Write `.github/workflows/checks.yml`, started by every push and by hand, with the four jobs below. For public repos these machines are free. Pin actions of others to a commit.
9. Commit and push. Ask the owner to install the APK on a cheap phone (`docs/OWNER.md`, section 8) and to send back the lines of the self-check page. The step is finished without the answer.

| Job | What it does |
|---|---|
| Website | On `ubuntu-latest` with the Node of `.node-version`: `npm ci`, `npx playwright install --with-deps chromium`, `npm run check` |
| App | On `ubuntu-latest`: `npm ci` and `npm run check` in `app/` |
| Android | On `ubuntu-latest` with Java 17: `npx expo prebuild --platform android`, then `./gradlew assembleRelease` with `EXPO_PUBLIC_TEST=1`. It is signed with the debug key, so it is good for trying out and nothing else. Keep the APK as an artifact. Switch KVM on, start an emulator (`reactivecircus/android-emulator-runner`, Android 14, `x86_64`), install the APK, run Maestro |
| iPhone | On `macos-26` with Xcode 26.4 or newer: `npx expo prebuild --platform ios`, `pod install`, `xcodebuild` for the simulator in Release, without signing, with `EXPO_PUBLIC_TEST=1`. Install it in a simulator, run Maestro |

Maestro needs Java 17. Install a fixed version, not the newest. The flow of step 1 opens `songnextdoor:///selfcheck` and waits, two minutes at most, for a text that begins with "0 wrong of". **None of the two phone jobs has run anywhere yet,** so expect to repair details.

**Goals on that phone** (my choice, not measured): the first screen within 2 seconds, the songs open within 5, results within 100 ms after a pause in typing. If opening takes longer, prepare the search index in advance while the app is built, and load it ready-made. The website's files stay unchanged, and the examples of `check/` prove the new way too. Do this only if the numbers demand it.

---

## 13. Tests

**Four kinds.** *J*: Jest, on any computer. *E*: emulator and simulator on GitHub's machines, with Maestro flows. *W*: the website's own checks. *H*: by hand on a real phone, with date, phone and result in `docs/NOTES.md`.

`npm run check` in the repo and in `app/` before every commit. **No automatic test calls the real Apple or another music service:** use pretend answers (section 4.7). Never weaken a test to make something pass.

**Step 1**
1. J: all examples of `check/fold.json`, `search.json` and `next.json` give the same answers through `shared.ts`, chart songs included. The file is in section 16.
2. J: `BUILT_IN` equals `version.json`, and `LANGUAGES` what `buttonLanguages` gives. Name, line, contact, address and examples in the app equal those in `site/src/settings.ts`.
3. J and E: `npx expo config --type introspect --json` asks for no permission outside section 4.4. The finished APK shows the whole list (`aapt2 dump permissions`), because packages add their own. `package.json` holds only packages from a list in the test, so that nobody adds one unseen.
4. J: `assets/apple-music-badge.svg` is byte for byte the website's file. In `src/`, only `shared.ts`, `data.ts` and tests read files outside `app/`.
5. E: the app starts on Android and iPhone, and the self-check page ends with "0 wrong of 1109". J: the same code gives 0 wrong.
6. H: the numbers of a cheap phone.

**Step 2**

7. J: `tumhi ho`, `तुम ही हो` and `aashiqui` each show "Tum Hi Ho" among the five. `xqzt` shows the sentence of `nothingFound`. The letters `arij` show Arijit Singh among the singers, and a tap leads to that list.
8. J: letters typed while the songs open give results as soon as they are there.
9. J: a broken or half-written list in the cache folder is deleted, and the built-in one opens.
10. J: a new version is loaded, but used only after a restart. A 404 for a `next` file changes over at once, and the song on screen stays.
11. J: a `next` file that fails or takes longer than five seconds gives five stand-in cards without a message. Cards on screen do not change when the real list comes later.
12. J: `/song/tum-hi-ho-1073359419`, an old title with the same number, and `/?song=1073359419` open that song, and Back leads to Home. `/?singer=`, `/?film=` and `/?language=` open the list. Share gives the address that the website uses. An unknown number waits three seconds at most for the chart songs, then says "We don't have this song any more."
13. J: the visit: five newest count; more than four hours and a song from Search start a new one; a song from Home continues; it survives a restart; skips of the past 30 days do not come back; cards still come after 50 times "Five more".
14. J: every card shows the text of `reasonText`, unchanged. Songs from one film share a colour, two others on a page never do, and a song keeps its colour when it is opened. The colours equal those in `site/src/style.css`.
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
29. J: clips are off if `/app.json` was not read since the start, says no, is broken, or is older than an hour. Then there is no call to Apple at all, and "Open the full song" still works, also for a song that has left our list.
30. W: the build writes `/app.json` from `APP_CLIPS` and `APP_OLDEST`, and a build without clips writes `false` twice.
31. J: beside a clip, cover or badge, no other service is named. The panel covers everything. All links are right. With `ONE_TAP = false`, the panel always opens.
32. J: without an answer, or with a no, nothing is ever sent. With a yes, the body is right. Nothing is sent for the song at the top, for Home, or for cards dealt with a stand-in list. `sid` changes with a new visit.
33. H, on Android now, on an iPhone in step 8: with the real Apple, a site on your own computer (section 4.7) and `VITE_APP_CLIPS=android,ios`: five clips, covers, badges. The badge looks like the website's and leads to the song. Afterwards the app's folders hold no clip and no cover. Look with `adb shell run-as` in a debug build (`npm run android`), because a release build does not let you.
34. H, on Android now, on an iPhone in step 8: "Open the full song" for all six apps of Welcome, with the app installed and without it.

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
50. H: a link to a song, shared on WhatsApp, opens the app, or the website if the app is missing. `/`, `/about`, `/privacy` and lists open in the browser. The website serves `/.well-known/assetlinks.json` and `/.well-known/apple-app-site-association`.
51. H: an update from the store keeps likes, playlists and settings.
52. J: a build below `oldest` shows the notice, and the library still works.

---

## 14. What we took from Spotify, and what we dropped

### 14.1 How Spotify is made

| Spotify | In this app |
|---|---|
| Two native apps, Swift and Kotlin, over a shared core in C++. In 2023, more than 200 engineers worked on the iPhone app alone | One code base in React Native. Two apps would need two teams |
| Songs are plain files, fetched in pieces and kept for the next time | The same, section 8.3 |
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

- **Real phones:** speed, sound, the badge, links into other apps, Bluetooth. Do test 6 as early as you can, because everything rests on it.
- **Apple's view** of an app on Android that plays its clips. Their text does not name platforms. The owner asks before step 7.
- **Google's and Apple's reviewers:** they may find the app too thin without full songs. Library, offline search and our own picks are the answer to that.
- **The name in the two stores.** The owner looks for it before the first upload.
- **`expo-audio` with a list of songs over hours,** and swapping a web address for a file while the song before it plays. We only read its code. If it fails, replace it behind `Sound`.
- **R2 on Jio and Airtel:** how fast a song starts.
- **Painted titles:** the cut fonts have the right widths, but nobody has seen them on a phone. If a phone breaks a line differently, `Sign` can take a slightly smaller size.
- **App links** on a `workers.dev` address, and if Cloudflare serves the folder `/.well-known/`.
- **Expo's build service** with files outside `app/`.
- **The two phone jobs** on GitHub (step 1), and a computer that stands in for the site (section 4.7).
- **Words and tune of artist songs** (section 10). It decides if step 6 can happen at all, and at what price.
- **The law in general.** This is research, not legal advice.

---

## 16. Files from the trial app

They ran in the trial with the settings of section 4.4: types without a fault, all tests passed, and the code for both phones was built. Take them over as they are. Paths start at `app/`.

**`tools/data.mjs`**: Writes the built-in song list and the examples of the self-check page. It takes the next-song lists that the examples need, so that the page works without a connection.

```js
// Writes src/data.ts, and the examples for the self-check page. Run it with: npm run data
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.join(import.meta.dirname, "../..");
const read = (name) => JSON.parse(readFileSync(path.join(root, name), "utf8"));
const { version } = read("site/public/data/version.json");
const data = `site/public/data/${version}`;
const songs = read(`${data}/songs.json`);
// The same as NOT_JUDGED and buttonLanguages in words.ts, which Node cannot load by itself. A test compares them.
const NOT_JUDGED = ["bh", "gu"];
const languages = Object.entries(songs.languages).filter(([code]) => code && !NOT_JUDGED.includes(code) && songs.songs.filter((song) => song[5] === code).length >= 20);

writeFileSync(path.join(import.meta.dirname, "../src/data.ts"), `// Written by tools/data.mjs. Do not change it by hand.
import type { SongFile } from "./shared.ts";

export const BUILT_IN = "${version}";
export const MADE = "${songs.made}";
/** Languages with a button of their own, most songs first. Welcome and Search show them before the songs are open. */
export const LANGUAGES: [code: string, name: string][] = ${JSON.stringify(languages)};
export const builtIn = (): SongFile => require("../../${data}/songs.json") as SongFile;
`);

// The lists of next songs that the examples need: those of every song in a visit
const { cases, chart } = read("check/next.json");
const next = {};
for (const id of new Set(cases.flatMap((c) => c.visit))) {
  const list = read(`${data}/next/${id % 256}.json`)[id];
  if (list) next[id] = list;
}
const examples = { fold: read("check/fold.json").cases, search: read("check/search.json").cases, chart, cases, next };
writeFileSync(path.join(import.meta.dirname, "../src/selfcheck/examples.json"), JSON.stringify(examples));
```

**`tools/fonts.py`**: Cuts the title font. Run it once, and commit the three files.

```python
# Cuts the website's title font into three fixed ones, because a phone app cannot set how wide the letters are.
# pip install fonttools brotli, then: python3 app/tools/fonts.py
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

root = Path(__file__).resolve().parents[2]
out = root / "app/assets/fonts"
out.mkdir(parents=True, exist_ok=True)
for width in (75, 100, 125):
    font = instantiateVariableFont(TTFont(root / "site/public/fonts/anek-latin.woff2"), {"wdth": width})
    font.flavor = None  # .ttf instead of .woff2, which phones cannot read
    for place in (1, 3, 4, 6):  # every file needs a name of its own
        font["name"].setName(f"Anek-{width}", place, 3, 1, 0x409)
    font.save(out / f"Anek-{width}.ttf")
```

**`src/settings.ts`**

```ts
// The app's own settings. Name, line, contact, address and examples are copies from site/src/settings.ts, and a test compares them.
import Constants from "expo-constants";

export const NAME = "Song Next Door";
export const LINE = "Pick a song you love. Get the next one.";
export const CONTACT = "https://github.com/JASHD12/song-next-door/issues";
export const ADDRESS = "";
export const EXAMPLES = [1635014240, 1073359419, 6840976922, 1338741073, 1594544794, 1502968258];

/** A test build: it has the self-check page, and EXPO_PUBLIC_SITE may name a computer that stands in for the site */
export const TEST = process.env.EXPO_PUBLIC_TEST === "1";
/** Where the app gets its data. "" : nowhere, and the app works with what it has */
export const SITE = (TEST && process.env.EXPO_PUBLIC_SITE) || ADDRESS;
/** Full songs by artists: on in test builds from step 5 on, in every build from step 6 on. Set in app.config.ts */
export const PLAYER = Constants.expoConfig?.extra?.["player"] === true;
/** One tap opens the usual app. false: the panel always asks. Section 7.6 */
export const ONE_TAP = true;
/** Where the artist songs are, such as https://songs.example.in. "" : there are none. Step 6 */
export const SONGS = "";
/** The project's own mailbox, for complaints. Step 6 */
export const MAIL = "";
```

**`src/links.ts`**

```ts
import { asked } from "./shared.ts";

/** The page of the app for an address of the website: /song/tum-hi-ho-1073359419, /?song=1073359419 or /?singer=Arijit+Singh */
export function pageFor(address: string): string {
  const url = new URL(address, "https://site.invalid");
  const what = asked(url);
  if (!what) return "/";
  if (!("song" in what)) return `/list${url.search}`;
  return Number.isSafeInteger(what.song) && what.song > 0 ? `/song/${what.song}` : "/";
}
```

**`src/app/+native-intent.tsx`**

```tsx
import { pageFor } from "../links.ts";

/** Links from outside: the website's addresses, and the app's own songnextdoor:// */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    return /^https?:/.test(path) ? pageFor(path) : path;
  } catch {
    return "/";
  }
}
```

**`src/parts/sign.tsx`**: A painted title.

```tsx
import { Text } from "react-native";
import { sign } from "../shared.ts";

/** A painted title. width: the room for it, in points. room: how high it may be, as a part of that width. */
export function Sign({ title, width, room, colour }: { title: string; width: number; room: number; colour: string }) {
  const [, letters, size] = /^w(\d+) s([\d-]+)$/.exec(sign(title, room)) ?? [];
  const fontSize = (width * Number((size ?? "8").replace("-", "."))) / 100;
  return (
    <Text accessibilityRole="header" allowFontScaling={false} style={{ color: colour, fontFamily: `Anek-${letters ?? 75}`, fontSize, lineHeight: fontSize * 0.92, includeFontPadding: false }}>
      {title}
    </Text>
  );
}
```

**`src/app/selfcheck.tsx`**

```tsx
import { Redirect } from "expo-router";
import type { ComponentType } from "react";

// Spelled out here, not taken from settings.ts: only so does a normal build leave the page and its examples out.
const Page = process.env.EXPO_PUBLIC_TEST === "1" ? (require("../selfcheck/page.tsx") as { default: ComponentType }).default : null;

export default function SelfCheckPage() {
  return Page ? <Page /> : <Redirect href="/" />;
}
```

**`src/selfcheck/page.tsx`**

```tsx
import { useEffect, useState } from "react";
import { Platform, ScrollView, Text } from "react-native";
import { selfCheck } from "./run.ts";

export default function SelfCheck() {
  const [lines, setLines] = useState([`Self-check on ${Platform.OS} ${Platform.Version}`]);
  useEffect(() => {
    const tell = (line: string) => setLines((before) => [...before, line]);
    selfCheck(tell).catch((e: unknown) => tell(`Stopped: ${String(e)}`));
  }, []);
  return <ScrollView contentContainerStyle={{ padding: 24, gap: 12 }}>{lines.map((line) => <Text key={line} selectable>{line}</Text>)}</ScrollView>;
}
```

**`src/selfcheck/run.ts`**

```ts
// What the self-check page measures and compares. Only in test builds.
import { builtIn } from "../data.ts";
import { addChart, type ChartSong, deal, five, fold, type Next, NOTHING, openLibrary, picks } from "../shared.ts";
import examples from "./examples.json";

interface Case { chart: boolean; visit: number[]; skipped: number[]; shown: number[]; luck: number; picks: unknown[][]; cards: unknown[][] }

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const rest = () => new Promise<void>((done) => setTimeout(done, 0));
const middle = (times: number[]) => [...times].sort((a, b) => a - b)[times.length >> 1] ?? 0;
const ms = (time: number) => `${time.toFixed(time < 10 ? 1 : 0)} ms`;

/** Lines for the page. The last one says how many answers were wrong. */
export async function selfCheck(tell: (line: string) => void): Promise<number> {
  const { cases, chart, next } = examples as unknown as { cases: Case[]; chart: ChartSong[]; next: Record<string, Next[]> };
  const folds = examples.fold as [string, string][];
  const searches = examples.search as [string, number[]][];
  let wrong = 0;

  let from = performance.now();
  const file = builtIn();
  const read = performance.now() - from;
  from = performance.now();
  const lib = await openLibrary(file, new Map(), rest);
  tell(`Songs: read in ${ms(read)}, opened in ${ms(performance.now() - from)}`);

  const { shop, index } = lib;
  const id = (row: number) => (row < 0 ? -1 : shop.song(row).id);
  const row = (song: number) => shop.rowOf.get(song) ?? -1;
  for (const [song, list] of Object.entries(next)) shop.next.set(row(Number(song)), list);

  for (const [text, folded] of folds) if (fold(text) !== folded) wrong++;
  const times: number[] = [];
  for (const [text, ids] of searches) {
    from = performance.now();
    const found = index.find(text);
    times.push(performance.now() - from);
    if (!same(found.map(id), ids)) wrong++;
    if (times.length % 20 === 0) await rest();
  }
  tell(`Search: ${ms(middle(times))} in the middle, ${ms(Math.max(...times))} at most, ${times.length} texts`);

  const deals: number[] = [];
  const answers = async (some: Case[]) => {
    for (const c of some) {
      const [visit, skipped, shown] = [c.visit.map(row), c.skipped.map(row), c.shown.map(row)];
      from = performance.now();
      deal(shop, { ...NOTHING, visit, skipped, shown });
      deals.push(performance.now() - from);
      const right =
        same(picks(shop, visit, skipped, shown).map((p) => [id(p.row), p.reason, id(p.because)]), c.picks) &&
        same(five(shop, visit, skipped, shown, c.luck).map((p) => [id(p.row), p.reason, id(p.because), p.src]), c.cards);
      if (!right) wrong++;
      if (deals.length % 20 === 0) await rest();
    }
  };
  await answers(cases.filter((c) => !c.chart));
  addChart(lib, chart);
  await answers(cases.filter((c) => c.chart));
  tell(`Five next songs: ${ms(middle(deals))} in the middle, ${ms(Math.max(...deals))} at most, ${deals.length} visits`);
  tell(`${wrong} wrong of ${folds.length + searches.length + cases.length}`);
  return wrong;
}
```

**`src/selfcheck/run.test.ts`**

```ts
import { expect, it } from "@jest/globals";
import { selfCheck } from "./run.ts";

it("the self-check finds nothing wrong", async () => {
  const lines: string[] = [];
  expect(await selfCheck((line) => lines.push(line))).toBe(0);
  expect(lines.at(-1)).toMatch(/^0 wrong of \d{4}$/);
}, 60_000);
```

**`src/check.test.ts`**: Test 1 of section 13.

```ts
// The app must give the same answers as the Python engine, for every fixed example in check/. The same as site/test/check.spec.ts.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, beforeAll } from "@jest/globals";
import { addChart, type ChartSong, five, fold, type Library, type Next, type NextFile, openLibrary, picks, type SongFile } from "./shared.ts";

const root = path.join(__dirname, "../..");
const read = <T>(name: string): T => JSON.parse(readFileSync(path.join(root, name), "utf8")) as T;

interface NextCase {
  chart: boolean;
  visit: number[];
  skipped: number[];
  shown: number[];
  luck: number;
  picks: [id: number, reason: number, because: number][];
  cards: [id: number, reason: number, because: number, src: string][];
}

const { version } = read<{ version: string }>("site/public/data/version.json");
const folds = read<{ version: string; cases: [string, string][] }>("check/fold.json");
const searches = read<{ version: string; cases: [string, number[]][] }>("check/search.json");
const nexts = read<{ version: string; chart: ChartSong[]; cases: NextCase[] }>("check/next.json");

describe("same answers as the engine", () => {
  let lib: Library;
  const id = (row: number) => (row < 0 ? -1 : lib.shop.song(row).id);
  const row = (n: number) => lib.shop.rowOf.get(n) ?? -1;
  // One comparison for all: thousands of single ones would be slow in Jest
  const answers = (cases: NextCase[]) =>
    cases.map((c) => {
      const [visit, skipped, shown] = [c.visit.map(row), c.skipped.map(row), c.shown.map(row)];
      return {
        picks: picks(lib.shop, visit, skipped, shown).map((p) => [id(p.row), p.reason, id(p.because)]),
        cards: five(lib.shop, visit, skipped, shown, c.luck).map((p) => [id(p.row), p.reason, id(p.because), p.src]),
      };
    });
  const right = (cases: NextCase[]) => cases.map((c) => ({ picks: c.picks, cards: c.cards }));

  beforeAll(async () => {
    lib = await openLibrary(read<SongFile>(`site/public/data/${version}/songs.json`));
    for (let n = 0; n < 256; n++) {
      for (const [song, found] of Object.entries(read<NextFile>(`site/public/data/${version}/next/${n}.json`))) lib.shop.next.set(row(Number(song)), found as Next[]);
    }
  }, 60_000);

  it("all files belong to one data version", () => expect([folds.version, searches.version, nexts.version, lib.file.version]).toEqual([version, version, version, version]));
  it("spellings", () => expect(folds.cases.map(([text]) => [text, fold(text)])).toEqual(folds.cases));
  it("search", () => expect(searches.cases.map(([text]) => [text, lib.index.find(text).map(id)])).toEqual(searches.cases), 60_000);
  it("next songs", () => {
    const cases = nexts.cases.filter((c) => !c.chart);
    expect(cases.length).toBeGreaterThan(100);
    expect(answers(cases)).toEqual(right(cases));
  }, 60_000);
  // Must stay last: it adds the chart songs.
  it("next songs when the chart has new ones", () => {
    expect(addChart(lib, nexts.chart).length).toBeGreaterThan(3);
    const cases = nexts.cases.filter((c) => c.chart);
    expect(cases.length).toBeGreaterThan(100);
    expect(answers(cases)).toEqual(right(cases));
  }, 60_000);
});
```

**`src/rules.test.ts`**: Tests 2 to 4.

```ts
// Tests 2, 3 and 4: the app agrees with the website, asks for no more than it needs, and reads only what it may.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "@jest/globals";
import version from "../../site/public/data/version.json";
import { BUILT_IN, builtIn, LANGUAGES, MADE } from "./data.ts";
import * as settings from "./settings.ts";
import { buttonLanguages, openLibrary } from "./shared.ts";

const app = path.join(__dirname, "..");
const text = (name: string) => readFileSync(path.join(app, name), "utf8");

it("the built-in songs are the website's newest, with the right languages", async () => {
  expect([BUILT_IN, builtIn().version, builtIn().made]).toEqual([version.version, version.version, MADE]);
  expect(LANGUAGES).toEqual(buttonLanguages(await openLibrary(builtIn())));
}, 60_000);

it("name, line, contact, address and examples are the website's", () => {
  const site = text("../site/src/settings.ts");
  for (const name of ["NAME", "LINE", "CONTACT", "ADDRESS"] as const) expect(site).toContain(`export const ${name} = ${JSON.stringify(settings[name])};`);
  const examples = /EXAMPLES = \[(.*?)\];/s.exec(site)?.[1] ?? "";
  expect(examples.match(/^\s*\d+/gm)?.map(Number)).toEqual(settings.EXAMPLES);
});

/** Whoever adds a package or a permission also has to add it here, and to say why in the commit */
const PACKAGES = [
  "expo", "expo-audio", "expo-build-properties", "expo-constants", "expo-crypto", "expo-file-system", "expo-font", "expo-image", "expo-linking", "expo-router", "expo-sharing",
  "expo-sqlite", "expo-status-bar", "expo-system-ui", "react", "react-dom", "react-native", "react-native-safe-area-context", "react-native-screens",
];
const PERMISSIONS = ["android.permission.INTERNET", "android.permission.MODIFY_AUDIO_SETTINGS"];

it("no package and no permission comes in unseen", () => {
  expect(Object.keys(JSON.parse(text("package.json")).dependencies).sort()).toEqual(PACKAGES);
  const env = { ...process.env, EXPO_NO_TELEMETRY: "1" };
  const config = JSON.parse(execFileSync("npx", ["expo", "config", "--type", "introspect", "--json"], { cwd: app, encoding: "utf8", env }));
  const asked = (config._internal.modResults.android.manifest.manifest["uses-permission"] as { $: Record<string, string> }[]).filter(({ $ }) => $["tools:node"] !== "remove").map(({ $ }) => $["android:name"]);
  expect(asked.sort()).toEqual(PERMISSIONS);
}, 60_000);

it("Apple's badge is unchanged, and only shared.ts, data.ts and tests read files outside app/", () => {
  expect(readFileSync(path.join(app, "assets/apple-music-badge.svg")).equals(readFileSync(path.join(app, "../site/public/apple-music-badge.svg")))).toBe(true);
  const outside = (readdirSync(path.join(app, "src"), { recursive: true }) as string[])
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
    .filter((file) => (text(`src/${file}`).match(/(?:from|require\(|import\() ?"(\.[^"]+)"/g) ?? []).some((line) => path.relative(app, path.resolve(app, "src", path.dirname(file), line.slice(line.indexOf('"') + 1, -1))).startsWith("..")));
  expect(outside.sort()).toEqual(["data.ts", "shared.ts"]);
});
```

**`src/links.test.tsx`**: Links, lists, colours and painted titles, for step 2.

```tsx
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { redirectSystemPath } from "./app/+native-intent.tsx";
import { builtIn } from "./data.ts";
import { pageFor } from "./links.ts";
import { Sign } from "./parts/sign.tsx";
import { filmList, listOf, moreOf, openLibrary, Paint, singerList, songLink, songPage } from "./shared.ts";

it("the website's addresses lead to pages of the app", () => {
  const to = (path: string) => redirectSystemPath({ path, initial: true });
  const site = "https://site.example";
  expect([
    songPage("Tum Hi Ho", 1073359419), songLink(1073359419), singerList("Arijit Singh"), filmList("Aashiqui 2", 1073359419), "/", "/?song=<b>", "/song/x", "/song/-5",
  ].map((address) => to(site + address))).toEqual(["/song/1073359419", "/song/1073359419", "/list?singer=Arijit+Singh", "/list?film=Aashiqui+2&of=1073359419", "/", "/", "/", "/song/5"]);
  expect([to("songnextdoor:///song/5"), to("/library"), to("https://%")]).toEqual(["songnextdoor:///song/5", "/library", "/"]);
});

it("lists, colours and painted titles come from the website's files", async () => {
  const lib = await openLibrary(builtIn());
  const row = lib.shop.rowOf.get(1073359419) ?? -1;
  const more = moreOf(lib, row);
  expect(pageFor(more.film)).toBe("/list?film=Aashiqui+2&of=1073359419");
  const film = listOf(lib, { film: "Aashiqui 2", of: 1073359419 });
  expect(film?.title).toBe("Songs from Aashiqui 2");
  expect(film?.rows).toContain(row);
  expect(new Set(new Paint().page((film?.rows ?? []).map((r) => lib.shop.song(r)))).size).toBe(1);
  await render(<Sign title="Tum Hi Ho" width={336} room={0.5} colour="#14204a" />);
  const style = screen.getByText("Tum Hi Ho").props["style"];
  expect(style.fontFamily).toMatch(/^Anek-(75|100|125)$/);
  expect(style.fontSize).toBeGreaterThan(30);
}, 60_000);

it("the cut fonts have the widths that sign.ts counts with", () => {
  for (const width of [75, 100, 125]) expect(readFileSync(path.join(__dirname, `../assets/fonts/Anek-${width}.ttf`)).length).toBeGreaterThan(10_000);
});
```

**`src/router.test.tsx`**: Tabs, links and Back. The trial's pages only showed a word, so replace those texts with what the real pages show.

```tsx
import { expect, it } from "@jest/globals";
import { fireEvent } from "@testing-library/react-native";
import { renderRouter, screen, testRouter } from "expo-router/testing-library";

it("a link opens the song, with the tabs and the mini-player, and Back leads to Home", async () => {
  await renderRouter("./src/app", { initialUrl: "/song/1073359419" });
  expect(await screen.findByText("Song 1073359419 tumhi")).toBeTruthy();
  expect(screen.getByLabelText("Now playing")).toBeTruthy();
  expect(testRouter.canGoBack()).toBe(true);
  await testRouter.back();
  expect(await screen.findByText("index")).toBeTruthy();
});
it("a song opened in Search stays in Search", async () => {
  await renderRouter("./src/app", { initialUrl: "/search" });
  await fireEvent.press(await screen.findByText("search"));
  expect(await screen.findByText("Song 1073359419 tumhi")).toBeTruthy();
  expect(screen.getByLabelText("Now playing")).toBeTruthy();
});
```

**`src/test/sqlite.ts`**: The database for tests, for step 2.

```ts
// Stands in for expo-sqlite in Jest: the same calls, on the SQLite that Node brings along.
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

class Database {
  private readonly db: DatabaseSync;
  constructor(name: string) { this.db = new DatabaseSync(name); }
  async execAsync(sql: string) { this.db.exec(sql); }
  async runAsync(sql: string, ...values: SQLInputValue[]) {
    const { changes, lastInsertRowid } = this.db.prepare(sql).run(...values);
    return { changes: Number(changes), lastInsertRowId: Number(lastInsertRowid) };
  }
  async getAllAsync(sql: string, ...values: SQLInputValue[]) { return this.db.prepare(sql).all(...values).map((row) => ({ ...row })); }
  async getFirstAsync(sql: string, ...values: SQLInputValue[]) { const row = this.db.prepare(sql).get(...values); return row ? { ...row } : null; }
  async withTransactionAsync(task: () => Promise<void>) {
    this.db.exec("BEGIN");
    try { await task(); this.db.exec("COMMIT"); } catch (e) { this.db.exec("ROLLBACK"); throw e; }
  }
  async closeAsync() { this.db.close(); }
}

export const openDatabaseAsync = async (name: string) => new Database(name);
```

**`src/test/sqlite.test.ts`**

```ts
import { expect, it, jest } from "@jest/globals";
import { openDatabaseAsync } from "expo-sqlite";

jest.mock("expo-sqlite", () => require("./sqlite.ts"));

it("a database for tests: values, foreign keys, and a transaction that fails leaves nothing", async () => {
  const db = await openDatabaseAsync(":memory:");
  await db.execAsync("PRAGMA foreign_keys = ON; CREATE TABLE songs (key TEXT PRIMARY KEY, title TEXT NOT NULL); CREATE TABLE likes (key TEXT PRIMARY KEY REFERENCES songs (key), at INTEGER NOT NULL);");
  await db.runAsync("INSERT INTO songs VALUES (?, ?)", "a:1", "One");
  await expect(db.runAsync("INSERT INTO likes VALUES (?, ?)", "a:2", 5)).rejects.toThrow(/FOREIGN KEY/);
  await expect(db.withTransactionAsync(async () => { await db.runAsync("INSERT INTO likes VALUES (?, ?)", "a:1", 5); throw new Error("stop"); })).rejects.toThrow("stop");
  expect(await db.getAllAsync("SELECT * FROM likes")).toEqual([]);
  expect(await db.getFirstAsync("SELECT title FROM songs WHERE key = ?", "a:1")).toEqual({ title: "One" });
});
```
