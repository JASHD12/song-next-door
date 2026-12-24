# Song Next Door: handover for the phone app

Prepared 24 December 2026, for Android first and iPhone second. Read `HANDOVER.md` before this file. It has the rules, the data shapes and the recommender, and this file does not repeat them. About the app, this file decides. About the website, `HANDOVER.md` decides.

**Status.** Nothing of the app is built. The owner has approved this plan. A trial app outside this repo proved the riskiest parts (section 4.3), but nothing has run on a phone yet. **Next: step 1 in section 12.**

**Start here:** read `HANDOVER.md`, `AGENTS.md` and this file. Then do step 1, and only step 1.

---

## 1. The job

Build a free app for people who like Indian songs. It feels like a full music app: search, playlists, likes, a player, picks for you. Two kinds of songs are in it, and they are never mixed up:

- **Listed songs:** the 12,000 film and pop songs of the website, plus Apple's chart songs. The app plays Apple's 30-second clip after a tap. The full song opens in the music app that the listener already uses.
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
- *Test build*: a build with `EXPO_PUBLIC_TEST=1`. It has a self-check page and may talk to a computer on the same network.

---

## 2. The rules, in the app

Every rule in section 2 of `HANDOVER.md` holds here too. This is what they mean in an app:

1. **Apple's clip, cover and badge exist only on the song page.** Never in Home, Search, Library, a playlist, the queue, the mini-player, the lock screen, a notification, a shared picture or a store screenshot. Lists show a letter tile of our own.
2. **A clip plays only after a tap on it,** one at a time. When it ends, nothing starts. It stops when its page or the app leaves the screen.
3. **Never save anything of Apple's:** no `downloadFirst`, no `preload`, no database, and `cachePolicy="none"` for covers.
4. **Beside Apple's things, no other service is named.** The button says "Open the full song", without a name or a logo.
5. **No full song without written proof.** Every artist song carries the number of a signed permission. No proof, no song. This includes songs "for testing": use sounds that we made ourselves.
6. **Nothing is sent about a listener without a clear yes.** No library for adverts, statistics or crash reports.
7. **No look or word of Spotify's:** no green on black, no round wave icon, no name with "-potify", and none of its names such as Blend, Jam, Wrapped or Canvas. Our look is the website's yellow station board.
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

**Do not build:** accounts, sync between phones, adverts, payments, push messages, lyrics, comments, chat, uploads by listeners, a YouTube player, unofficial access to other music services, a download button, or AI-written text. Section 14 gives the reasons.

If this file is silent or contradicts itself, take the cautious reading, write your assumption into `docs/NOTES.md`, and go on.

**Changes to the website.** The app needs four small additions there, each named in its step: the file `/app.json` (step 4), the play counter (step 6), a privacy page for the app and the files for app links (step 7). Everything else on the website stays as it is, and `npm run check` must still pass.

---

## 4. What is there to build on

### 4.1 Reused from the website, unchanged

One file, `app/src/shared.ts`, brings these in. Apart from it, only `data.ts` and the tests may read files outside `app/`.

| Website file | What the app uses |
|---|---|
| `fold.ts`, `search.ts` | `fold(text)`; `lib.index.find(text)` for five songs |
| `library.ts`, `incoming.ts` | `openLibrary(file, new Map(), rest)`; `addChart(lib, songs)`, 20 songs at a time |
| `rank.ts` | `lib.shop.rowOf`, `song`, `popular`, `next`, `shipped`; `NEWEST`; `fromClues(shop, song)` |
| `memory.ts` | `NOTHING`, `choose`, `skip`, `deal(shop, memory)`: five cards, already shuffled |
| `words.ts` | `factsOf`, `shortFacts`, `buttonLanguages`, `languageName`, `reasonText`, `nothingFound` |
| `apple.ts` | `new Apple(tell)`, `want(ids)`, `track(id)`: the calls to Apple with all their limits |
| `types.ts` | The shapes of the files and of a chart song |

**Do not import** `settings.ts` or `apps.ts`: they read a value that only Vite has. **Write new ones** for `page.ts`, `files.ts`, `events.ts`, `player.ts`, `share.ts` and `apps.ts`. Read the old ones first. `page.ts` shows how a late answer is dropped (`turn`), and the app needs the same.

### 4.2 Folder

