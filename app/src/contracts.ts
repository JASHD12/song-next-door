// What the parts of the app promise each other, so that they can be built side by side. Types only.
// The file named above an interface exports the real version. Pages and components get all of them from useApp() in app-context.tsx.
import type { Card, Library, Track } from "./shared.ts";

/** Names a song in everything we store. "a:1635014240" is a listed song with its Apple song number, "o:k3x9m2p7qa" an artist song with our own id. Never a row. */
export type Key = `a:${number}` | `o:${string}`;

/** A song as it was when it was stored. It stays readable when the song leaves our list. */
export interface Kept {
  key: Key;
  title: string;
  /** Main singer first. For artist songs: the artists */
  singers: string[];
  film: string;
  /** 0: unknown */
  year: number;
  /** Language code, "" for others */
  language: string;
}

/** Everything that changes tells its watchers, after the change. The answer ends it. useWatch() in app-context.tsx draws a component again. */
export interface Watched { watch(tell: () => void): () => void }

// ---------------------------------------------------------------------------------------------------------------------
// src/store/store.ts: openStore(name = "library.db", now = Date.now): Promise<Store>. Section 5 of HANDOVER-APP.md

export interface Playlist { id: number; name: string; /** Milliseconds */ made: number; /** How many songs */ count: number }

/**
 * The names in the table `settings`. "welcome": "done" after the first start. "question": the time of the last "No answer" to section 7.5.
 * "languages": codes with commas between them, the first choice first, "hi,ta". Read and write them with chosenLanguages(store) and keepLanguages(store, codes) of src/parts/languages.tsx
 * "charts": the last answers about the charts of chosen languages: see lastCharts() in src/songs/songs.ts
 * "save_data": "yes" while it is switched on in Settings, otherwise missing
 */
export type Setting = "welcome" | "languages" | "usual_app" | "visit" | "list" | "chart" | "charts" | "send" | "send_plays" | "question" | "save_data" | "player";

export interface Store extends Watched {
  /**
   * Only when the library could not be opened as it was. Home says so at its top, with <StoreTrouble /> of src/store/trouble.tsx.
   * "broken": the file was damaged. It is kept under another name, and an empty library has begun.
   * "newer": a newer version of the app wrote it. "closed": the phone did not let us open it, perhaps it is full.
   * In these two cases the file is as it was, and nothing that happens in this run is kept
   */
  readonly trouble?: "broken" | "newer" | "closed" | undefined;
  /** These two answer at once, from memory: rows and cards are drawn with them */
  isLiked(key: Key): boolean;
  setting(name: Setting): string | undefined;
  /** null deletes it. The watchers hear of every setting but "player": that one is written all the time while a song plays, and only the player reads it */
  set(name: Setting, value: string | null): Promise<void>;

  /** The stored facts of any song that is somewhere in the library. For the page of a song that has left our list */
  find(key: Key): Promise<Kept | null>;
  like(song: Kept): Promise<void>;
  unlike(key: Key): Promise<void>;
  /** Newest first */
  likes(): Promise<Kept[]>;
  skip(song: Kept): Promise<void>;
  /** Skipped in the past 30 days */
  skips(): Promise<Key[]>;
  /** The page of a listed song was opened, or an artist song began to play */
  heard(song: Kept): Promise<void>;
  /** Newest first, 200 at most */
  history(): Promise<Kept[]>;
  clearHistory(): Promise<void>;
  /** When each song was liked, and when it was last heard, in milliseconds. taste.ts needs it for "today" and "this month". Without it, no time is known */
  times?(): Promise<{ liked: ReadonlyMap<Key, number>; heard: ReadonlyMap<Key, number> }>;

  /** Newest first */
  playlists(): Promise<Playlist[]>;
  playlist(id: number): Promise<{ playlist: Playlist; songs: Kept[] } | null>;
  /** With these songs, in their order. All or nothing: half a playlist would look like a whole one */
  makePlaylist(name: string, songs?: Kept[]): Promise<number>;
  renamePlaylist(id: number, name: string): Promise<void>;
  deletePlaylist(id: number): Promise<void>;
  /** At the end. Nothing happens if the song is already in it */
  addTo(id: number, song: Kept): Promise<void>;
  takeOut(id: number, key: Key): Promise<void>;
  /** To this place in the playlist, 0 for the first */
  move(id: number, key: Key, place: number): Promise<void>;

