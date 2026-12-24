// Every sentence on screen, so that Hindi can be added later. One block for each part: write only into your own, and look into WORDS first.
// Short, plain English, no dashes as punctuation. A sentence with a name in it is a function: added: (name: string) => `Added to ${name}`.
// Use: import { HOME, WORDS } from "../texts.ts"; then <Body>{WORDS.loading}</Body>
// Facts, reasons and the sentence of nothingFound come from the website's words.ts, unchanged. They are not repeated here.

// ===== words that several parts use =====

export const WORDS = {
  loading: "Loading songs…",
  home: "Home",
  search: "Search",
  library: "Library",
  settings: "Settings",
  back: "Back",
  close: "Close",
  cancel: "Cancel",
  done: "Done",
  delete: "Delete",
  all: "All",
  skip: "Skip",
  skipped: "Skipped",
  like: "Like",
  liked: "Liked",
  likedSongs: "Liked songs",
  history: "History",
  playlist: "Playlist",
  addToPlaylist: "Add to playlist",
  share: "Share",
  more: "More",
  explicit: "Explicit",
  play: "Play",
  pause: "Pause",
  tryAgain: "Try again",
  openFull: "Open the full song",
  gone: "We don't have this song any more.",
  broken: "Something went wrong on this page.",
  songs: (count: number) => (count === 1 ? "1 song" : `${count.toLocaleString("en-IN")} songs`),
} as const;

// ===== home: src/pages/home.tsx =====

export const HOME = {
} as const;

// ===== welcome: src/pages/welcome.tsx =====

export const WELCOME = {
} as const;

// ===== search: src/pages/search.tsx =====

export const SEARCH = {
  box: "Search for a song, film or singer",
  hint: "Song, film or singer",
  clear: "Clear",
  /** For the screen reader */
  found: (count: number) => (count === 1 ? "1 result" : `${count} results`),
  singer: "Singer",
  composer: "Composer",
  artistSongs: "Full songs by artists",
  /** Songs of Apple's chart that came after the last letter */
  late: "More songs",
  last: "Your last finds",
  languages: "Choose a language",
} as const;

// ===== list: src/pages/list.tsx =====

export const LIST = {
  /** Until the songs are open, and for a list that we do not have */
  title: "Songs",
  count: (count: number) => (count === 1 ? "1 song" : `${count.toLocaleString("en-IN")} songs, best known first`),
  none: "We don't have songs for this.",
  search: "Search for something else",
} as const;

// ===== song: src/pages/song.tsx, src/parts/card.tsx =====

export const SONG = {
} as const;

// ===== library: src/pages/library.tsx, liked.tsx, history.tsx =====

export const LIBRARY = {
} as const;

// ===== playlist: src/pages/playlist.tsx, src/parts/add.tsx =====

export const PLAYLIST = {
} as const;

// ===== settings: src/pages/settings.tsx =====

export const SETTINGS = {
} as const;

// ===== clips: src/apple/parts.tsx, the clip button, the badge, "Open the full song", the question =====

export const CLIPS = {
} as const;

// ===== player: src/player/ =====

export const PLAYER = {
} as const;

// ===== panels: src/parts/, the menu of a song, rows and panels =====

export const PANELS = {
} as const;