```
app/
  app.config.ts  metro.config.js  jest.config.js  tsconfig.json  package.json  AGENTS.md
  assets/              icons, apple-music-badge.svg (an exact copy)
  tools/data.mjs       writes src/data.ts
  flows/               tests for emulator and simulator (Maestro)
  src/
    app/               one file per page (expo-router)
    shared.ts          brings in the website's files
    data.ts            which song list ships inside the app. Written by tools/data.mjs
    settings.ts        name, addresses, built-in switches
    texts.ts           every sentence the app says, so that Hindi can be added later
    songs/             opening and renewing the song list, next songs, film and singer names
    visit.ts           the visit, skips, cards
    store/             database, library, save and restore
    apple/             clip, cover, badge, the panel of other apps
    player/            section 8
    parts/             song row, card, letter tile, buttons
```

### 4.3 What the trial app proved

| Tried | Result |
|---|---|
| The website's files in an Expo app, with TypeScript set to strict | No change needed |
| Building the code for Android and iPhone (`expo export`) | Works: 3.7 MB each, with the song list and the navigation |
| All 1,112 examples of `check/` on an older version (0.12, from 2022) of Hermes, the phone's JavaScript engine | No wrong answer. The newest Hermes compiled the same code, but could not run here |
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
cd app && npx expo install expo-router expo-audio expo-sqlite expo-file-system expo-image expo-font expo-crypto expo-sharing expo-linking expo-constants expo-system-ui expo-status-bar expo-build-properties react-native-safe-area-context react-native-screens react-dom @expo-google-fonts/yatra-one
```

```bash
npx expo install --dev jest-expo jest @types/jest @jest/globals @testing-library/react-native
```

`react-dom` is only there because `expo-router` asks for it. Unless Expo picks its version, npm takes a newer one, and the last command stops with `ERESOLVE`.

The versions that worked together: expo 58.1.5, react-native 0.88.2, react 19.3.0, typescript 6.0.3 (Expo's choice; the website's own version stays), jest 30.5.2, @testing-library/react-native 14.1.1. Set `EXPO_NO_TELEMETRY=1`: Expo's tools otherwise send usage statistics.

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
  "compilerOptions": { "strict": true, "allowImportingTsExtensions": true, "noUncheckedIndexedAccess": true, "exactOptionalPropertyTypes": true },
  "include": ["**/*.ts", "**/*.tsx", ".expo/types/**/*.ts", "expo-env.d.ts"]
}
```

**`src/shared.ts`**

```ts
export * from "../../site/src/fold.ts";
export * from "../../site/src/library.ts";
export * from "../../site/src/memory.ts";
export * from "../../site/src/rank.ts";
export * from "../../site/src/words.ts";
export { Apple, readTrack, type Track } from "../../site/src/apple.ts";
export type * from "../../site/src/types.ts";
```

**`src/data.ts`**, written by `tools/data.mjs` from `site/public/data/version.json`. The list is read only when asked for, so the first screen does not wait for it.

```ts
import type { SongFile } from "./shared.ts";

export const BUILT_IN = "bd153cd3b3";
export const builtIn = (): SongFile => require("../../site/public/data/bd153cd3b3/songs.json") as SongFile;
```

**`app.config.ts`**: the parts that matter.

```ts
import type { ExpoConfig } from "expo/config";

const test = process.env["EXPO_PUBLIC_TEST"] === "1";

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
  ios: { bundleIdentifier: "com.songnextdoor.app", supportsTablet: false, config: { usesNonExemptEncryption: false } },
  plugins: [
    "expo-router", "expo-sqlite", "expo-system-ui",
    ["expo-audio", { microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: false }], // true from step 5 on
    ["expo-build-properties", { android: { usesCleartextTraffic: test } }],
  ],
};
export default config;
```

In `package.json`, `main` is `expo-router/entry`. The permissions that remain are INTERNET, ACCESS_NETWORK_STATE and MODIFY_AUDIO_SETTINGS, and with background sound also FOREGROUND_SERVICE and FOREGROUND_SERVICE_MEDIA_PLAYBACK. Test 3 keeps this list.

### 4.5 Pages and tabs

Each tab has its own pile of pages, so a song opened in Search stays in Search, and the tabs and mini-player stay visible on every page. The names in brackets are part of the folder names:

