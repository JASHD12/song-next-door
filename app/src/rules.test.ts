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
  "expo-sqlite", "expo-status-bar", "expo-system-ui", "react", "react-dom", "react-native", "react-native-safe-area-context", "react-native-screens",
];
const PERMISSIONS = ["android.permission.INTERNET", "android.permission.MODIFY_AUDIO_SETTINGS"];

it("no package and no permission comes in unseen", () => {
  expect(Object.keys(JSON.parse(text("package.json")).dependencies).sort()).toEqual(PACKAGES);
  const env = { ...process.env, EXPO_NO_TELEMETRY: "1" };
  const config = JSON.parse(execFileSync("npx", ["expo", "config", "--type", "introspect", "--json"], { cwd: app, encoding: "utf8", env }));
  const asked = (config._internal.modResults.android.manifest.manifest["uses-permission"] as { $: Record<string, string> }[]).filter(({ $ }) => $["tools:node"] !== "remove").map(({ $ }) => $["android:name"]);
  expect(asked.sort()).toEqual(PERMISSIONS);
}, 60_000);

it("Apple's badge is unchanged, and only shared.ts, data.ts and tests read files outside app/", () => {
  expect(readFileSync(path.join(app, "assets/apple-music-badge.svg")).equals(readFileSync(path.join(app, "../site/public/apple-music-badge.svg")))).toBe(true);
  const outside = (readdirSync(path.join(app, "src"), { recursive: true }) as string[])
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
    .filter((file) => (text(`src/${file}`).match(/(?:from|require\(|import\() ?"(\.[^"]+)"/g) ?? []).some((line) => path.relative(app, path.resolve(app, "src", path.dirname(file), line.slice(line.indexOf('"') + 1, -1))).startsWith("..")));
  expect(outside.sort()).toEqual(["data.ts", "shared.ts"]);
});
