// The only place for the name, the one-line description, the switches and the owner's choices.
import { ASK, ASK_MIC } from "./ask/settings.ts";

export const NAME = "Song Next Door";
export const LINE = "Pick a song you love. Get the next one.";
/** What the site is for, below that line on the start page */
export const PITCH = "Stuck on the same playlist? We find songs that fit, tell you why, and your own music app plays them.";
/** Off: no call to Apple, no clip, no cover, no badge. The site must stay useful. Try it with VITE_CLIPS=off npm run build */
export const CLIPS = import.meta.env.VITE_CLIPS !== "off";
/**
 * Off: no full songs, nothing from YouTube. The site must stay useful. Try it with VITE_FULL=off npm run build
 * The build also switches it off when there is no fresh list of videos. VITE_FULL=on switches it on without one.
 */
export const FULL = import.meta.env.VITE_FULL !== "off";
/** Off: this copy has no server of ours, as on GitHub Pages. Then nothing is counted, and no new songs come from Apple's charts. See site/.env.pages */
export const SERVER = import.meta.env.VITE_SERVER !== "off";
/** "Ask for a song", with a language model. Off until the owner says so: ask/settings.ts. Try it with VITE_ASK=on npm run build */
export const ASK_ON = SERVER && (import.meta.env.VITE_ASK ?? ASK) === "on";
/** A wish may be spoken. Try it with VITE_ASK=on VITE_ASK_MIC=on npm run build */
export const MIC_ON = ASK_ON && (import.meta.env.VITE_ASK_MIC ?? ASK_MIC) === "on";
/** Learning from likes and skips. Off until the owner says so: learn/settings.ts. Try it with VITE_LEARN=on npm run build */
export const LEARNING = import.meta.env.VITE_LEARN === "on";
/** Where the build has put the learned version, "" if there is none */
export const LEARNED = import.meta.env.VITE_LEARNED ?? "";
/** Where visitors can write: a public web address, or a mailbox made for this. Never the owner's own mailbox. */
export const CONTACT = "https://github.com/JASHD12/song-next-door/issues";
/** The site's own address, such as https://song-next-door.example.workers.dev. Sharing pictures need it. */
export const ADDRESS = "https://listen.song-nextdoor.workers.dev";
/** Songs to start with (Apple song numbers). A number that songs.json does not have is left out. */
export const EXAMPLES = [
  1635014240, // Kesariya
  1073359419, // Tum Hi Ho
  6840976922, // Softly
  1338741073, // Lag Ja Gale Se Phir
  1594544794, // Naatu Naatu
  1502968258, // Vaathi Coming
];

// ----- The phone app. The build writes these lines into files that the app and the phones read: tools/app-files.ts. -----
// Only for tests on your own computer, a variable takes the place of a line: VITE_APP_CLIPS=android,ios npm run dev
/** Where the app may show Apple's clips and covers: "", "android", "ios" or "android,ios". It asks again every hour. A site without clips says no to both, whatever stands here. */
export const APP_CLIPS = "";
/** The oldest builds of the app that are still good, Android first, then iPhone. Whoever has an older one is asked to update. */
export const APP_OLDEST = "1,1";
/** The app's name in both stores: package and bundleIdentifier in app/app.config.ts */
export const APP_ID = "com.songnextdoor.app";
/** SHA-256 fingerprints of the keys that sign the app for Android, with commas between them. Google Play has three. With them, links to songs open the app. */
export const APP_FINGERPRINTS = "";
/** The Team ID in Apple's developer account, ten letters and digits. The same for iPhones. */
export const APP_TEAM = "";