  /** The text of the file of "Save my library" */
  save(): Promise<string>;
  /** Only adds. false: this is not a saved library, and nothing has changed */
  restore(text: string): Promise<boolean>;
  /** Songs that had a wrong number: old number -> number now. What is kept under an old one goes to the new one, now and after every restore */
  renumber(moved: ReadonlyMap<number, number>): Promise<void>;
}

// ---------------------------------------------------------------------------------------------------------------------
// src/songs/songs.ts: new PhoneSongs({ store, disk, site, fetch, now, rest }). Section 6 of HANDOVER-APP.md

/** The cache folder. The real one is src/songs/disk.ts, the pretend one src/test/disk.ts. Paths look like "next/<version>/12.json" */
export interface Disk {
  /** null: there is no such file */
  read(path: string): Promise<string | null>;
  /** Makes the folders on the way */
  write(path: string, text: string): Promise<void>;
  /** Only files. What was at the new place is gone */
  move(from: string, to: string): Promise<void>;
  /** A file, or a folder with everything in it. Nothing happens if there is none */
  remove(path: string): Promise<void>;
  /** The names of the files and folders right in this folder, without the way to them. None if there is no such folder */
  list(folder: string): Promise<string[]>;
}

export interface Found { /** Rows, five at most */ songs: number[]; /** of: Apple number of one song of the film */ films: { name: string; of: number }[]; singers: string[] }

export interface Songs extends Watched {
  /** null until the songs are open. Rows stay the same while the app runs, except in the change-over of section 6.2, which tells the watchers */
  readonly lib: Library | null;
  readonly version: string;
  /** Opens the newest complete list on the phone. Then, in the background, looks for a newer one and for chart songs */
  open(): Promise<void>;
  /** Sees to it that these rows have their next songs: the real list, or after five seconds a stand-in. Never fails */
  next(rows: number[]): Promise<void>;
  /** Were the next songs of this row worked out on the phone, because the list did not come? Votes on such cards are never sent */
  standIn(row: number): boolean;
  /** For the search page. Empty while lib is null */
  find(text: string): Found;
  /** undefined: not in our list, or not any more */
  rowOf(key: Key): number | undefined;
  keyOf(row: number): Key;
  kept(row: number): Kept;
  /**
   * The row of the song with this Apple number. Chart songs come late, so it waits for them, three seconds at most. undefined: we do not have it.
   * charts: the languages whose chart may have it, if a link names some. Those are loaded too
   */
  wait(id: number, charts?: string[]): Promise<number | undefined>;
}

// ---------------------------------------------------------------------------------------------------------------------
// src/visit.ts: new PhoneVisit({ songs, store, now, random, uuid }). Section 6.6 of HANDOVER-APP.md

/** Where a song was opened from. After four hours without a tap all of them start a new visit, except "card" and "home" */
export type From = "search" | "list" | "playlist" | "link" | "card" | "home";

export interface Dealt { cards: Card[]; /** false: a list behind them was a stand-in, so votes on them are not sent */ real: boolean }

export interface Visit extends Watched {
  /** Rows, newest last */
  readonly rows: number[];
  /** New at every start of the app and with every new visit. Never stored */
  readonly sid: string;
  /** The page of this song opens. It becomes the newest of the visit */
  opened(row: number, from: From): void;
  /** Like and Skip on a card. The store is told by the visit, not by the page */
  liked(row: number): void;
  skipped(row: number): void;
  /** Five cards after the newest song of the visit. An earlier page calls opened(row, "card") before its "Five more" */
  deal(): Promise<Dealt>;
  /** Home's five songs. They do not count as shown, and stay the same until the newest song of the visit changes */
  home(): Promise<Card[]>;
  /** Any tap in the app keeps the visit alive */
  tap(): void;
  /** For "Clear history": the visit ends, and its songs are forgotten, also the stored ones. Home has no "Next after …" until the next song */
  forget(): void;
}

// ---------------------------------------------------------------------------------------------------------------------
// src/apple/switches.ts, src/apple/clips.ts, src/apple/votes.ts. Sections 7.3 to 7.6 of HANDOVER-APP.md

export interface Switches extends Watched {
  /** This build was made with clips (CLIPS in settings.ts), and a yes from /app.json is less than an hour old. Built in: false */
  readonly clips: boolean;
  /** This build is older than `oldest`: Home says "Please update the app" */
  readonly old: boolean;
  /** At every start, when a song page opens or the app comes back to it, and when the hour ends on an open one. Asks only if the last answer is more than an hour old */
  ask(): Promise<void>;
}