```
src/app/_layout.tsx                                 the outer pile: tabs, and the player over them
src/app/player.tsx                                  the full player (step 5)
src/app/welcome.tsx                                 first start
src/app/+native-intent.tsx                          turns the website's links into the app's
src/app/(tabs)/_layout.tsx                          the three tabs, with the mini-player above the bar
src/app/(tabs)/(home,search,library)/_layout.tsx    one pile per tab
src/app/(tabs)/(home,search,library)/song/[id].tsx  exists in all three tabs. The same for film, singer, language, artist-song
src/app/(tabs)/(home)/index.tsx
src/app/(tabs)/(search)/search.tsx
src/app/(tabs)/(library)/library.tsx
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

```tsx
// src/app/+native-intent.tsx. The website's link /?song=1073359419 is /song/1073359419 in the app
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    const url = new URL(path, "app://app");
    const id = url.searchParams.get("song") ?? "";
    return /^[1-9]\d{0,11}$/.test(id) ? `/song/${id}` : /^https?:$/.test(url.protocol) ? "/" : path;
  } catch {
    return "/";
  }
}
```

The pages of a film or singer are named after a song, because places in the lists change with every song list: `/film/1635014240` is the film of that song, `/singer/1635014240?n=0` its first singer.

Test pages with `renderRouter`, `screen` and `testRouter` from `expo-router/testing-library`. With `@testing-library/react-native` 14, `render` and `fireEvent` must be awaited.

### 4.6 Traps

| Trap | What to do |
|---|---|
| `create-expo-app` puts its own `LICENSE`, `AGENTS.md`, `.claude/`, `app.json`, `App.tsx` and `index.ts` into `app/` | Delete all of them. `app.config.ts` and `expo-router` take the place of the last three. Then write a short `AGENTS.md` that points to this file |
| Tests with the real 12,000 songs are slow and can pass the 5-second limit | Use the small list in `site/test/small.ts`. Only test 1 opens the real one |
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
- `settings` holds, by name: `languages`, `usual_app`, `send` (`yes`, `no`, or missing: not asked), `visit`, `save_data`, `chart` (the last answer of `/api/new`), `switches` (the last `/app.json`, with its time), and from step 5 on `player`.
- Every change of more than one table runs in one transaction. Times are milliseconds since 1970.
- A later version changes the tables in numbered steps, each in one transaction. Keep a small database of every released version as a test file.

**The cache folder** (`Paths.cache`) holds everything that can be loaded again. The phone may empty it at any time, and the app must then still work:

| Folder | What |
|---|---|
| `songs/<version>/songs.json` | A newer song list than the built-in one |
| `next/<version>/<n>.json` | Next songs, as on the website. All 256 files together are 16.5 MB, unpacked |
| `sound/` | Artist songs, 200 MB at most, the longest unused deleted first (step 6) |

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
1. Draw the first screen at once, with the search box usable. Under it: "Loading songs…"
2. Open the newest complete list on the phone: the built-in one, or the one in the cache folder if its `made` is later. Pass `rest`, so that the app answers taps meanwhile. If the cached one is broken, delete it and take the built-in one.
3. Then run the search for whatever was typed meanwhile.

### 6.2 A newer list
Once per start, ask the site for `/data/version.json`. If the version is new, load its `songs.json` into the cache folder in the background, check it (JSON, the same version inside, more than 1,000 songs), and use it **from the next start on.** While the app runs, rows stay the same.

**One exception:** the site keeps only its two newest versions. If a `next` file answers 404, the list on the phone is too old. Load the new list and change over at once: translate the songs on screen and in the visit by their Apple numbers, and drop what the new list does not have.

### 6.3 Next songs
As on the website: `/data/<version>/next/<Apple song number modulo 256>.json`, each loaded once and kept in the cache folder. `deal` needs the lists of the last five songs of the visit (`NEWEST`).

### 6.4 Without a connection
If a list cannot be loaded within five seconds, the app works out a stand-in for that song: `shop.next.set(row, fromClues(shop, shop.song(row)))`. The reasons are then "Same film", "Also by" and "Popular in", and they are true.
- No error message. Cards on screen never change by themselves; the next set of cards tries the real list again.
- Remember which rows have a stand-in. Votes on cards that were dealt with one are never sent: they would measure something else than our engine.

### 6.5 Chart songs
Ask `/api/new` in the background, once per start and again after six hours. Keep the last answer in `settings` and use it when there is no connection. Add the songs with `addChart`, 20 at a time, with a rest in between.

### 6.6 The visit
- As on the website, the visit is the songs that the listener opened, or liked on a card, newest last, and the last five count. Unlike there, **it is saved** and survives a restart. Only listed songs are in it: the engine does not know artist songs.
- **A new visit starts** when a song is opened from Search, a list, a playlist or a link, and the last tap in the app is more than four hours ago. Opening a song from "Next after …" on Home always continues the old one.
- `skipped` in memory: only the skips of this run of the app. Each of them halves the scores of other songs by the same main singer, and a month of skips would bury everybody.
- `shown` in memory: every song that was on a card in this visit, plus the skips of the past 30 days, so that these do not come back.
- The app can stay open for days, and `shown` grows. Empty it, except for the skips, when a new visit starts, and once more when `deal` gives fewer than five cards.
- **Back** shows the earlier page as it was left and does not change the visit. "Five more" on it first moves that page's song to the end of the visit.

---

## 7. The screens

### 7.1 What is on them

| Screen | What is on it |
|---|---|
| **Welcome**, first start only | 1. Languages: the names from `buttonLanguages`, several may be chosen, "Skip" is there. 2. "Where do you listen to full songs?": Spotify, YouTube Music, JioSaavn, Apple Music, "Ask me each time". 3. The question of section 7.5. A link that opened the app shows its song first, and Welcome comes at the next start |
| **Home** | From top to bottom: "Next after *title*", five songs with their reasons (if there is a visit). "Full songs by artists" (if there are any). For each chosen language "Best known in *language*", 12 songs and "All". "Lately on Apple's India chart", chart songs in the chosen languages. Without a visit, the six `EXAMPLES` stand first under "Try one of these" |
| **Search** | Search box. Five songs from `find` on every pause in typing (80 ms). Below them up to three films and three singers whose name, or a word of it, begins with the typed text (compare the `fold` of both; most songs first), and artist songs whose title or artist does. The sentence of `nothingFound` appears only if all of these are empty. Before typing: buttons for all languages |
| **Library** | "Liked songs", the playlists, "History". Making, renaming, deleting, and sorting a playlist. "Save my library" and "Restore" |
| **Song page** | Title in Yatra One, film, singers, year, language, "Explicit". Cover, "Hear a clip", badge with "provided courtesy of iTunes". "Open the full song", Like, "Add to playlist", Share. Film, singers and language lead to their pages. Below: five cards and "Five more" |
| A card | Title, film, main singer, year, the reason, cover, clip and badge as above, Like, Skip, "Open the full song". A tap on the title goes to that song |
| **Film, singer, language** | Their songs, best known first |
| **Artist song** | Our own cover or a letter tile, title, artist, "Play", Like, "Add to playlist", Share, "Report this song", more songs by this artist |
| **Mini-player, player** | Section 8 |
| **Settings** | The choices of Welcome again, "Save data" (step 6), "Clear history", About, Privacy, Contact |

- Every row in a list has: letter tile, title, `shortFacts`, and a menu with Like, "Add to playlist" and Share. A tap opens the song page. For an artist song in a list, a tap plays it.
- **Letter tile:** the first letter of the title on one of eight quiet colours, chosen by the key, so that a song always looks the same.
- **Home's five cards** come from `deal`, but they carry no Like or Skip and do not go into `shown`. Deal them again only when the newest song of the visit has changed.
- If the site has no address yet (`SITE` is empty): no Share button, no chart songs, stand-in lists only. Everything else works.

### 7.2 What happens when

| The listener | On screen | Visit and library | Sent, if the answer was yes |
|---|---|---|---|
| opens a song from anywhere | its song page, five new cards | end of the visit, history | nothing |
| taps Like on a card | the card says "Liked", nothing moves | end of the visit, liked songs | `like` |
| taps Skip on a card | the card says "Skipped" and fades, but its badge does not | skips | `skip` |
| taps "Five more" | five new cards | no change | nothing |
| starts a clip on a card | the button says "Stop" | no change | `clip` |
| taps the badge or "Open the full song" of a card | the other app opens | no change | `open` |
| taps Like at the top of the song page or in a list | the heart is filled; a second tap empties it | liked songs only | nothing |
| taps clip, badge or "Open the full song" at the top of the song page | as on a card | no change | nothing |

A vote on a card cannot be taken back, as on the website. The song itself can be taken out of the liked songs. Votes come only from cards on a song page, never from Home or a list.

### 7.3 Apple's clip, cover and badge
- Section 7.5 of `HANDOVER.md` holds word for word: which addresses are accepted, at most 15 calls a minute, one minute of quiet after an error, no cover or clip without a badge link. `apple.ts` does all of that.
- Several song pages can lie on top of each other. Only the page in sight calls `want`.
- **Badge:** the exact file of the website, at least 30 high with space around it, label "Listen on Apple Music". Compare its look on both phones with the website. If `expo-image` draws it wrongly, show the same file with `react-native-svg`. Never convert or redraw it.
- **Clip:** one `createAudioPlayer` for the whole app, made at the tap and released at the end. Before it: `setAudioModeAsync({ playsInSilentMode: true, interruptionMode: "doNotMix", shouldPlayInBackground: false })`. With this mode, other apps go on playing afterwards. Never call `setActiveForLockScreen` for it. It stops when it ends, when its page loses sight, when the panel opens, and when the app leaves the screen (`AppState`).
- Starting a clip pauses an artist song, which stays paused until the listener starts it again.

### 7.4 The off switch
The website's build writes `/app.json`:

```json
{"clips": {"android": false, "ios": false}, "oldest": {"android": 1, "ios": 1}}
```

- `clips` comes from a new line in `site/src/settings.ts`, `export const APP_CLIPS = "";`, which the owner sets to `android`, `ios` or `android,ios`. A build without clips writes `false` for both. So `npm run deploy-without-clips` takes the clips off the website and the app together.
- The app asks once per start, and again when it comes back to the screen after six hours. **Built in is "off".** Clips, covers and badges appear only if the last answer said yes and is less than 24 hours old.
- With clips off, the app makes no call to Apple. "Open the full song" may then name its services, Apple Music included.
- `oldest`: a build below this number shows "Please update the app" at the top of Home. Nothing else stops working.
- The website's tests check both builds: with and without clips.

### 7.5 The question about likes and skips
Apple wants a clear yes, even for data that names nobody. Both buttons look the same, and nothing is chosen beforehand:

> **May the app tell us which picks you like?**
> If you say yes, it sends us the song when you like or skip a pick, play its clip or open it. We learn if our picks are good. We cannot tell who you are, and we delete it after 180 days.
> **[Yes, send it]  [No, keep it on my phone]**

- No answer means no. It can be changed in Settings at any time.
- With a yes, send the same body as the website to `POST /api/event` (section 8.1 of `HANDOVER.md`), and ignore the answer. `sid` is new at every start of the app and with every new visit, and is never stored. The server accepts calls without an `Origin` header, as an app sends them.
- The report then counts votes from the website and the app together.

### 7.6 "Open the full song"
- With a usual app chosen, one tap opens it at the search for title and main singer, with the addresses of section 7.6 of `HANDOVER.md`. For Apple Music, it is the link of the badge.
- With "Ask me each time", it opens a panel that covers the whole screen, with the names in plain text, no cover, no clip and no badge. The panel can also remember the choice.
- **Why one tap is allowed:** the listener chose the service, not we, and beside Apple's clip no service is named. This is our reading of Apple's rules, and the owner asks Apple about it. If Apple says no, or has not answered before the launch, set `ONE_TAP = false` in `src/settings.ts`: then the button always opens the panel.
- Open links with `Linking.openURL`. The phone picks the app or the browser. Do not ask which apps are installed.

### 7.7 Look and access
- Colours, light: page `#ffffff`, text `#17150f`, quiet text `#5b574c`, lines `#d8d4c9`, soft areas `#f4f2ec`, strong `#ffc31f` with text `#17150f` on it. Dark: page `#14130f`, text `#f5f2e9`, quiet text `#b8b2a3`, lines `#3d392f`, cards `#1d1b16`, soft areas `#24221b`, the same strong colour.
- Yatra One for titles, the phone's own font for the rest. Tamil, Telugu and other scripts fall back to the phone's font.
- Everything that can be tapped is at least 48 by 48 and has a label for the screen reader. Text grows with the phone's setting, up to twice the size, and nothing is cut off at a width of 360.
- Android's Back closes a panel first, then goes one page back, then leaves the app.

