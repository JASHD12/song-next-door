// The app's own settings. Name, line, contact, address and examples are copies from site/src/settings.ts, and a test compares them.
import Constants from "expo-constants";
import { Platform } from "react-native";

export const NAME = "Song Next Door";
export const LINE = "Pick a song you love. Get the next one.";
export const CONTACT = "https://github.com/JASHD12/song-next-door/issues";
export const ADDRESS = "https://song-next-door.song-nextdoor.workers.dev";
export const EXAMPLES = [1635014240, 1073359419, 6840976922, 1338741073, 1594544794, 1502968258];

/** A test build: it has the self-check page, and EXPO_PUBLIC_SITE may name a computer that stands in for the site */
export const TEST = process.env.EXPO_PUBLIC_TEST === "1";
/** Where the app gets its data. "" : nowhere, and the app works with what it has */
export const SITE = (TEST && process.env.EXPO_PUBLIC_SITE) || ADDRESS;
/** Full songs by artists: on in test builds from step 5 on, in every build from step 6 on. Set in app.config.ts */
export const PLAYER = Constants.expoConfig?.extra?.["player"] === true;
/** May this build show Apple's clips, covers and badges at all? If so, the website's /app.json still has to say yes. Set in app.config.ts */
export const CLIPS = Constants.expoConfig?.extra?.["clips"] === true;
/** The number of this build, one higher with every upload. Set in app.config.ts. The website's /app.json says which one is too old: section 7.4 */
export const BUILD = Number(Platform.OS === "ios" ? Constants.expoConfig?.ios?.buildNumber : Constants.expoConfig?.android?.versionCode);
/** One tap opens the usual app. false: the panel always asks. Section 7.6 */
export const ONE_TAP = true;
/** Where the artist songs are, such as https://songs.example.in. "" : there are none. Step 6 */
export const SONGS = "";
/** The project's own mailbox, for complaints. Step 6 */
export const MAIL = "";