export interface Clips extends Watched {
  /** Apple's link, cover and clip of the song with this Apple number. Nothing while clips are switched off */
  track(id: number): Track | undefined;
  /** Apple has answered about this song, or could not be reached. Without a track then, nothing will come, and its room on the page goes. false: the room is kept free */
  answered(id: number): boolean;
  /**
   * The page in sight wants these: its song and its cards, six at most. It says so again when they change. The answer ends it, when the page loses sight:
   * useFocusEffect(useCallback(() => clips.want(ids), [clips, ids])). By then the next page has often asked already, and its songs stay wanted.
   * A clip whose song is not wanted any more stops
   */
  want(ids: number[]): () => void;
  /** Apple number of the song whose clip was started, or 0 */
  readonly playing: number;
  /** Started, but no sound yet */
  readonly waiting: boolean;
  start(id: number): void;
  /** Its page lost sight, a panel opened, the app left the screen */
  stop(): void;
}

export interface Vote { kind: "like" | "skip" | "clip" | "open"; /** Rows: the song on the page, and the card's song */ from: number; to: number; /** Place of the card, 1 to 5 */ card: number; src: Card["src"]; /** Dealt.real */ real: boolean }
export interface Votes {
  /** Sends nothing without a yes to the question of section 7.5, nor for cards dealt with a stand-in list */
  send(vote: Vote): void;
}

// src/apple/apps.ts, section 7.6 of HANDOVER-APP.md. The names are also what the setting `usual_app` holds. "" there: "Ask me each time"
//   APPS: readonly string[]                                              the six names of Welcome, in its order
//   appLinks(song: Kept, clips: boolean): [name: string, address: string][]    for the panel. While clips are on, without Apple Music
//   usualLink(app: string, song: Kept, badge?: string): string           where one tap leads. Apple Music: the badge's link, without one its search. "": there is no such app

// Components of src/apple/parts.tsx. Without a good badge link, or with clips off, Cover and Listen draw nothing at all:
//   <Cover id={number} title={string} size={number} />
//   <Listen id={number} title={string} wall={number} onClip={() => void} onBadge={() => void} />      clip button, badge, "provided courtesy of iTunes"
//   <OpenFull song={Kept} wall={number} onOpen={() => void} />                                         "Open in app", with its panel
//   <Question onAnswer={() => void} />                                                                  the text and the two buttons of section 7.5
//   <UsualApp value={string | undefined} onChange={(name) => void} />                                   the choice of Welcome and Settings

// ---------------------------------------------------------------------------------------------------------------------
// src/player/artists.ts, src/player/player.ts. Sections 8 and 9.1 of HANDOVER-APP.md

export interface ArtistSong {
  /** Ten characters, a to z and 0 to 9 */
  id: string;
  title: string;
  artists: string[];
  language: string;
  year: number;
  seconds: number;
  explicit: boolean;
  /** File names. cover "": there is none */
  high: string;
  low: string;
  cover: string;
  /** Number in the register of permissions */
  proof: string;
}

/** All artist songs. Empty while the player is switched off (`extra.player` in app.config.ts) or there is no catalogue */
export interface Artists extends Watched {
  readonly songs: ArtistSong[];
  /** A catalogue was read, perhaps one without songs. Before that, nobody knows if a song was taken back */
  readonly read: boolean;
  open(): Promise<void>;
  find(text: string): ArtistSong[];
  of(key: Key): ArtistSong | undefined;
  kept(song: ArtistSong): Kept;
  /** Full address of its cover, "" for none */
  cover(song: ArtistSong): string;
  /** Full address of its sound file, for Playable.address. small: the file of "Save data". In a test build it may be a file inside the app, without "https" */
  sound(song: ArtistSong, small: boolean): string;
}

export interface Playing { key: Key; title: string; artist: string; cover: string; playing: boolean; waiting: boolean; /** Seconds */ at: number; length: number; /** "" or what to say */ error: string }