---

## 8. The player (step 5)

Only for artist songs. Until step 6 is finished it plays test sounds that we make ourselves, and it is not in a public release: no "Play" button, no mini-player, `enableBackgroundPlayback: false`.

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
- **Catalogue:** `catalog.json` at the same address, kept for five minutes. The app asks for it once per start and keeps the last answer in the cache folder.
- **Permissions:** the folder `/permissions/` with the signed papers and `register.json`. It is in `.gitignore`, and the launch check fails if git knows a file in it. The owner keeps a second copy.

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
| `add <file> --proof P0001` | Refuses without a matching entry in the register. Reads the file, measures it, writes both versions and the cover into a local folder. A person must listen to the result and confirm |
| `check` | Every song in the catalogue has a proof that has not run out, both files, the right length and loudness |
| `publish` | The owner only. `check`, then uploads files first and the catalogue last |
| `remove <id>` | The owner only. Takes the song out of the catalogue, deletes its files, and tells the owner to empty Cloudflare's cache for them |

- **Two versions:** AAC, 128 kbit/s (about 1 MB a minute), and 64 kbit/s HE-AAC for "Save data". Ready-made `ffmpeg` often lacks the encoder for HE-AAC (`libfdk_aac`); then take AAC with 96. Both with `-movflags +faststart`, so that they start before they are complete.
- **Loudness:** −14 LUFS, peaks at most −1 dB, in two passes (`loudnorm`), once, when the song is added.
- **Is it really theirs?** Look the recording up with a sound fingerprint before accepting it (AcoustID is free only for non-commercial use, AudD costs money: ask the owner). A hit under another name means: do not add it, and ask.

