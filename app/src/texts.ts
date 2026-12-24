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

// ===== settings: src/pages/settings.tsx, about.tsx, app-privacy.tsx, licences.tsx. What the page Privacy says is in src/privacy-text.ts =====

/** "3 liked songs". one: the words for a single one */
const some = (count: number, one: string, many: string) => `${count.toLocaleString("en-IN")} ${count === 1 ? one : many}`;

export const SETTINGS = {
  languages: "Your languages",
  languagesHint: "Home shows songs in these languages. Choose as many as you like.",
  usualApp: "Where do you listen to full songs?",
  usualAppHint: "“Open the full song” leads there.",
  // Under the question of section 7.5: what the app does today
  sends: "Your answer today: yes. The app sends it.",
  sendsNot: "Your answer today: no. The app sends nothing.",
  noAnswer: "You have not answered yet, so the app sends nothing.",
  data: "Mobile data",
  saveData: "Save data",
  saveDataHint: "Full songs come as smaller files.",

  library: "Your library",
  save: "Save my library",
  saveHint: "Puts your liked songs, playlists and history into one file. Keep it, or send it to a new phone.",
  restore: "Restore",
  restoreHint: "Adds what is in such a file. Nothing that you have here is deleted.",
  clear: "Clear history",
  clearHint: "Forgets the songs that you opened.",
  clearAsk: "Clear your history?",
  clearText: "The app forgets which songs you opened. Your liked songs and playlists stay.",
  clearYes: "Yes, clear it",
  clearNo: "No, keep it",
  cleared: "Your history is empty.",
  // What came of a restored file. The first sentence is the one of section 5 of HANDOVER-APP.md
  noLibrary: "This file is not a saved library.",
  unchanged: "Nothing has changed.",
  nothingNew: "Everything in this file is here already.",
  // The phone could not do it. The file may be a good one, so do not blame it
  failed: "That did not work. Perhaps your phone is full, or the file is out of reach. Please try again.",
  /** How much has come in. songs: into playlists */
  added: ({ likes, playlists, songs, history }: { likes: number; playlists: number; songs: number; history: number }): string => {
    const parts = [
      likes && some(likes, "liked song", "liked songs"), playlists && some(playlists, "playlist", "playlists"),
      songs && some(songs, "song in playlists", "songs in playlists"), history && some(history, "song in your history", "songs in your history"),
    ].filter(Boolean);
    return parts.length ? `Added ${parts.slice(0, -1).join(", ")}${parts.length > 1 ? " and " : ""}${parts.at(-1)}.` : SETTINGS.nothingNew;
  },

  app: "This app",
  about: "About",
  licences: "Licences",
  contact: "Contact",
  contactHint: "Opens a public page. Everybody can read what stands there.",
  version: (version: string, build: number) => `Version ${version}, build ${build}`,
  changed: (day: string) => `Last changed on ${day}`,
} as const;

export const ABOUT = {
  what: "Pick an Indian song you love. The app shows five that go with it, each with its reason.",
  /** With clips switched on, and without */
  clip: "Hear a short clip, then open the full song in the music app you already use.",
  noClip: "Open the full song in the music app you already use.",
  free: "It is free, without login or adverts. Every song is a painted house, and songs from the same film have the same colour.",
  songs: "Where the songs come from",
  known: "The app knows 12,000 songs, the best known among the members of ListenBrainz. Titles, films and years come from open data and from Apple. Many songs are still missing.",
  /** Only if our website has an address */
  chart: "New songs of Apple's India chart come along every day.",
  /** Only while the player is on */
  artists: "Full songs play here only if everybody who owns them has agreed in writing.",
  picks: "How we find the next one",
  learned: "We learned from 6.6 million plays by 2,382 members of ListenBrainz, who share their listening publicly. Two songs are close when many different people play them within five songs of each other.",
  clues: "For songs with few listeners, the same film, singers and language help.",
  visit: "The last five songs you opened or liked count, the newest most. After a skip, that singer and film come up less.",
  chance: "One of the five is a well-known song in the same language, drawn by chance. We compare our own picks with it.",
  offline: "Without a connection, your phone finds songs by itself: from the same film, by the same singer, or popular in the same language.",
  tested: "We tested it on 262 people it had never seen. In about 1 of 8 cases, the song they really played next was among our five. With five popular songs by the same singer it was 1 of 20. This shows what people play, not if they like our picks.",
  weaker: "Hindi, Punjabi and Tamil songs are strong. Other languages have fewer listeners, so their picks are weaker.",
  thanks: "Thanks to",
  data: "ListenBrainz and MusicBrainz by the MetaBrainz Foundation, and Wikidata, for open data",
  apple: "Apple for clips and covers, provided courtesy of iTunes",
  letters: "The Anek Project Authors for Anek Latin, the letters of our titles",
  code: "Everybody who wrote the free software in this app. Their names are under Licences",
  // Apple wants this sentence word for word, once in the app: section 9.2 of its Apple Music Identity Guidelines
  marks: "Apple and Apple Music are trademarks of Apple Inc., registered in the U.S. and other countries.",
  notConnected: "Song Next Door is not connected with Apple, YouTube, Spotify, Amazon or JioSaavn.",
  opens: "Opens the browser.",
  licences: "This app is made of the work of many people. Thank you!",
  showsLicence: "Shows the licence.",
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
