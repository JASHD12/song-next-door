import { readFileSync } from "node:fs";
import path from "node:path";
import type { ExpoConfig } from "expo/config";

const test = process.env["EXPO_PUBLIC_TEST"] === "1";
const player = test; // full songs by artists: only in test builds until step 6, then: = true
// Apple's clips, covers and badges: only in test builds. = true only for a version that both stores get to see with clips, after Apple's yes (part 7 of
// store/android.md and store/ios.md). The website's /app.json can only take them away from such a build, and never bring them into another one
const clips = test;

/** The website, as SITE in src/settings.ts has it. That file cannot be loaded here, because it needs a phone */
const site = (test && process.env["EXPO_PUBLIC_SITE"]) || /^export const ADDRESS = "(.*)";$/m.exec(readFileSync(path.join(__dirname, "src/settings.ts"), "utf8"))?.[1];
if (site === undefined) throw new Error("app.config.ts does not find the line ADDRESS in src/settings.ts");
/** Links to songs and shared lists on this host open the app. "" while the website has no address. The website's half is in /.well-known/: section 11 of HANDOVER-APP.md */
const host = site.startsWith("https://") ? new URL(site).hostname : "";

const config: ExpoConfig = {
  name: "Song Next Door",
  slug: "song-next-door",
  scheme: "songnextdoor",
  version: "1.0.0",
  platforms: ["android", "ios"], // no website: that one is in the folder above
  orientation: "portrait",
  userInterfaceStyle: "automatic", // light and dark. Android needs expo-system-ui for it
  icon: "./assets/icon.png",
  android: {
    package: "com.songnextdoor.app", // the owner may change it before the first upload, never after
    versionCode: 3,                  // one higher with every upload
    adaptiveIcon: { foregroundImage: "./assets/icon-front.png", monochromeImage: "./assets/icon-one-colour.png", backgroundColor: "#ffc31f" },
    blockedPermissions: ["SYSTEM_ALERT_WINDOW", "READ_EXTERNAL_STORAGE", "WRITE_EXTERNAL_STORAGE", "VIBRATE", "RECORD_AUDIO", "WAKE_LOCK"].map((name) => `android.permission.${name}`),
    // Android asks the website if it agrees (autoVerify). Only then does a link open the app without a question. Every other page stays in the browser
    // The names of these paths are in the website's address.ts, and in its file for iPhones: tools/app-files.ts
    ...(host && { intentFilters: [{ action: "VIEW", autoVerify: true, data: [{ pathPrefix: "/song/" }, { path: "/list" }, { path: "/list/" }].map((page) => ({ scheme: "https", host, ...page })), category: ["BROWSABLE", "DEFAULT"] }] }),
  },
  ios: {
    bundleIdentifier: "com.songnextdoor.app", buildNumber: "1", supportsTablet: false, config: { usesNonExemptEncryption: false },
    ...(host && { associatedDomains: [`applinks:${host}`] }), // which of its pages open the app is in the website's file
  },
  extra: { player, clips },
  plugins: [
    "expo-router", "expo-sqlite", "expo-system-ui",
    ["expo-audio", { microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: player }],
    "./plugins/no-url-cache.ts",
    // 25 is Android 7.1. Android 7.0 refuses the certificate of our site, so it would never get a list of next songs (HANDOVER-APP.md, section 15)
    ["expo-build-properties", { android: { usesCleartextTraffic: test, minSdkVersion: 25 } }],
    // The picture while the app starts: the door on the colour of the page (theme.ts), so nothing flashes when the first page stands. Without this package, phones up to Android 11 show a grid that Expo's template brings along
    ["expo-splash-screen", { image: "./assets/start-light.png", imageWidth: 288, backgroundColor: "#fbf8f3", dark: { image: "./assets/start-dark.png", backgroundColor: "#100d1f" } }],
  ],
};
export default config;
