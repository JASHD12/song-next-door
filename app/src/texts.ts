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
} as const;

// ===== playlist: src/pages/playlist.tsx, src/parts/add.tsx =====

export const PLAYLIST = {
} as const;

// ===== numbers: src/pages/numbers.tsx =====
// What stands on the houses comes from the website's numbers.ts. Here is only what the app says in another way: it has playlists and a history

export const NUMBERS = {
  title: "Your songs in numbers",
  /** Below the number of all songs */
  all: "liked, opened or put in a playlist",
  inPlaylists: (playlists: number, songs: number) => `In ${playlists} of your playlists ${songs === 1 ? "stands" : "stand"}`,

  // Where a tap leads, for the screen reader
  opensList: "Opens the list",
  opensSong: "Opens the song",
  opensDecade: (language: string, decade: string) => `Opens the best known ${language} songs of the ${decade}`,

  // Fewer than ten songs
  soon: "Your street is still being built",
  toGo: (songs: number) => `${songs} ${songs === 1 ? "song" : "songs"} to go`,
  why: "With ten songs, this page shows which singers, films and years you come back to.",
  have: (songs: number) => (songs ? `You have ${songs} so far.` : "You have none so far."),
  how: "Like a song, open it or put it in a playlist. Each one counts once.",
  find: "Find a song",

  // What a friend reads: "Of my 248 songs, 38 are by Arijit Singh, 7 are from Aashiqui 2 and 120 are from the 2010s. And yours?"
  share: "Share your numbers",
  by: (songs: number, singer: string) => `${songs.toLocaleString("en-IN")} ${songs === 1 ? "is" : "are"} by ${singer}`,
  from: (songs: number, film: string) => `${songs.toLocaleString("en-IN")} ${songs === 1 ? "is" : "are"} from ${film}`,
  in: (songs: number, language: string) => `${songs.toLocaleString("en-IN")} ${songs === 1 ? "is" : "are"} in ${language}`,
  oldest: (year: number) => `the oldest is from ${year}`,
  friend: (songs: number, told: string[]) => `Of my ${songs.toLocaleString("en-IN")} songs, ${[told.slice(0, -1).join(", "), told.at(-1)].filter(Boolean).join(" and ")}. And yours?`,

  here: "All of this was worked out on your phone. Nothing is sent.",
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
