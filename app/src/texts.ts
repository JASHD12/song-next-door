// Every sentence on screen, so that Hindi can be added later. One block for each part: write only into your own, and look into WORDS first.
// Short, plain English, no dashes as punctuation. A sentence with a name in it is a function: added: (name: string) => `Added to ${name}`.
// Use: import { HOME, WORDS } from "../texts.ts"; then <Body>{WORDS.loading}</Body>
// Facts, reasons and the sentence of nothingFound come from the website's words.ts, unchanged. They are not repeated here.

// ===== words that several parts use =====

export const WORDS = {
  loading: "Loading songs…",
  home: "Home",
  search: "Search",
  library: "Your songs",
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
  openFull: "Open in app",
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
  best: (language: string) => (language === "International" ? "Best known international songs" : `Best known in ${language}`),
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
    app: "“Open in app” will lead there. You can change it in Settings.",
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
  /** order: what the list says about its order, if it is another one */
  count: (count: number, order = "best known first") => (count === 1 ? "1 song" : `${count.toLocaleString("en-IN")} songs, ${order}`),
  none: "We don't have songs for this.",
  search: "Search for something else",
} as const;

// ===== finding more: src/find/. The decades, the chart, songs that fit a playlist, singers and films that belong together =====

export const FIND = {
  back: "Go back in time",
  decade: (decade: number) => `${decade}s`,
  /** The same as the title of its list */
  songsOf: (language: string, decade: number) => `${language} songs of the ${decade}s`,

  chart: "Lately on Apple's India chart",
  /** For the screen reader, in place of "All" */
  allOnChart: "All songs that were lately on Apple's India chart",
  noChart: "We have no songs from Apple's India chart right now.",
  /** While we have no newer one */
  chartOf: (day: string) => `As it was on ${day}`,

  fits: "Songs that fit this playlist",
  begin: "Songs to begin with",
  looking: "Looking for songs that fit…",
  others: "Five others",
  noMore: "That is all we know for this playlist.",
  add: "Add",
  /** For the screen reader */
  addThis: (title: string) => `Add ${title}`,
  added: (title: string) => `${title} is in the playlist now.`,
  failed: "That did not work. Perhaps the phone is full.",

  singers: "Singers next door",
  films: "Films next door",
  albums: "Films and albums next door",
} as const;

// ===== song: src/pages/song.tsx, src/parts/card.tsx =====

