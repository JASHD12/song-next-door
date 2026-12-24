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
} as const;

// ===== list: src/pages/list.tsx =====

export const LIST = {
} as const;

// ===== song: src/pages/song.tsx, src/parts/card.tsx =====

export const SONG = {
} as const;

// ===== library: src/pages/library.tsx, liked.tsx, history.tsx =====

export const LIBRARY = {
  /** Under "Liked songs" and "History" on the first page */
  noSongs: "No songs yet",
  opened: "The songs you opened",
  /** Beside the number of songs */
  order: "newest first",
  empty: "Nothing here yet. Tap the heart of a song and it stays here.",
  noLikes: "No liked songs yet. Tap the heart of a song and it stays here.",
  noHistory: "Nothing here yet. Every song you open will be listed here.",
  find: "Find a song",
  /** An artist song that the artist or we have taken back */
  gone: "No longer available",
  shuffle: "Shuffle",

  // Search inside a long list
  searchIn: (list: string) => `Search in ${list}`,
  hint: "Song, film or singer",
  clear: "Clear the search",
  found: (count: number, all: string) => `${count.toLocaleString("en-IN")} of ${all}`,
  notFound: "No song in this list fits.",
  everywhere: "Search all songs",

  clearHistory: "Clear history",
  clearQuestion: "Clear your history?",
  clearText: "The app forgets which songs you opened. Your liked songs and playlists stay as they are.",
} as const;

// ===== playlist: src/pages/playlist.tsx, src/parts/add.tsx =====

export const PLAYLIST = {
  all: "Playlists",
  none: "Put songs together for a journey, a wedding or a rainy day.",
  make: "New playlist",
  name: "Name",
  example: "Night drive",
  save: "Save",
  twice: "You already have a playlist with this name.",
  empty: "This playlist has no songs yet. Open the menu of a song and tap “Add to playlist”.",
  lost: "This playlist is not there any more.",
  toLibrary: "Go to your library",

  // The mode "Edit"
  edit: "Edit",
  rename: "Rename",
  delete: "Delete playlist",
  deleteQuestion: "Delete this playlist?",
  deleteText: (name: string) => `“${name}” will be gone for good. Your liked songs and other playlists stay as they are.`,
  how: "Tap an arrow to move a song. Hold it to move it all the way.",
  up: (title: string) => `Move ${title} up`,
  down: (title: string) => `Move ${title} down`,
  toTop: "Move to the top",
  toEnd: "Move to the end",
  moved: (title: string, place: number, songs: number) => `${title} is number ${place} of ${songs} now.`,
  out: (title: string) => `Take ${title} out`,
  takeOut: "Take out of this playlist",
  isOut: (title: string) => `${title} is out of this playlist.`,
  undo: "Undo",
  failed: "That did not work. Perhaps the phone is full.",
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
