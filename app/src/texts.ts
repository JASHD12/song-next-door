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

// ===== settings: src/pages/settings.tsx =====

export const SETTINGS = {
} as const;

// ===== clips: src/apple/parts.tsx, the clip button, the badge, "Open the full song", the question =====

export const CLIPS = {
  hear: "Hear a clip",
  hearOf: (title: string) => `Hear a clip of ${title}`,
  stop: "Stop",
  stopOf: (title: string) => `Stop the clip of ${title}`,
  /** Apple's own words for its badge, and the ones it wants beside every clip and cover. Do not change them */
  badge: "Listen on Apple Music",
  courtesy: "provided courtesy of iTunes",
  openFullOf: (title: string) => `Open the full song: ${title}`,
  searches: "Each app opens with a search for this song.",
  remember: "Remember my choice",
  change: "You can change it in Settings.",
  askEachTime: "Ask me each time",
  // Section 7.5 of HANDOVER-APP.md, word for word. A test compares them
  question: "May the app tell us which picks you like?",
  why: "If you say yes, it sends us the song when you like or skip a pick, play its clip or open it. We learn if our picks are good. We cannot tell who you are, and we delete it after 180 days.",
  yes: "Yes, send it",
  no: "No, keep it on my phone",
} as const;

// ===== player: src/player/ =====

const minutes = (count: number) => (count === 1 ? "1 minute" : `${count} minutes`);

export const PLAYER = {
  failed: "Could not play this song. Check your connection.",
  now: "Now playing",
  by: (title: string, artist: string) => (artist ? `${title} by ${artist}` : title),
  open: (song: string) => `Open the player: ${song}`,
  close: "Close the player",
  next: "Next song",
  previous: "Previous song",
  shuffle: "Shuffle",
  /** What a tap on the button does, and what the screen reader says after it */
  repeat: { none: "Repeat all songs", all: "Repeat this song", single: "Stop repeating" },
  repeats: { none: "Repeat is off", all: "All songs repeat", single: "This song repeats" },
  menu: (title: string) => `More for ${title}`,
  about: "About this song",
  aboutOf: (title: string) => `About ${title}`,
  // the bar
  place: "Place in the song",
  time: (seconds: number) => [Math.floor(seconds / 60) ? minutes(Math.floor(seconds / 60)) : "", `${Math.floor(seconds % 60)} seconds`].filter(Boolean).join(" "),
  of: (at: string, length: string) => (length ? `${at} of ${length}` : at),
  // the sleep timer
  sleep: "Sleep timer",
  sleepText: "The music stops by itself after this time.",
  minutes,
  end: "At the end of this song",
  off: "Off",
  sleepOff: "Sleep timer is off",
  left: (sleep: number | "song") => (sleep === "song" ? "Stops after this song" : `Stops in ${minutes(sleep)}`),
  leftShort: (sleep: number | "song") => (sleep === "song" ? "After this song" : `${sleep} min left`),
  // the queue
  queue: "Next in the queue",
  empty: "No song comes after this one. You can add some in the menu of a song.",
  playThis: (song: string) => `Play ${song}`,
  pauseThis: (song: string) => `Pause ${song}`,
  up: (title: string) => `Up: ${title}`,
  down: (title: string) => `Down: ${title}`,
  remove: (title: string) => `Remove ${title} from the queue`,
  moved: (title: string, place: number) => `${title} is number ${place} now`,
  removed: (title: string) => `${title} is no longer in the queue`,
  // the page of an artist song, and the row on Home
  shelf: "Full songs by artists",
  full: (length: string) => `The full song, ${length}`,
  moreBy: (artist: string) => `More by ${artist}`,
  gone: "This song is no longer available.",
  report: "Report this song",
  reportText: (title: string, artist: string, id: string) => `I want to report "${title}" by ${artist}, song ${id}. The reason: `,
  noMail: (mail: string, id: string) => `Please write to ${mail} and name the song ${id}.`,
} as const;

// ===== panels: src/parts/, the menu of a song, rows and panels =====

export const PANELS = {
  // Rows, cards and menus. A sentence with the title is for the screen reader, where the button alone does not name its song
  moreFor: (title: string) => `More for ${title}`,
  likeOf: (title: string) => `Like ${title}`,
  likedOf: (title: string) => `Liked ${title}`,
  skipOf: (title: string) => `Skip ${title}`,
  skippedOf: (title: string) => `Skipped ${title}`,
  addOf: (title: string) => `Add to playlist: ${title}`,
  shareOf: (title: string) => `Share ${title}`,
  opens: "Opens the song",
  playNext: "Play next",
  playsNext: "Plays next",
  addToQueue: "Add to queue",
  inQueue: "Added to the queue",
  // "Add to playlist"
  newPlaylist: "New playlist",
  nameOfNew: "Name of the new playlist",
  example: "Songs for the road",
  make: "Save",
  twice: "You already have a playlist with this name.",
  added: (playlist: string) => `Added to ${playlist}`,
  takenOut: (playlist: string) => `Taken out of ${playlist}`,
  failed: "That did not work. Perhaps the phone is full.",
} as const;

// ===== store: src/store/trouble.tsx, at the top of Home. Nearly nobody ever sees them =====

export const STORE = {
  broken: "Your library was damaged, so we began a new one. We kept the old file. If you have saved your library before, you can restore it in Settings.",
  newer: "A newer version of this app has changed your library. Please update the app. Until then, nothing new is kept.",
  closed: "We could not open your library. Your phone may be full. Close the app and open it again. Until then, nothing new is kept.",
} as const;
