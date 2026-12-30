// Tests 2, 3 and 4: the app agrees with the website, asks for no more than it needs, and reads only what it may.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "@jest/globals";
import version from "../../site/public/data/version.json";
import { BUILT_IN, builtIn, LANGUAGES, MADE } from "./data.ts";
import * as settings from "./settings.ts";
import { buttonLanguages, openLibrary } from "./shared.ts";

const app = path.join(__dirname, "..");
const text = (name: string) => readFileSync(path.join(app, name), "utf8");

it("the built-in songs are the website's newest, with the right languages", async () => {
  expect([BUILT_IN, builtIn().version, builtIn().made]).toEqual([version.version, version.version, MADE]);
  expect(LANGUAGES).toEqual(buttonLanguages(await openLibrary(builtIn())));
}, 60_000);

it("name, line, contact, address and examples are the website's", () => {
  const site = text("../site/src/settings.ts");
  for (const name of ["NAME", "LINE", "CONTACT", "ADDRESS"] as const) expect(site).toContain(`export const ${name} = ${JSON.stringify(settings[name])};`);
  const examples = /EXAMPLES = \[(.*?)\];/s.exec(site)?.[1] ?? "";
  expect(examples.match(/^\s*\d+/gm)?.map(Number)).toEqual(settings.EXAMPLES);
});

/** Whoever adds a package or a permission also has to add it here, and to say why in the commit */
const PACKAGES = [
  "expo", "expo-audio", "expo-build-properties", "expo-constants", "expo-crypto", "expo-file-system", "expo-font", "expo-image", "expo-linking", "expo-router", "expo-sharing",
  "expo-splash-screen", "expo-sqlite", "expo-status-bar", "expo-system-ui", "react", "react-dom", "react-native", "react-native-safe-area-context", "react-native-screens",
];
/** Only for tests and types. Nothing of them gets into the app */
const TOOLS = ["@jest/globals", "@testing-library/react-native", "@types/jest", "@types/node", "@types/react", "jest", "jest-expo", "typescript"];
const PERMISSIONS = ["android.permission.INTERNET", "android.permission.MODIFY_AUDIO_SETTINGS"];
/** For full songs with the screen off. Until step 6 only test builds have them */
const PLAYER = ["android.permission.FOREGROUND_SERVICE", "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK"];

/** The native projects as "expo prebuild" would make them, for a normal build or a test build */
function made(test: boolean) {
  const env = { ...process.env, EXPO_NO_TELEMETRY: "1", EXPO_PUBLIC_TEST: test ? "1" : "" };
  const out = execFileSync(process.execPath, ["node_modules/expo/bin/cli", "config", "--type", "introspect", "--json"], { cwd: app, encoding: "utf8", env });
  const { android, ios } = JSON.parse(out)._internal.modResults;
  const { manifest } = android.manifest;
  type Item = { $: Record<string, string> };
  return {
    permissions: (manifest["uses-permission"] as Item[]).filter(({ $ }) => $["tools:node"] !== "remove").map(({ $ }) => $["android:name"]).sort(),
    http: (manifest.application as Item[])[0]?.$["android:usesCleartextTraffic"],
    lowest: (android.gradleProperties as { key?: string; value?: string }[]).find(({ key }) => key === "android.minSdkVersion")?.value,
    // What an iPhone asks the listener for has to be explained in a text of its own: camera, microphone, photos, following people for adverts
    asks: Object.keys(ios.infoPlist).filter((name) => name.endsWith("UsageDescription")),
    background: ios.infoPlist.UIBackgroundModes ?? [],
  };
}

it("no package and no permission comes in unseen", () => {
  const { dependencies, devDependencies } = JSON.parse(text("package.json"));
  expect(Object.keys(dependencies).sort()).toEqual(PACKAGES);
  expect(Object.keys(devDependencies).sort()).toEqual(TOOLS);
  expect(made(false)).toEqual({ permissions: PERMISSIONS, http: "false", lowest: "25", asks: [], background: [] });
  expect(made(true)).toEqual({ permissions: [...PERMISSIONS, ...PLAYER].sort(), http: "true", lowest: "25", asks: [], background: ["audio"] });
}, 60_000);

it("Apple's badge is unchanged, and only shared.ts, data.ts and tests read files outside app/", () => {
  expect(readFileSync(path.join(app, "assets/apple-music-badge.svg")).equals(readFileSync(path.join(app, "../site/public/apple-music-badge.svg")))).toBe(true);
  const outside = (readdirSync(path.join(app, "src"), { recursive: true }) as string[])
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
    .filter((file) => (text(`src/${file}`).match(/(?:from|require\(|import\() ?"(\.[^"]+)"/g) ?? []).some((line) => path.relative(app, path.resolve(app, "src", path.dirname(file), line.slice(line.indexOf('"') + 1, -1))).startsWith("..")));
  expect(outside.sort()).toEqual(["data.ts", "shared.ts"]);
});