export interface Player extends Watched {
  /** false: no "Play", no mini-player, no artist song anywhere */
  readonly on: boolean;
  /** null: nothing was started yet, on this phone */
  readonly now: Playing | null;
  /** What comes after it, in order */
  readonly queue: ArtistSong[];
  readonly shuffled: boolean;
  readonly repeat: "none" | "all" | "single";
  /** Minutes that are left, "song" for the end of the song, null for off */
  readonly sleep: number | "song" | null;
  /** Takes only the artist songs out of `list`, and begins with `first` */
  play(list: Key[], first?: Key): void;
  toggle(): void;
  pause(): void;
  next(): void;
  previous(): void;
  /** Goes on with this song of `queue`. Places as in takeOut and move: 0 is the song that comes next */
  jump(place: number): void;
  seek(seconds: number): void;
  retry(): void;
  playNext(key: Key): void;
  addToQueue(key: Key): void;
  takeOut(place: number): void;
  move(from: number, to: number): void;
  shuffle(on: boolean): void;
  setRepeat(mode: "none" | "all" | "single"): void;
  setSleep(after: number | "song" | null): void;
}

// Components: <MiniPlayer /> in src/player/mini.tsx, <PlayerPage /> in src/player/page.tsx, <ArtistSongPage id={string} /> in src/player/song-page.tsx,
//   <ArtistShelf /> in src/player/shelf.tsx: "Full songs by artists" on Home

// ---------------------------------------------------------------------------------------------------------------------
// Components of src/parts/. Section 7.7 of HANDOVER-APP.md. All sizes in dp, everything that can be tapped at least 48 by 48.
//   theme.ts       useTheme(): Theme. GAP 8: between two things that belong together. PAD 16: from the edge of the screen or of a wall. TARGET 48. ROUND 8 and BIG 16: corners. PRESSED: how strong something is under a finger. wallOf, headOf, skyOf: grounds that fade. GROW 2: maxFontSizeMultiplier of every other Text. useGrow(): how much larger text is now, 1 to 2, for what stands beside it. mix(a, b, part): a colour between two
//   paint.ts       wallsOf(songs: (number | Key | Kept)[], lib: Library | null): number[]   one Paint for the whole run of the app. Artist songs: the sum of the letters of their id, modulo 6
//   words.tsx      <Heading level={1 | 2 | 3}>, <Body>, <Quiet>                             props of Text
//   button.tsx     <Button label={string} onPress kind="yellow" | "big" | "plain" | "wall" | "quiet" | "clip" wall={number} disabled selected busy hint={string} says={string} icon={IconName} />
//                  "big": the yellow one in large letters, for "Five more". "clip": "Hear a clip" on a card, text in the wall's colour on onWall. busy: a ring in place of the icon, and the screen reader hears it
//                  says: what a screen reader reads in place of the label, where the label alone does not name the song: "Like Tum Hi Ho"
//                  style: only its place, such as margins. In a row: flexWrap, and flexGrow and flexBasis for each button, never flex: 1, which breaks words when the letters are large. icon={null}: no tick when chosen. "plain" and "quiet" on a wall take wall={number} too
//                  <IconButton icon={IconName} label={string} onPress colour size={number} disabled selected hint says style />     an icon alone, 48 by 48. The label is for the screen reader
//   icon.tsx       <Icon name={IconName} size colour />                                     drawn by us with views. All names are in icon.tsx: tell its owner if one is missing
//   sign.tsx       <Sign title={string} room={number} colour width={number} />              a painted title. width: only if you know its room, it measures that by itself. ROOM.song, .next and .small: the rooms of the website. about={number}: what it begins with until it has measured
//   tile.tsx       <Tile title={string} wall={number} size={number} year={number} id={number} form="round" | "arch" />    our own artwork: a letter and the pattern of the decade, or a door without a year. artOf(song) gives title, year and id. size: 48 if there is none. A screen reader passes over it. <MarkTile icon wall size>: a sign in place of the letter. <Doorway />: five doors over an empty page
//   board.tsx      <Board title={string} wall={number} picture={(size) => node} foot={node}>    the head of a list, below <Screen title="" head="wall">. Its children are the facts, foot is the buttons
//   pill.tsx       the sign with the reason on a card, and the line that joins two cards
//   screen.tsx     <Screen title={string} back={boolean} head="plain" | "wall" wall={number} scroll={boolean} right={node} under={node}>    the frame of a page, with the safe areas of the phone
//                  It has no edges of its own: rows and walls reach the sides, words take PAD. right: a button at the end of the head. under: in the head, below the title, such as a search box or "24 songs"
//                  title "" without back and right: the head has only what is `under`, such as the box of Search
//                  title "" with head="wall": a page whose title is painted on a wall that goes on below the head. scroll={false}: the page brings its own list
//   panel.tsx      <Panel title={string} onClose={() => void} wall={number}>                covers the whole screen, has a button "Close", and Android's Back closes it. wall: that of the song it is about
//   row.tsx        <SongRow song={Kept} facts={string[]} why={string} wall={number} onPress={() => void} extra={{ label, onPress }[]} right={node} />         tile, title, facts, "Explicit", heart when liked, and its menu with the lines of extra
//                  right: a button of its own in place of the one for the menu, such as "Add" for a song that would fit a playlist. A screen reader finds it beside the row, not in it
//                  why: why it stands in this list, on a line of its own, such as "Often played with Tum Hi Ho"
//   menu.tsx       <SongMenu song={Kept} onClose={() => void} extra={{ label, onPress, icon }[]} wall={number} />   Like, "Add to playlist", Share, and for artist songs "Play next" and "Add to queue". A tap on a line of extra closes the menu first
//   card.tsx       <SongCard row={number} from={number} card={Card} place={number} wall={number} real={boolean} />      a whole card of the song page, votes included
//   add.tsx        <AddToPlaylist song={Kept} onClose={() => void} />                       the panel with the playlists and "New playlist"
//   languages.tsx  <Languages value={string[]} onChange={(codes) => void} />                the choice of Welcome and Settings, several at once. OWN_NAMES[code]: "हिन्दी"

