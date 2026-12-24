// Writes src/licences.ts: everything the app is made of, with its licence. Run it after every change of packages: node tools/licences.mjs
//   --check           writes nothing, and fails if the file is not the newest. src/licences.test.ts does that
//   --bundle <folder> also looks into the finished code (npx expo export --source-maps --output-dir <folder>) for packages that the list lacks
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const app = path.join(import.meta.dirname, "..");
const read = (name) => readFileSync(path.join(app, name), "utf8");
const stop = (why) => { console.error(why); process.exit(1); };
const { packages } = JSON.parse(read("package-lock.json"));

// These only work on a computer: they build the app, test it, or belong to websites and servers. What they need themselves is left out with them.
// --bundle finds out if one of them is in the app all the same.
const OUTSIDE = new RegExp(`^(${[
  "@babel/(?!runtime$).*", "@expo/(cli|config|config-plugins|config-types|devtools|env|fingerprint|image-utils|local-build-cache-provider|metro|metro-config|plist|require-utils|schema-utils)",
  "@jridgewell/.*", "@react-native/(codegen|community-cli-plugin|gradle-plugin|metro-config)", "@types/.*", "babel-preset-expo", "client-only", "convert-source-map", "debug",
  "expo-build-properties", "expo-modules-(autolinking|cli|macros)", "expo-server", "flow-parser", "hermes-compiler", "loose-envify", "metro(-.*)?", "pretty-format", "react-devtools-core",
  "react-dom", "react-refresh", "semver", "server-only", "sf-symbols-typescript", "tinyglobby", "type-fest", "ws", "xml2js", "yargs",
].join("|")})$`);
// Two of these packages leave a little code in the app that no other one asks for
const INSIDE = ["node_modules/@react-native/js-polyfills", "node_modules/expo/node_modules/@expo/cli"];

/** Where a package finds another one, the way Node looks for it */
function placeOf(name, from) {
  for (let at = from; ; at = at.slice(0, Math.max(0, at.lastIndexOf("node_modules/") - 1))) {
    const place = `${at}${at && "/"}node_modules/${name}`;
    if (packages[place]) return place;
    if (!at) return undefined;
  }
}

/** All packages that end up in the app: those of package.json, and what they need. Also a few that the app could use and does not */
function inside() {
  const found = new Set(INSIDE);
  const add = (from) => {
    const { dependencies, optionalDependencies, peerDependencies } = packages[from];
    for (const name of Object.keys({ ...dependencies, ...optionalDependencies, ...peerDependencies })) {
      const place = placeOf(name, from);
      if (!place || found.has(place) || OUTSIDE.test(name) || packages[place].dev || packages[place].devOptional) continue;
      found.add(place);
      add(place);
    }
  };
  add("");
  return [...found];
}

const nameOf = (place) => place.slice(place.lastIndexOf("node_modules/") + "node_modules/".length);
const MIT = read("../LICENSE").slice(read("../LICENSE").indexOf("Permission is hereby granted")); // the usual words, without our name
const mit = (...copyright) => `MIT License\n\n${copyright.join("\n")}\n\n${MIT}`;

// Packages that come without the text of their licence
const MISSING = {
  "expo-router": "expo",
  "@react-native/asset-utils": "react-native",
  "@react-native/js-polyfills": "react-native",
  "@react-native/normalize-colors": "react-native",
  "@react-native/virtualized-lists": "react-native",
  "standard-navigation": mit("Copyright (c) 2026 React Navigation Contributors"), // from github.com/react-navigation/standard-navigation
};

function textOf(place) {
  const folder = path.join(app, place);
  if (!existsSync(folder) || JSON.parse(readFileSync(path.join(folder, "package.json"), "utf8")).version !== packages[place].version) stop(`${place} is not the one of package-lock.json. Run "npm ci" in app/ first.`);
  const file = readdirSync(folder).find((name) => /^(licen[cs]e|copying)(\.(md|txt))?$/i.test(name));
  if (file) return readFileSync(path.join(folder, file), "utf8");
  const instead = MISSING[nameOf(place)] ?? stop(`${place} has no text of its licence. Look for it at its source, and add it to MISSING in tools/licences.mjs.`);
  return packages[`node_modules/${instead}`] ? textOf(`node_modules/${instead}`) : instead;
}

