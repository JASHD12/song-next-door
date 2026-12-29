// The phone app in a browser, so that people can see it and judge it by eye before there is a phone.
// The app has no web version and gets none: react-native-web and all stand-ins go only into a copy outside the repo.
//
//   node app/tools/look/look.mjs /library "/song/1073359419>Share"      builds the app of this working copy and takes pictures of these pages: see pages.mjs
//   node app/tools/look/look.mjs all          the whole app: three sheets, and a preview that any local server can show
//   node app/tools/look/look.mjs build        only the build
//   node app/tools/look/look.mjs again /library    only the pictures, with the last build
//   node app/tools/look/look.mjs serve        the last build at http://localhost:8099, for your own browser
//
// Needs "npm ci" here and in app/, Chromium (CHROMIUM_PATH=/path/to/chromium, or npx playwright install chromium), and once the internet, for react-native-web.
// LOOK=/folder: where the copy, the previews and the pictures go. LOOK_FROM=/folder: another working copy of the repo to look at. One build at a time in one folder.
//
// What a browser lacks is played: sqlite.js (the database), files.js (files, sharing), react-native.js (Android, text size, links), frame.js (the phone's
// bars), start.js (a library with something in it, and parts that nobody has written yet), and page.js the website and Apple. Sounds, covers and the chart
// are made up. No call leaves the machine: the page's rules forbid it too.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = process.env.LOOK_FROM || path.join(here, "../../..");
const place = process.env.LOOK ?? path.join(tmpdir(), "song-look");
const app = path.join(place, "copy/app");
const preview = path.join(place, "previews", path.basename(path.resolve(repo)));
/** The website's song list. The previews read it from the repo */
const songs = path.join(repo, "site/public/data");

/** Only for the copy. The versions are those that Expo names for its web builds, or the newest */
const PACKAGES = ["react-native-web@~0.21.4", "sql.js@1", "@fontsource/roboto@5", ...["devanagari", "tamil", "telugu", "malayalam", "bengali", "kannada", "gurmukhi"].map((script) => `@fontsource/noto-sans-${script}@5`), "@fontsource/noto-naskh-arabic@5"];

/** Hard links where the machine knows them: there are 300 MB of packages */
function link(from, to) {
  mkdirSync(path.dirname(to), { recursive: true });
  try { execFileSync("cp", ["-al", from, to], { stdio: "pipe" }); } catch { rmSync(to, { recursive: true, force: true }); cpSync(from, to, { recursive: true }); }
}

/** The packages of the app, and beside them react-native-web with everything that it needs in a folder of its own, so that nothing of the app's changes */
function packages() {
  const wanted = readFileSync(path.join(repo, "app/package-lock.json"), "utf8") + PACKAGES;
  const done = path.join(place, "packages.done");
  if (existsSync(done) && readFileSync(done, "utf8") === wanted) return;
  const web = path.join(place, "packages");
  mkdirSync(web, { recursive: true });
  writeFileSync(path.join(web, "package.json"), '{"private": true}');
  execFileSync("npm", ["install", "--no-audit", "--no-fund", "--legacy-peer-deps", "--ignore-scripts", ...PACKAGES], { cwd: web, stdio: "inherit" });
  const modules = path.join(app, "node_modules");
  rmSync(modules, { recursive: true, force: true });
  link(path.join(repo, "app/node_modules"), modules);
  link(path.join(web, "node_modules/react-native-web"), path.join(modules, "react-native-web"));
  link(path.join(web, "node_modules"), path.join(modules, "react-native-web/node_modules"));
  writeFileSync(done, wanted);
}

/** The phone's own font, for Latin letters and for the scripts in the names of the languages */
const SCRIPTS = { roboto: ["latin", "latin-ext"], "noto-sans-devanagari": ["devanagari"], "noto-sans-tamil": ["tamil"], "noto-sans-telugu": ["telugu"], "noto-sans-malayalam": ["malayalam"], "noto-sans-bengali": ["bengali"], "noto-sans-kannada": ["kannada"], "noto-sans-gurmukhi": ["gurmukhi"], "noto-naskh-arabic": ["arabic"] };
const RANGES = { devanagari: "0900-097F", tamil: "0B80-0BFF", telugu: "0C00-0C7F", malayalam: "0D00-0D7F", bengali: "0980-09FF", kannada: "0C80-0CFF", gurmukhi: "0A00-0A7F", arabic: "0600-06FF", latin: "0000-00FF, U+2000-206F, U+20A0-20CF", "latin-ext": "0100-024F, U+1E00-1EFF" };