export interface Theme {
  dark: boolean;
  /** Three grounds, one on top of the other: page, card, soft. line: between them. edge: around fields and what can be tapped */
  page: string; text: string; quiet: string;
  line: string; card: string; soft: string; edge: string;
  /** The app's own voice: main buttons and where the listener is. lamp: words and signs in it on a page, which by day are dark */
  yellow: string; onYellow: string; lamp: string;
  /** Text on a wall */
  onWall: string;
  /** Colours of wall 0 to 5, and of its foot for the buttons */
  wall(n: number): string;
  foot(n: number): string;
  /** Into which the wall fades */
  deep(n: number): string;
  /** Its light, for patterns, lines and marks, never for words */
  glow(n: number): string;
  /** A line around something in this colour */
  rim(n: number): string;
  /** Words in this colour on page, card and soft */
  tint(n: number): string;
}

// ---------------------------------------------------------------------------------------------------------------------
// src/app-context.tsx: <AppProvider app={App}>, useApp(): App, useWatch(...things: Watched[]): void
// src/start.ts: makeApp(): Promise<App>, the real one. src/test/pretend.tsx: pretendApp(changes?: Partial<App>): Promise<App>, for tests of pages,
//   with the nine made-up songs of site/test/small.ts, everything in memory, no network, no sound.

// src/go.ts: openSong(key: Key, from: From) and openList(asked) lead to the pages of section 4.5, in the tab that is open.
//   The song page gets `from` as a parameter and calls visit.opened(row, from) once. Listed songs: /song/[id], artist songs: /artist-song/[id].
//   openSearch() is for the search box of Home: it leads to the tab Search, with an empty box and the keyboard open.
// src/share-list.tsx: <ShareList name={string} songs={Kept[] | undefined} wall={number} style />: "Share" for the foot of the wall of a playlist. Nothing without an address of the website.
//   The friend sees SharedPage (pages/shared.tsx) at /shared?list=…, the letters behind the # of the website's link.
// src/texts.ts: every sentence on screen, in one block for each part.
// src/pages/: HomePage (home.tsx), WelcomePage (welcome.tsx), SearchPage (search.tsx), ListPage (list.tsx), SongPage (song.tsx), LibraryPage (library.tsx),
//   LikedPage (liked.tsx), HistoryPage (history.tsx), PlaylistPage (playlist.tsx), SettingsPage (settings.tsx). They take no props and read their
//   parameters themselves with useLocalSearchParams. The files in src/app/ only show them.

export interface App {
  store: Store;
  songs: Songs;
  visit: Visit;
  switches: Switches;
  clips: Clips;
  votes: Votes;
  artists: Artists;
  player: Player;
  /** "" while the website has no address: then there is no Share button */
  site: string;
  /** Opens the phone's share window with the website's address of the song. src/share.ts */
  share(song: Kept): void;
}