### 9.3 Taking a song away
Indian law gives 36 hours after a complaint about copyright. "Report this song" writes to `CONTACT` with the song's id. The owner runs `remove`. The app drops the song at its next look at the catalogue, from lists, queue and cache folder. In playlists it stays as a grey line, "No longer available", which can be deleted.

### 9.4 Counting plays
Artists want to know how often their songs are played. It is a new purpose, so **ask again,** in the words of section 7.5. With a yes, a song that has played for 30 seconds sends `POST /api/play` with `{"song": "k3x9m2p7qa"}`, once per start of the song. No `sid`, no time. The server checks size, id and the limit per address as for `/api/event`, and only counts:

```sql
-- worker/migrations/0002_plays.sql
CREATE TABLE plays (song TEXT NOT NULL, day TEXT NOT NULL, count INTEGER NOT NULL, PRIMARY KEY (song, day));
```

`npm run plays` prints songs and months for the owner. These are counts from people who said yes, not all plays. Say so to the artists.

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

- **India only** in version 1: our permissions are for India, and so is the song list.
- **Privacy answers,** both stores: no account, no tracking, no adverts. If the listener says yes: "app activity" (Google) and "product interaction" (Apple), optional, not linked to a person, not shared, encrypted on the way, deleted after 180 days.
- **Privacy page** at the site, `/app-privacy`: the text of `/privacy` in the words of an app, plus: likes and playlists stay on the phone, and the phone's own backup may keep a copy; what is sent after a yes; Apple sees the internet address when a song page is open; how to delete everything (remove the app).
- **Age:** in India's privacy law everybody under 18 is a child, and Google adds rules for apps made for children. The cautious choice in Google's form is "18 and over". The owner decides, best with the lawyer.
- **Background sound** (only with step 6): Google wants a form and a short video that shows the listener starting a song and leaving the app.
- **Pictures and texts:** no cover of a listed song, no other service's name or logo, no "Spotify", no "all songs free". Say plainly: 30-second clips, full songs open in your own music app. Numbers only from `docs/results.json`.
- **Notes for the reviewers:** what the clips are and where they come from; that `/app.json` can switch them off; that the library works without a connection; from step 6 on, that every full song has written permission, which can be shown.
- **After the launch:** watch the crash figures that Google and Apple show by themselves. Updates go to 5% first, then 20%, 50% and all, with at least a day in between. Stop if the share of crashes grows.
- **Signing key:** Expo's build service makes and keeps it, for both stores. Never in the repo, never in a chat.

