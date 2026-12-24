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
  /** In the search box, as on the website */
  box: "Song, film or singer",
  search: "Search for a song, film or singer",
  old: "Please update the app",
  oldMore: "A newer version is in your app store.",
  /** Until the title is known */
  next: "Your next songs",
  nextAfter: (title: string) => `Next after ${title}`,
  examples: "Try one of these",
  best: (language: string) => `Best known in ${language}`,
  allOf: (language: string) => `All ${language} songs`,
  chart: "Lately on Apple's India chart",
  selfCheck: "Self-check",
} as const;

// ===== welcome: src/pages/welcome.tsx =====

export const WELCOME = {
  title: {
    languages: "Which languages do you listen to?",
    app: "Where do you listen to full songs?",
    question: "One last thing",
  },
  /** Below the title */
  more: {
    languages: "Welcome! Home starts with songs in these languages. Choose as many as you like.",
    app: "“Open the full song” will lead there. You can change it in Settings.",
    question: "",
  },
  next: "Next",
  count: (at: number, of: number) => `${at} of ${of}`,
  // For a screen reader
  step: (at: number, of: number) => `Question ${at} of ${of}`,
  before: "Back to the question before",
  skip: "Skip this question",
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
  // the page
  next: "Next songs",
  loadingNext: "Loading the next songs…",
  looking: "Looking for this song…",
  fiveMore: "Five more",
  change: "Your likes and skips change the next five.",
  none: "That is all we know after these songs. Search for another one.",
  left: "This song is no longer in our list.",
  another: "Search for another song",
  songsBy: (singer: string) => `Songs by ${singer}`,
  songsFrom: (film: string) => `Songs from ${film}`,
  songsIn: (language: string) => `${language} songs`,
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

export const PLAYER = {
  failed: "Could not play this song. Check your connection.",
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

// ===== sharing: src/share.ts, src/share-list.tsx, src/pages/shared.tsx =====

export const SHARE = {
  /** An artist song. The website has no page for it */
  by: (title: string, artists: string) => (artists ? `${title} by ${artists}` : title),
  /** What stands in the chat above the link of a list */
  message: (name: string, songs: number, address: string) => `${name}: ${WORDS.songs(songs)}\n${address}`,
  /** For the screen reader */
  says: (name: string) => `Share ${name}`,
  artists: (count: number) => (count === 1 ? "The full song by an artist is not in the link." : `The ${count} full songs by artists are not in the link.`),
  most: (count: number) => `The link takes only the first ${count} songs.`,

  // The page of a friend's list
  nameless: "A shared playlist",
  from: "A playlist that somebody shared with you",
  some: (songs: string, missing: number) => `${songs}, and ${missing} that we do not have`,
  keep: "Keep this playlist",
  kept: "This playlist is in your library now.",
  toKept: "Kept. Open my copy",
  failed: "That did not work. Perhaps the phone is full.",
  none: "None of these songs is in the app now. Start with another one.",
  broken: "This link does not work",
  askAgain: "A playlist stands in its link, and a part of this one is missing or not as it was. Ask for the whole link once more, or start with a song of your own.",
  find: "Find a song",
} as const;
