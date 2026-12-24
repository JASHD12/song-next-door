# The website's new parts, and what they promise each other (24 December 2026)

Read /home/user/wt/RULES.md first: it is binding here too. The common branch is `web-build`. Then read AGENTS.md, HANDOVER.md sections 2, 3, 5 and 7 (the version on `origin/claude/practical-gauss-g5jlut` describes full songs, `origin/main` the new look; both are being joined right now) and the code in site/src. The steps 12 and 13 of the owner's plan are the base; the owner has asked for everything Spotify has that our rules allow.

**What holds for every part**
- Everything about a listener stays on their own device: no account, nothing sent. The first Like, list or anything else worth keeping asks once: may we keep it on this phone? Before a yes nothing of it is stored; after a no it all works until the page is closed.
- Outside text (what is stored, a shared link, a file) is never trusted: checked, cut to length, shown as text, never as HTML.
- No cover, clip or badge of Apple's in lists of ours. While the dock is open nothing of Apple's is on the page.
- Nothing that is already on the page moves by itself. The page that the build has drawn equals the first render in the browser (test 3d): what depends on the device comes after `songs === "open"`, and below what is there.
- On a site without full songs (`FULL` off) nothing speaks of playing, YouTube or a queue, and no button for it exists.
- Works at 320 to 1440 pixels, light and dark, with keyboard and screen reader (axe finds nothing serious), every target at least 44 pixels high. Looks like the rest: painted houses, `.wall c0…c5`, `Sign`, `SongLine`; yellow only for the site's own voice. No name or look of Spotify's (no "Blend", "Wrapped", "Jam", "Daily Mix").
- The first view stays below 200 KB (tests 19, 19b).

**Files.** A file belongs to one agent. In common files (page.ts, app.tsx, address.ts, style.css, e2e/run.cjs, main.tsx) make small insertions only, at the place that `wglue` marks for you. Styles: your own block in style.css, marked with your name by `wglue`. Browser tests: your own file e2e/more/<name>.cjs, which run.cjs loads with all its helpers. Unit tests: site/test/<file>.spec.ts.

**Addresses** (address.ts, `Asked` grows by):
```ts
| { best: { language: string; decade: number } }   // /?best=hi-1990      bestList(code, decade)
| { chart: true }                                    // /?chart=india       chartList
| { my: My }                                         // /?my=songs          myPage(what)
| { shared: true }                                   // /?shared=list#…     the data stands behind the #, so it never reaches our server
export type My = "songs" | "likes" | "lately" | "numbers" | `mix-${number}` | `list-${number}`;
```

**mine.ts** (owner `wmine`): one record under one key, read and written in one place, shared by `Listening` (agreed, keep, small) and the rest:
```ts
/** A song as it was when it was kept: stays readable when it leaves our list */
export interface Saved { id: number; title: string; singer: string; /** Milliseconds */ at: number }
export interface OwnList { id: number; name: string; made: number; songs: Saved[] }
export interface Mine { agreed: number; keep: boolean; small: boolean; may: "" | "yes" | "no"; likes: Saved[]; lately: Saved[]; lists: OwnList[] }
export class Own {
  constructor(tell: () => void);
  readonly mine: Mine;
  /** The question is on screen: may we keep it? */
  readonly asks: boolean;
  answer(yes: boolean): void;
  liked(id: number): boolean;
  like(song: Saved): void; unlike(id: number): void;
  /** Newest first, 200 at most: songs whose page was opened from a tap, or that played in full */
  heard(song: Saved): void;
  make(name: string, songs?: Saved[]): number; rename(list: number, name: string): void; drop(list: number): void;
  addTo(list: number, song: Saved): void; takeOut(list: number, id: number): void; move(list: number, from: number, to: number): void;
  /** Everything as one file, for a new phone. restore only adds; null: not our file, nothing changed */
  file(): string; restore(text: string): { songs: number; lists: number } | null;
  /** "Delete everything on this device" */
  forget(): void;
}
export const saved = (song: Shown): Saved;
/** Rows of the songs that we (still) have, in order */
export const rowsOf = (lib: Library, songs: Saved[]): number[];
```
`page.own: Own | null` (null while the build draws). Several open tabs do not overwrite each other: read before every write, and follow the `storage` event.

**Views** (page.ts, `View` grows by): `{ at: "my"; what: My }` and `{ at: "shared" }`. `best` and `chart` are ordinary lists (`{ at: "list" }`). app.tsx shows:
| Component | File | Owner |
|---|---|---|
| `<YourSongs page lib own />`: overview: liked songs, lately played, own lists, mixes, numbers, copy as a file, delete everything | your-songs.tsx | `wyour` |
| `<SavedSongs page lib own what />` for `likes` and `lately` | saved-songs.tsx | `wyour` |
| `<Keep own />`: the question, a small panel | keep.tsx | `wmine` |
| `<OwnListPage page lib own id />`, `<AddToList page own song />` in the panel behind ⋯ (panel.tsx) | own-list.tsx | `wlists` |
| `<SharedList page lib own />`, `listLink(list): string`, `readLink(hash): {name, songs} \| null` | shared-list.tsx, list-link.ts | `wshare` |
| `<MixPage page lib own number />`, `mixes(lib, own.mine, day): Mix[]` | mix.tsx, mixes.ts | `wmixes` |
| `<Numbers page lib own />`, `numbers(lib, mine): …` | numbers.tsx, numbers.ts | `wnumbers` |
| `<PlayAll page rows />`: "Play all" and "Shuffle" above every list; `page.playAll(rows, shuffled)` | play-all.tsx | `wplay` |
| `<Radio page seed />`, `page.radio(seed)`: endless songs from one song, singer or film | radio.tsx, radio.ts | `wradio` |
| `<Suggestions page lib own list />` under an own list: songs that fit it, each with "Add" | suggest.tsx, suggest.ts | `wsuggest` |
| `<SleepTimer listening />` in "Up next" | sleep.tsx | `wsleep` |
| search-box.tsx: also films and singers | search-box.tsx, find-names.ts | `wsearch` |
| `useKeys(page)`, `<KeysHelp />` | keys.tsx | `wkeys` |

**Order.** `wglue` hands over, within minutes, the addresses, views, marks, test kit and a placeholder with the right name and props for each of these. Do not wait: write your logic and its unit tests first.

**Ports and test numbers** (E2E_PORT also uses the next number)
| Agent | Port | Tests |
|---|---|---|
| wglue 8810 | wmine 8820: 35 | wyour 8830: 35b | 
| wlists 8840: 36 | wshare 8850: 37 | wdecades 8860: 38 |
| wplay 8870: 39 | wmixes 8880: 40 | wradio 8890: 41 |
| wsuggest 8910: 42 | wnumbers 8920: 43 | wsleep 8930: 44 |
| wsearch 8940: 45 | wkeys 8950: 46 | wappjson 8960: 47 |

Environment for browser tests: `CHROMIUM_PATH=/opt/pw-browsers/chromium CI=1 WRANGLER_SEND_METRICS=false WRANGLER_SEND_ERROR_REPORTS=false CLOUDFLARE_CF_FETCH_ENABLED=false E2E_PORT=<yours> E2E_ONLY=<numbers> /home/user/wt/heavy node e2e/run.cjs`. Before you hand over the last time, run your own tests and 3d, 7, 18, 19, 23, 26, 28, 29.
Look at your part by eye: pictures at 360 and 1280 pixels, light and dark, read them, repair what looks unfinished.