---

## 12. Steps

One step at a time. After each: run the checks of section 13, commit, and write the owner three lines into `docs/NOTES.md`: what works now, what you did not check, what comes next.

| Step | Build | Done when |
|---|---|---|
| **1. Start and proof** | Folder `app/` with the settings of section 4, `shared.ts`, `data.ts`, a bare first page with the search box, the self-check page of the test build, the automatic checks on GitHub | Tests 1 to 6. The owner has the test app on a cheap Android phone, and the numbers are in `docs/NOTES.md` |
| **2. Find songs** | The database of section 5, used for settings, visit and skips. Section 6. Of section 7: Home, Search, the song page with its cards, Like and Skip on them (kept on the phone, nothing is sent), film, singer and language pages, Share, links, and Welcome with the languages only | Tests 7 to 18 |
| **3. Library** | Liked songs, playlists, history, save and restore, Settings | Tests 19 to 23 |
| **4. Clips and other apps** | Sections 7.3 to 7.6, `/app.json` on the website, the two other questions of Welcome, sending likes and skips after a yes | Tests 24 to 34 |
| **5. Player** | Sections 8.1 and 8.2 with our own test sounds | Tests 35 to 43 |
| **6. Artist songs** | Sections 8.3, 9 and 10. **Not before the lawyer has approved the form** | Tests 44 to 48 |
| **7. Android launch** | About, Privacy, licences, `/app-privacy` and app links on the website, store texts and pictures, release build | Tests 49 to 52, the closed test, and the owner's go |
| **8. iPhone launch** | The same for the App Store | Tests 49 to 52 on an iPhone, TestFlight, review, and the owner's go |

**Steps 5 and 6 can wait.** Without them, version 1 launches with clips and links, and the player stays out. Do step 7 then. Without step 6 the player has nothing to play. So start step 5 only when the owner has the lawyer's answer, or says that you should build it anyway.

**When to start step 8:** build and test for iPhone from step 1 on, but publish there only if Android listeners stay. A fair sign is that clearly more than 4 of 100 new listeners still use the app after 30 days. One public figure for music apps worldwide is 3.5 (2024). Google's console shows ours by itself.

