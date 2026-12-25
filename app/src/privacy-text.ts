// What we say about privacy in the app. src/pages/app-privacy.tsx shows it. The website shows the same words at /app-privacy, from an exact copy
// of this file. After every change, in the main folder: cp app/src/privacy-text.ts tools/app-privacy-copy.ts. A test of the website compares both.
// So this is plain data, without React and without imports.
// Every sentence must be true for the code. src/pages/app-privacy.test.tsx compares what can be compared: change both together, and the day below.

/** One heading, and under it texts and lists of points, in this order. No markup: whoever draws it treats it as text */
export interface Part { title: string; text: (string | string[])[] }

/** Google wants these two words in the title */
export const TITLE = "Privacy policy";

/** The day of the last change */
export const CHANGED = "24 December 2026";

// No name of a kind of phone: Apple refuses an app that speaks of the others
export const LEAD = [
  "This is the privacy policy of the app Song Next Door.",
  "The app has no accounts, no adverts and no tracking.",
];

export const PRIVACY: Part[] = [
  {
    title: "What stays on your phone",
    text: [
      "The app keeps your liked songs, playlists, history, skips and settings on your phone. We cannot see them. We learn about a like or a skip only if you allow it, as the next part says.",
      "What you type into the search box is not kept and not sent.",
      "If your phone makes backups, they may hold a copy of what the app keeps.",
      "“Save my library” puts your liked songs, playlists and history into a file. You alone decide where it goes.",
      "When you share something, the link itself holds what you share. It goes only where you send it.",
      "The link of a list opens in the app or in a browser. As long as the link has its normal form, the browser does not send the list to us. A few programs change links on the way. Then it can reach our website, and we do not store it.",
    ],
  },
  {
    title: "What the app sends, if you say yes",
    text: [
      "The app asks if it may tell us which picks you like. Without a yes, it does not. With a yes, it tells us when you like or skip a pick on the page of a song, play its clip or open it. We store:",
      [
        "which of these you tapped, and when",
        "the song of the page and the song on the card",
        "the card's place, why the song was there, and the version of our song list",
        "a random number, new at every start of the app and with every new visit",
      ],
      "This shows us if our picks are good. We cannot tell who you are. It lies in our own database at Cloudflare. We give it to nobody, and we delete it after 180 days.",
      "With a yes, the app also asks our website for Apple's charts of the languages that you chose. So our website hears these languages. We do not store them.",
      "You can change your answer in Settings at any time. After a no, nothing more is sent.",
    ],
  },
  {
    title: "Who sees something when the app loads",
    text: [
      "Whoever sends something to your phone sees its internet address. For this app, these are two:",
      [
        "Our own website. From there come new song lists, the next songs, new songs of Apple's charts for India, and the word if clips are switched on. Cloudflare runs it. It sees which files the app asks for, and uses your internet address to deliver them and to stop abuse. We do not store it.",
        "Apple, but only while clips are switched on and the page of a song is open. The app then asks Apple for the clips and covers of that song and of the songs on its cards, so Apple sees which songs these are. The app saves no clip and no cover on your phone.",
      ],
      "If a link names Apple's chart of a language, the app asks our website for that chart, but not for the song. This is so without a yes too, because you opened the link.",
      "Everything that the app loads or sends travels encrypted.",
      "When you open a full song in another app or on a web page, it learns which song you want. Then its own rules apply.",
    ],
  },
  {
    title: "How to delete everything",
    text: [
      [
        "Your history: with “Clear history” in Settings. Liked songs and playlists: in your library. Skips go by themselves after 30 days.",
        "Everything on your phone: remove the app. Backups of your phone, and files that you saved yourself, stay until you delete them.",
        "What was sent after a yes has no name on it, so we cannot find yours. It is deleted by itself after 180 days.",
      ],
    ],
  },
  {
    // The address of CONTACT belongs under this last part
    title: "Questions",
    text: ["Write to us on our public page. Everybody can read what stands there, so please leave out anything private. Our name stands on the app's page in the store."],
  },
];