export const SONG = {
  // the page
  next: "Next songs",
  /** Below it, as on the website */
  tap: "Tap one to go on from there.",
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
  failed: "That did not work. Perhaps the phone is full.",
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
  toLibrary: "Go to your songs",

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

// ===== mixes: src/mixes/ =====
// The names of the mixes, and from which songs they come, are said by the website's mixes.ts

export const MIXES = {
  title: "Mixes for you",
  others: "Your other mixes",
  // On a house: what is behind its door
  from: (likes: number) => `From ${likes.toLocaleString("en-IN")} songs that you liked`,
  fresh: "Singers that you have not liked yet",

  mixing: "Mixing songs…",
  /** Below the title */
  count: (songs: number) => `${songs} ${songs === 1 ? "song" : "songs"} for today`,
  keep: "Keep as a playlist",
  kept: "Kept as a playlist",
  toKept: "Open your playlist",
  failed: "The playlist could not be kept. Your phone may be full.",
  /** The name of the playlist: "Around Arijit Singh, 24 December" */
  named: (title: string, day: string) => `${title}, ${day}`,
  tomorrow: "Tomorrow there are other songs here.",

  // An address that leads to no mix
  none: "No such mix today",
  noneMore: "A new day brings new mixes.",
  soon: (likes: number) => `They are made from songs that you like. ${likes === 1 ? "One more like" : likes < 5 ? `${likes} more likes` : "Like five songs"}, and they are here.`,
  find: "Find a song",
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
  friend: (songs: number, told: string[]) => (told.length ? `Of my ${songs.toLocaleString("en-IN")} songs, ${[told.slice(0, -1).join(", "), told.at(-1)].filter(Boolean).join(" and ")}. And yours?` : `${songs.toLocaleString("en-IN")} songs stand on my street. And on yours?`),

  /** The way to it from the Library */
  door: "The singers, films and years that you come back to",

  here: "All of this was worked out on your phone. Nothing is sent.",
} as const;

// ===== settings: src/pages/settings.tsx, about.tsx, app-privacy.tsx, licences.tsx. What the page Privacy says is in src/privacy-text.ts =====

/** "3 liked songs". one: the words for a single one */
const some = (count: number, one: string, many: string) => `${count.toLocaleString("en-IN")} ${count === 1 ? one : many}`;

export const SETTINGS = {
  languages: "Your languages",
  languagesHint: "Home shows songs in these languages. Choose as many as you like.",
  usualApp: "Where do you listen to full songs?",
  usualAppHint: "“Open in app” leads there.",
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
  nothingNew: "There is nothing new in this file.",
  // The phone could not do it. The file may be a good one, so do not blame it
  failed: "That did not work. Perhaps your phone is full, or the file is out of reach. Please try again.",
  /** While the library is not open. The reason follows, from STORE */
  notNow: { save: "Nothing was saved. The file would be empty.", restore: "Nothing was added.", clear: "Nothing was cleared." },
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
  version: (version: string, build: number) => `Version ${version}${build ? `, build ${build}` : ""}`,
  changed: (day: string) => `Last changed on ${day}`,
} as const;

export const ABOUT = {
  what: "Pick a song you love, Indian or international. The app shows five that go with it, each with its reason.",
  /** With clips switched on, and without */
  clip: "Hear a short clip, then open the full song in the music app you already use.",
  noClip: "Open the full song in the music app you already use.",
  free: "It is free, without login or adverts. Every song is a painted house, and songs from the same film have the same colour.",
  songs: "Where the songs come from",
  known: "The app knows 14,634 songs: the 12,000 Indian songs best known among the members of ListenBrainz who play a lot of them, 634 more in languages that had few, and 2,000 international songs that the same people play. Titles, films and years come from open data and from Apple. Many songs are still missing.",
  /** Only if our website has an address */
  chart: "New songs of Apple's India chart come along every day.",
  /** Only while the player is on */
  artists: "Full songs play here only if everybody who owns them has agreed in writing.",
  picks: "How we find the next one",
  learned: "We learned from 6.6 million plays of Indian songs and 15.9 million of international ones, by 2,382 members of ListenBrainz, who share their listening publicly. Two songs are close when many different people play them within five songs of each other.",
  clues: "For songs with few listeners, the same film, singers and language help.",
  visit: "The last five songs you opened or liked count, the newest most. After a skip, that singer and film come up less.",
  sides: "After an Indian song come only Indian songs. After an international song come mostly international ones.",
  chance: "One of the five is a well-known song in the same language, drawn by chance. We compare our own picks with it.",
  offline: "Without a connection, your phone finds songs by itself: from the same film, by the same singer, or popular in the same language.",
  tested: "We tested it with Indian songs, on 262 people it had never seen. In about 1 of 8 cases, the song they really played next was among our five. With five popular songs by the same singer it was 1 of 20. International songs had a test of their own: there our picks were ahead of the same artist too, but by less. This shows what people play, not if they like our picks.",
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

// ===== clips: src/apple/parts.tsx, the clip button, the badge, "Open in app", the question =====

export const CLIPS = {
  hear: "Hear a clip",
  hearOf: (title: string) => `Hear a clip of ${title}`,
  stop: "Stop",
  stopOf: (title: string) => `Stop the clip of ${title}`,
  /** Apple's own words for its badge, and the ones it wants beside every clip and cover. Do not change them */
  badge: "Listen on Apple Music",
  courtesy: "provided courtesy of iTunes",
  openFullOf: (title: string) => `Open in app: ${title}`,
  searches: "Each app opens with a search for this song.",
  remember: "Remember my choice",
  change: "You can change it in Settings.",
  askEachTime: "Ask me each time",
  // Section 7.5 of HANDOVER-APP.md, word for word. A test compares them
  question: "May the app tell us which picks you like?",
  why: "If you say yes, it sends us the song when you like or skip a pick, play its clip or open it. We learn if our picks are good. We cannot tell who you are, and we delete it after 180 days. It also asks us for new songs in the languages you chose.",
  yes: "Yes, send it",
  no: "No, keep it on my phone",
  // The phone could not write the answer down. A no counts all the same until the app is closed
  notKept: "Your phone could not keep this answer. Perhaps it is full. Please make some room and tap again.",
  noNotKept: "The app sends nothing now, but your phone could not keep this answer. Perhaps it is full. Please make some room and tap again, or the app will not know it after a restart.",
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
  kept: "This playlist is in your songs now.",
  toKept: "Kept. Open my copy",
  failed: "That did not work. Perhaps the phone is full.",
  none: "None of these songs is in the app now. Start with another one.",
  broken: "This link does not work",
  askAgain: "A playlist stands in its link, and a part of this one is missing or not as it was. Ask for the whole link once more, or start with a song of your own.",
  find: "Find a song",
} as const;