### Step 1 in detail
1. Run `npm ci && npm run check` in the repo and see that everything passes before you add anything.
2. Create `app/` with the commands of section 4.4. Clean up what the tool adds (section 4.6).
3. Add to `.gitignore`: `app/.expo/`, `app/android/`, `app/ios/`, `*.keystore`, `*.jks`, `*.p8`, `*.p12`, `*.mobileprovision`, `/permissions/`. The folders `android` and `ios` are made anew by `npx expo prebuild`; never edit them by hand.
4. Write `tools/data.mjs`, `shared.ts`, `data.ts`, `settings.ts` and tests 1 to 4.
5. Put scripts into `app/package.json`: `check` (types, then Jest, then `expo export` for both phones), `data`, `android`, `ios`.
6. Write the self-check page at `/selfcheck`. It shows: the time to open the songs, the time per search for 20 texts of `check/search.json` (typical and slowest), the time for `deal`, and "0 wrong" for the examples. In a normal build the page only leads to Home, and its code is not loaded.
7. Write `.github/workflows/checks.yml` with four jobs: the website's `npm run check`; `npm run check` in `app/`; Android (`expo prebuild`, `./gradlew assembleRelease` with `EXPO_PUBLIC_TEST=1`, start in an emulator, keep the APK for the owner); iPhone (`expo prebuild`, a build for the simulator on a `macos` machine, start). For public repos these machines are free. Pin actions of others to a commit.
8. Ask the owner to install the APK on a cheap phone (`docs/OWNER.md`, section 8) and to send back the numbers of the self-check page.

**Goals on that phone** (my choice, not measured): the first screen within 2 seconds, the songs open within 5, results within 100 ms after a pause in typing. If opening takes longer, prepare the search index in advance while the app is built, and load it ready-made. The website's files stay unchanged, and the examples of `check/` prove the new way too. Do this only if the numbers demand it.

---

## 13. Tests

**Four kinds.** *J*: Jest, on any computer. *E*: emulator and simulator on GitHub's machines, with Maestro flows. *W*: the website's own checks. *H*: by hand on a real phone, with date, phone and result in `docs/NOTES.md`.

`npm run check` in the repo and in `app/` before every commit. **No automatic test calls the real Apple or another music service:** use a pretend answer, as in `e2e/fake-apple.cjs`. Never weaken a test to make something pass.

**Step 1**
1. J: all examples of `check/fold.json`, `search.json` and `next.json` give the same answers through `shared.ts`, chart songs included. `site/test/check.spec.ts` shows how.
2. J: `BUILT_IN` equals `version.json`. Name, line, contact, address and examples in the app equal those in `site/src/settings.ts`.
3. J and E: `npx expo config --type introspect --json` asks for no permission outside section 4.4. The finished APK shows the whole list (`aapt2 dump permissions`), because packages add their own. `package.json` holds only packages from a list in the test, so that nobody adds one unseen.
4. J: `assets/apple-music-badge.svg` is byte for byte the website's file. Apart from tests, only `shared.ts` and `data.ts` read files outside `app/`.
5. E: the app starts on Android and iPhone, and the self-check page says "0 wrong".
6. H: the numbers of a cheap phone.

**Step 2**

7. J: `tumhi ho`, `तुम ही हो` and `aashiqui` each show "Tum Hi Ho" among the five. `xqzt` shows the sentence of `nothingFound`. The letters `arij` show Arijit Singh among the singers.
8. J: letters typed while the songs open give results as soon as they are there.
9. J: a broken or half-written list in the cache folder is deleted, and the built-in one opens.
10. J: a new version is loaded, but used only after a restart. A 404 for a `next` file changes over at once, and the song on screen stays.
11. J: a `next` file that fails or takes longer than five seconds gives five stand-in cards without a message. Cards on screen do not change when the real list comes later.
12. J: `/?song=1073359419` opens that song, Back leads to Home. An unknown number waits three seconds at most for the chart songs, then says "We don't have this song any more."
13. J: the visit: five newest count; more than four hours and a song from Search start a new one; a song from Home continues; it survives a restart; skips of the past 30 days do not come back; cards still come after 50 times "Five more".
14. J: every card shows the text of `reasonText`, unchanged.
15. J: a title of 300 letters, one with `<b>` in it and one in Tamil letters break nothing.
16. E: in airplane mode from the very first start: search, open a song, five cards, no error text.
17. J: chart songs are found by search and open from a link. Without an answer from `/api/new`, nothing looks broken.
18. H: with TalkBack and with text at twice the size: search a song, open it, go to one of its cards.

**Step 3**

