import type { ExpoConfig } from "expo/config";

const test = process.env["EXPO_PUBLIC_TEST"] === "1";
const player = false; // full songs by artists. Step 5: = test. Step 6: = true

const config: ExpoConfig = {
  name: "Song Next Door",
  slug: "song-next-door",
  scheme: "songnextdoor",
  version: "1.0.0",
  orientation: "portrait",
  userInterfaceStyle: "automatic", // light and dark. Android needs expo-system-ui for it
  icon: "./assets/icon.png",
  android: {
    package: "com.songnextdoor.app", // the owner may change it before the first upload, never after
    versionCode: 1,                  // one higher with every upload
    adaptiveIcon: { foregroundImage: "./assets/icon-front.png", backgroundColor: "#ffc31f" },
    blockedPermissions: ["SYSTEM_ALERT_WINDOW", "READ_EXTERNAL_STORAGE", "WRITE_EXTERNAL_STORAGE", "VIBRATE", "RECORD_AUDIO"].map((name) => `android.permission.${name}`),
  },
  ios: { bundleIdentifier: "com.songnextdoor.app", buildNumber: "1", supportsTablet: false, config: { usesNonExemptEncryption: false } },
  extra: { player },
  plugins: [
    "expo-router", "expo-sqlite", "expo-system-ui",
    ["expo-audio", { microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: player }],
    ["expo-build-properties", { android: { usesCleartextTraffic: test } }],
  ],
};
export default config;