function copyApp() {
  for (const folder of ["site/src", "check", "app/src", "app/assets", "app/plugins"]) {
    rmSync(path.join(place, "copy", folder), { recursive: true, force: true });
    cpSync(path.join(repo, folder), path.join(place, "copy", folder), { recursive: true });
  }
  for (const file of ["package.json", "tsconfig.json"]) cpSync(path.join(repo, "app", file), path.join(app, file));
  cpSync(path.join(repo, "app/metro.config.js"), path.join(app, "metro.phone.js"));
  writeFileSync(path.join(app, "app.config.ts"), readFileSync(path.join(repo, "app/app.config.ts"), "utf8").replace("const config: ExpoConfig = {", '$& web: { bundler: "metro", output: "single" },'));
  writeFileSync(path.join(app, "src/selfcheck/examples.json"), "{}"); // the page is for phones. Its real examples are 2 MB
  packages();

  // The stand-ins: some take the place of a package, but only for the app's own files, others are files of the page
  cpSync(here, path.join(app, "look"), { recursive: true });
  writeFileSync(path.join(app, "metro.config.js"), `const path = require("node:path");
const config = require("./metro.phone.js");
const FILES = { "look-native": "react-native.js", "expo-sqlite": "sqlite.js", "expo-file-system": "files.js", "expo-sharing": "files.js", "expo-status-bar": "frame.js", "expo-constants": "frame.js", "../start.ts": "start.js", "expo-router/testing-library": "start.js" };
config.resolver.resolveRequest = (context, name, platform) => {
  const file = (context.originModulePath.startsWith(path.join(__dirname, "src")) && FILES[name]) || (name === "./SafeAreaProvider" && "frame.js");
  return file ? { type: "sourceFile", filePath: path.join(__dirname, "look", file) } : context.resolveRequest(context, name, platform);
};
module.exports = config;
`);
  waiting();
  // Expo's compiler leads "react-native" straight to react-native-web, and writes "web" where Platform.OS stands. Names that it does not know lead to our file
  for (const file of readdirSync(path.join(app, "src"), { recursive: true }).filter((name) => /\.tsx?$/.test(name))) {
    const code = readFileSync(path.join(app, "src", file), "utf8");
    if (code.includes('from "react-native"')) writeFileSync(path.join(app, "src", file), code.replaceAll('from "react-native"', 'from "look-native"').replace(/\bPlatform\b/g, "Phone"));
  }
  const files = path.join(app, "public/look");
  rmSync(path.join(app, "public"), { recursive: true, force: true });
  rmSync(path.join(place, "copy/site/public"), { recursive: true, force: true });
  for (const version of readdirSync(songs)) if (existsSync(path.join(songs, version, "songs.json"))) cpSync(path.join(songs, version, "songs.json"), path.join(place, "copy/site/public/data", version, "songs.json"));
  cpSync(path.join(here, "page.js"), path.join(files, "page.js"));
  const web = path.join(place, "packages/node_modules");
  for (const file of ["sql-wasm.js", "sql-wasm.wasm"]) cpSync(path.join(web, "sql.js/dist", file), path.join(files, file));
  let faces = "";
  for (const [font, scripts] of Object.entries(SCRIPTS)) for (const script of scripts) for (const weight of [400, 500, 700]) {
    const file = `${font}-${script}-${weight}-normal.woff2`;
    cpSync(path.join(web, "@fontsource", font, "files", file), path.join(files, file));
    faces += `@font-face { font-family: Roboto; font-weight: ${weight}; src: url(/look/${file}); unicode-range: U+${RANGES[script]}; }\n`;
  }
  writeFileSync(path.join(app, "public/index.html"), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- Nothing may leave the machine -->
<meta http-equiv="Content-Security-Policy" content="default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:">
<title>Song Next Door</title>
<style>
${faces}
html, body { height: 100%; margin: 0; } body { overflow: hidden; } #root { display: flex; height: 100%; }
#root, #root ~ div { font-family: Roboto, sans-serif; }
#look { position: fixed; inset: 0; z-index: 99999; pointer-events: none; font: 500 14px/28px Roboto, sans-serif; color: #14204a; } #look[data-bar=light] { color: #fff6e6; }
#look .bar { display: flex; justify-content: space-between; padding: 0 20px; } #look i { width: 20px; height: 10px; margin-top: 9px; border-radius: 3px; background: currentColor; }
#look .foot { position: absolute; bottom: 7px; left: 50%; width: 110px; height: 4px; margin-left: -55px; border-radius: 2px; background: #8a90a8; }
#look p { position: absolute; left: 12px; right: 12px; bottom: 90px; margin: 0; padding: 0 12px; border-radius: 8px; background: #000; color: #fff; overflow-wrap: anywhere; } #look p:empty { display: none; }
</style>
<script src="/look/page.js"></script>
<script src="/look/sql-wasm.js"></script>
</head>
<body><div id="root"></div></body>
</html>
`);
}

/** Parts of the app that are still placeholders, and what takes their place until they are there: the pretend parts of the tests, with the real songs */
const WAITING = {
  "songs/songs.ts": `import { builtIn } from "../data.ts"; import { openLibrary } from "../shared.ts"; import { PretendSongs } from "../test/pretend.tsx";
export class PhoneSongs extends PretendSongs { constructor() { super(null); } async open() { this.lib ??= await openLibrary(builtIn()); this.tell(); } }`,
  "visit.ts": 'import { PretendVisit } from "./test/pretend.tsx"; export class PhoneVisit extends PretendVisit { constructor({ songs, store }) { super(songs, store); } }',
  "player/player.ts": 'import { PretendPlayer } from "../test/pretend.tsx"; export class PhonePlayer extends PretendPlayer { constructor({ artists, on }) { super(artists); this.on = on; } }',
  "apple/switches.ts": 'import { PretendSwitches } from "../test/pretend.tsx"; export class PhoneSwitches extends PretendSwitches { clips = globalThis.look.clips; old = globalThis.look.old; }',
  "apple/clips.ts": 'import { PretendClips } from "../test/pretend.tsx"; export class PhoneClips extends PretendClips { constructor({ switches }) { super(switches); } }',
};
function waiting() {
  const all = Object.entries(WAITING).filter(([file]) => readFileSync(path.join(app, "src", file), "utf8").startsWith("// Placeholder"));
  for (const [file, code] of all) writeFileSync(path.join(app, "src", file), code);
  if (all.length) console.log(`Still placeholders, played by the tests' pretend parts: ${all.map(([file]) => file).join(", ")}`);
}

function build() {
  copyApp();
  const env = { ...process.env, EXPO_NO_TELEMETRY: "1", CI: "1", EXPO_PUBLIC_TEST: "1", EXPO_PUBLIC_SITE: "https://site.invalid" };
  // Not made small: that takes half of the time. What it says is only shown when it fails
  // Metro keeps the settings of the app as they were in its store, also when app.config.ts is another one now
  const [config, built] = [readFileSync(path.join(repo, "app/app.config.ts"), "utf8"), path.join(place, "built.config")];
  const clear = existsSync(built) && readFileSync(built, "utf8") === config ? [] : ["--clear"];
  try { execFileSync("npx", ["expo", "export", "--platform", "web", "--no-minify", "--output-dir", preview, ...clear], { cwd: app, env, stdio: "pipe" }); } catch (e) {
    console.error(`${e.stdout}${e.stderr}`.split("\n").filter((line) => line.trim()).slice(-30).join("\n"));
    process.exit(1);
  }
  writeFileSync(built, config);
}

const KINDS = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".wasm": "application/wasm", ".ttf": "font/ttf", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".m4a": "audio/mp4" };
/** Files, and the app's page for every address that is no file */
function serve(port) {
  const server = createServer((request, reply) => {
    const name = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    const [folder, asked] = name.startsWith("/data/") ? [songs, path.join(songs, name.slice(5))] : [preview, path.join(preview, name)];
    const file = asked.startsWith(folder) && path.extname(asked) && existsSync(asked) ? asked : path.join(preview, "index.html");
    reply.writeHead(200, { "content-type": KINDS[path.extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
    reply.end(readFileSync(file));
  });
  return new Promise((done) => server.listen(port, "127.0.0.1", () => done(server)));
}

const [what = "", ...rest] = process.argv.slice(2);
const pages = (what === "again" ? rest : [what, ...rest]).filter((page) => page.startsWith("/"));
mkdirSync(place, { recursive: true });
if (what === "serve") {
  await serve(8099);
  console.log("http://localhost:8099");
} else if (what === "all" || what === "build" || pages.length) {
  if (what !== "again") build();
  const { sheet, whole } = what === "build" ? {} : await import("./pages.mjs");
  if (pages.length) await sheet({ pages, serve, out: process.env.LOOK_OUT || path.join(place, "pictures", `${path.basename(preview)}.png`) });
  if (what === "all") {
    cpSync(songs, path.join(preview, "data"), { recursive: true });
    await whole({ serve, folder: path.join(place, "pictures") });
  }
} else {
  console.error("Name the pages, such as: node app/tools/look/look.mjs / /library. More is in the first lines of look.mjs.");
  process.exitCode = 1;
}