const DATA = `Thanks to ListenBrainz and MusicBrainz by the MetaBrainz Foundation, and to Wikidata, for open data. Everyone may use it, without conditions (CC0 1.0).

https://listenbrainz.org
https://musicbrainz.org
https://www.wikidata.org
https://creativecommons.org/publicdomain/zero/1.0/`;

const list = [
  { name: "Song Next Door", version: "", licence: "MIT", text: read("../LICENSE") },
  { name: "Anek Latin, the typeface of the titles", version: "", licence: "OFL-1.1", text: read("assets/fonts/OFL.txt") },
  ...["ListenBrainz", "MusicBrainz", "Wikidata"].map((name) => ({ name: `${name}, open data`, version: "", licence: "CC0-1.0", text: DATA })),
  ...inside().map((place) => ({ name: nameOf(place), version: packages[place].version, licence: packages[place].license, text: textOf(place) }))
    .sort((a, b) => (`${a.name} ${a.version}` < `${b.name} ${b.version}` ? -1 : 1)),
].filter((one, i, all) => i === 0 || one.name !== all[i - 1].name || one.version !== all[i - 1].version);

/** Lines as long as the screen: only empty lines, short ones and lists keep their place. No word changes */
const flowing = (text) => text.replace(/^\uFEFF/, "").replace(/\r/g, "").trim().replace(/[ \t]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/([^\n]{49,}[^\n-])\n(?=[^\n])(?!Copyright (?:\(c\)|©|\d)|[-*•]|\(?\w{1,2}[.)] )/g, "$1 ").replace(/\n{3,}/g, "\n\n");
const words = (text) => text.replace(/\s+/g, " ").trim();
// Every text stands in the file once, and so do the words of the MIT licence, which most of them end with
const texts = new Map();
for (const { text } of list) if (!texts.has(words(text))) texts.set(words(text), `t${texts.size + 1}`);
const written = (text) => {
  const end = flowing(text).indexOf("Permission is hereby granted");
  return end > 0 && words(flowing(text).slice(end)) === words(MIT) ? `${JSON.stringify(flowing(text).slice(0, end))} + MIT` : JSON.stringify(flowing(text));
};

const file = `// Written by tools/licences.mjs. Do not change it by hand.

export interface Licence {
  name: string;
  /** "" for what has none, such as the typeface */
  version: string;
  /** Its short name, such as MIT */
  licence: string;
  /** All of its words, with the names of the authors. The same text for many packages */
  text: string;
}

const MIT = ${JSON.stringify(flowing(MIT))};
${[...texts].map(([key, name]) => `const ${name} = ${written(list.find((one) => words(one.text) === key).text)};`).join("\n")}

/** What the app is made of: first our own part, the typeface and the song data, then the packages from A to Z */
export const LICENCES: Licence[] = [
${list.map(({ name, version, licence, text }) => `  { name: ${JSON.stringify(name)}, version: "${version}", licence: "${licence}", text: ${texts.get(words(text))} },`).join("\n")}
];
`;

const [what, folder] = process.argv.slice(2);
const target = path.join(app, "src/licences.ts");
if (what === "--check") {
  if (!existsSync(target) || readFileSync(target, "utf8") !== file) stop('src/licences.ts is older than the packages or the texts. Run "node tools/licences.mjs" in app/ and commit the file.');
} else {
  writeFileSync(target, file);
  console.log(`src/licences.ts: ${list.length} names, ${texts.size} texts, ${Math.round(file.length / 1024)} KB`);
}
if (what === "--bundle") {
  const code = path.resolve(folder, "_expo/static/js");
  const maps = readdirSync(code, { recursive: true }).filter((name) => name.endsWith(".map"));
  if (maps.length < 2) stop(`${folder} does not hold the code of both phones with its source maps.`);
  const used = new Set(maps.flatMap((name) => JSON.parse(readFileSync(path.join(code, name), "utf8")).sources).flatMap((source) => /node_modules\/(?:.*node_modules\/)?((?:@[^/]+\/)?[^/]+)\//.exec(source)?.[1] ?? []));
  const missing = [...used].filter((name) => !list.some((one) => one.name === name));
  if (missing.length) stop(`In the code, but not in the list: ${missing.join(", ")}. Look at OUTSIDE and INSIDE in tools/licences.mjs.`);
  console.log(`All ${used.size} packages in the code of the app are in the list.`);
}
