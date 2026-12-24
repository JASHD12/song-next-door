import type { ExpoConfig } from "expo/config";

const test = process.env["EXPO_PUBLIC_TEST"] === "1";
const player = test; // full songs by artists: only in test builds until step 6, then: = true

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
    versionCode: 1,                  // one higher with every upload
    adaptiveIcon: { foregroundImage: "./assets/icon-front.png", monochromeImage: "./assets/icon-one-colour.png", backgroundColor: "#ffc31f" },
    blockedPermissions: ["SYSTEM_ALERT_WINDOW", "READ_EXTERNAL_STORAGE", "WRITE_EXTERNAL_STORAGE", "VIBRATE", "RECORD_AUDIO"].map((name) => `android.permission.${name}`),
  },
  ios: { bundleIdentifier: "com.songnextdoor.app", buildNumber: "1", supportsTablet: false, config: { usesNonExemptEncryption: false } },
  extra: { player },
  plugins: [
    "expo-router", "expo-sqlite", "expo-system-ui",
    ["expo-audio", { microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: player }],
    ["expo-build-properties", { android: { usesCleartextTraffic: test } }],
    // The picture while the app starts: the door, until the first page stands. Without this package, phones up to Android 11 show a grid that Expo's template brings along
    ["expo-splash-screen", { image: "./assets/icon-front.png", imageWidth: 288, backgroundColor: "#ffc31f", dark: { image: "./assets/icon-front.png", backgroundColor: "#0f1836" } }],
  ],
};
export default config;