19. J: likes, playlists with their order, history, visit and settings survive a restart and a new song list whose rows are all different.
20. J: a song that is no longer in the list stays readable in the library and still opens in another app.
21. J: save, then restore on an empty app, gives the same library. Restoring twice doubles nothing. A broken, a huge and a foreign file change nothing.
22. J: a database of every released version opens in the newest one, with everything in it.
23. J: history keeps 200 songs, "Clear history" empties it, and deleting a playlist keeps its songs in other lists.

**Step 4**

24. J: Home, Search, Library, lists and player make no call to Apple and show no cover, clip or badge.
25. J: nothing plays before a tap. One clip at a time. After its end nothing starts. It stops when the page loses sight, when the panel opens and when the app leaves the screen.
26. J: wherever a cover or clip is, the badge with the right link and "provided courtesy of iTunes" are in the same card. Without a good badge link, there is neither.
27. J: no code of the app uses `downloadFirst`, `preload` or `setActiveForLockScreen` with a clip, and every cover has `cachePolicy="none"`.
28. J: many song pages quickly one after the other make at most 15 calls in 60 seconds. After an error there is none for a minute. Hidden pages ask for nothing.
29. J: clips are off if `/app.json` was never read, says no, is broken, or is older than 24 hours. Then there is no call to Apple at all.
30. W: the build writes `/app.json` from `APP_CLIPS`, and a build without clips writes `false` twice.
31. J: beside a clip, cover or badge, no other service is named. The panel covers everything. All links are right. With `ONE_TAP = false`, the panel always opens.
32. J: without an answer, or with a no, nothing is ever sent. With a yes, the body is right. Nothing is sent for the song at the top, for Home, or for cards dealt with a stand-in list. `sid` changes with a new visit.
33. H: with the real Apple, on Android and iPhone: five clips, covers, badges. The badge looks like the website's and leads to the song. Afterwards the app's folders hold no clip and no cover (`adb shell run-as` in the test build).
34. H: "Open the full song" for Spotify, YouTube Music, JioSaavn and Apple Music, with the app installed and without it.

**Step 5**

35. J: queue, shuffle, repeat, previous, "Play next" and the end of the queue, with the pretend sound.
36. J: after a restart, the last song is there, paused, at its old place.
37. J: the sleep timer works from status events alone.
38. J: a song that fails says so and offers "Try again". One that is gone is passed over.
39. J: starting a clip pauses the song, and it stays paused after the clip.
40. J: in a mixed playlist, "Play" takes only the artist songs.
41. J: without artist songs there is no player, no mini-player and no "Play" anywhere.
42. E: with a test sound, the media controls of the phone show title, play and next, and work.
43. H: two hours with the screen off; a phone call; headphones pulled out; a Bluetooth speaker; another music app in between; no notification permission given.

**Step 6**

44. J: the app drops a catalogue entry with a wrong id, a foreign address, a missing proof or an unknown language, and keeps the others.
45. W: `add` refuses without a proof, with one that has run out, and with a silent or broken file. The finished files have −14 LUFS, give or take 1, and peaks of at most −1 dB.
46. J and W: `remove` takes a song out of the catalogue and the local folder. The app drops it from lists, queue and cache folder and shows "No longer available" in playlists.
47. W: the launch check fails if git knows a file in `/permissions/` or a sound file.
48. J and W: `/api/play` counts once after 30 seconds, only after a yes. Wrong ids, large bodies and too many calls are refused as for `/api/event`. No internet address is stored. The next song is loaded ahead once, and the cache folder stays below 200 MB.

**Steps 7 and 8**

49. J: a release build has no self-check page, no plain `http`, only the permissions of section 4.4, and a higher build number than the last one.
50. H: a link shared on WhatsApp opens the song in the app, or on the website if the app is missing. `/about` and `/privacy` open in the browser. The website serves `/.well-known/assetlinks.json` and `/.well-known/apple-app-site-association`.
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

- **Real phones:** speed, sound, the badge, links into other apps, Bluetooth. Test 6 comes first, because everything rests on it.
- **Apple's view** of an app on Android that plays its clips. Their text does not name platforms. The owner asks before step 7.
- **Google's and Apple's reviewers:** they may find the app too thin without full songs. Library, offline search and our own picks are the answer to that.
- **The name in the two stores.** The owner looks for it before the first upload.
- **`expo-audio` with a list of songs over hours,** and swapping a web address for a file while the song before it plays. We only read its code. If it fails, replace it behind `Sound`.
- **R2 on Jio and Airtel:** how fast a song starts.
- **App links** on a `workers.dev` address, and if Cloudflare serves the folder `/.well-known/`.
- **Expo's build service** with files outside `app/`.
- **Words and tune of artist songs** (section 10). It decides if step 6 can happen at all, and at what price.
- **The law in general.** This is research, not legal advice.
