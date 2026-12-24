// Looks into a finished APK before it goes to a store. Test 49 of HANDOVER-APP.md.
//   node tools/release-check.mjs app-release.apk         no self-check, no plain http, no unknown permission, a higher build number than the last one in RELEASES.md
//   node tools/release-check.mjs --test app-release.apk  a test build: only its permissions
//   node tools/release-check.mjs --code <files.hbc>      without an APK: only the code that "npm run export" has just made. GitHub does that after every push
// Needs aapt2, which comes with the Android SDK (ANDROID_HOME). An app bundle (.aab) has to become an APK first: bundletool build-apks --mode=universal
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { inflateRawSync } from "node:zlib";

/** Section 4.4 of HANDOVER-APP.md. Android's own libraries add the third one, and one that carries the app's own name */
const PERMISSIONS = ["android.permission.INTERNET", "android.permission.MODIFY_AUDIO_SETTINGS", "android.permission.ACCESS_NETWORK_STATE"];
const OWN = "DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION";
/** Sound with the screen off. Only in a build with the player */
const BACKGROUND_SOUND = ["android.permission.FOREGROUND_SERVICE", "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK"];

/** Words that only the self-check page says. The test looks them up in src/selfcheck/, so that they stay the right ones */
export const SELF_CHECK = ["Self-check on ", "Five next songs: ", " wrong of "];
/** Addresses without https that may stand in the code, because nothing is loaded from there. The first three come from React Native and expo-router, the last one is a line in the licence of our typeface */
export const HARMLESS = ["http://localhost:8081/", "http://hostname/", "http://localhost:3000", "http://scripts.sil.org/OFL"];

/** All permissions that the app asks for, from "aapt2 dump permissions" */
export const asked = (dump) => [...new Set([...dump.matchAll(/^uses-permission(?:-sdk-\d+)?: name='([^']+)'/gm)].map(([, name]) => name))];

/** Name and build number, from "aapt2 dump badging" */
export function build(dump) {
  const [, name, number] = /^package: name='([^']+)' versionCode='(\d+)'/m.exec(dump) ?? [];
  if (!name) throw new Error("aapt2 did not tell the name and the build number of this file");
  return { name, number: Number(number) };
}

/** The highest build number that Android has seen, 0 before the first upload. RELEASES.md has a row for each upload: | 2027-02-01 | Android | 1 | 1.0.0 | Closed test | */
export function lastBuild(releases) {
  let last = 0;
  for (const row of releases.split("\n").filter((line) => /^\|\s*\d{4}-/.test(line))) {
    const [, phone, number] = /^\|\s*\d{4}-\d{2}-\d{2}\s*\|\s*(Android|iPhone)\s*\|\s*(\d+)\s*\|/.exec(row) ?? [];
    if (!phone) throw new Error(`RELEASES.md has a row that this check cannot read: ${row}`);
    if (phone === "Android") last = Math.max(last, Number(number));
  }
  return last;
}

/** What is wrong with the permissions. `player`: this build plays full songs, with the screen off too */
export function permissionFaults(names, app, player) {
  const known = [...PERMISSIONS, `${app}.${OWN}`, ...(player ? BACKGROUND_SOUND : [])];
  return names.filter((name) => !known.includes(name)).map((name) => `It asks for a permission that is not in section 4.4: ${name}`);
}

/** What must not be in the code of the app, which is Hermes bytecode: all texts stand in it one after the other */
export function codeFaults(code) {
  // A text with a letter outside of Latin, such as "…", takes two bytes for each letter. Without the zeros it reads like the others
  const texts = code.toString("latin1").replaceAll("\0", "");
  const faults = SELF_CHECK.filter((words) => texts.includes(words)).map((words) => `The self-check page is in it: "${words.trim()}"`);
  // Nothing stands between two texts, so every "http://" is looked at by itself. What follows it may already belong to the next text
  const plain = texts.split("http://").slice(1).map((rest) => `http://${/^[\w.:/-]{0,40}/.exec(rest)[0]}`).filter((address) => !HARMLESS.some((known) => address.startsWith(known)));
  return [...faults, ...[...new Set(plain)].map((address) => `An address without https is in it: ${address}`)];
}

/** Plain http is off by itself. These two lines of the manifest could allow it. From "aapt2 dump xmltree --file AndroidManifest.xml" */
export function manifestFaults(dump) {
  return [
    ...(/:usesCleartextTraffic\(\w+\)=true/.test(dump) ? ["The manifest allows plain http (usesCleartextTraffic)"] : []),
    ...(/:networkSecurityConfig\(\w+\)=/.test(dump) ? ["The manifest has network rules of its own (networkSecurityConfig), which may allow plain http"] : []),
  ];
}

export function numberFaults(number, last) {
  return number > last ? [] : [`Its build number is ${number}, but ${last} was already uploaded. Raise versionCode in app.config.ts`];
}

/** One file out of an APK, which is a zip file */
export function unpack(apk, name) {
  const end = apk.lastIndexOf("PK\x05\x06", undefined, "latin1");
  let at = end < 0 ? 0 : apk.readUInt32LE(end + 16);
  for (let left = end < 0 ? 0 : apk.readUInt16LE(end + 10); left > 0; left--) {
    const [packed, size, long, extra, comment, head] = [apk.readUInt16LE(at + 10), apk.readUInt32LE(at + 20), apk.readUInt16LE(at + 28), apk.readUInt16LE(at + 30), apk.readUInt16LE(at + 32), apk.readUInt32LE(at + 42)];
    if (apk.toString("utf8", at + 46, at + 46 + long) === name) {
      const from = head + 30 + apk.readUInt16LE(head + 26) + apk.readUInt16LE(head + 28);
      const bytes = apk.subarray(from, from + size);
      return packed ? inflateRawSync(bytes) : bytes;
    }
    at += 46 + long + extra + comment;
  }
  throw new Error(`${name} is not in this file. Is it an APK of this app?`);
}

/** The newest aapt2 of the Android SDK */
function findTool() {
  const folder = path.join(process.env["ANDROID_HOME"] ?? process.env["ANDROID_SDK_ROOT"] ?? "", "build-tools");
  const versions = existsSync(folder) ? readdirSync(folder).sort((a, b) => b.localeCompare(a, "en", { numeric: true })) : [];
  const tool = versions.map((version) => path.join(folder, version, "aapt2")).find((file) => existsSync(file));
  if (!tool) throw new Error("There is no aapt2. Set ANDROID_HOME to the folder of the Android SDK");
  return tool;
}

/** Says what is wrong, or that all is well */
function report(faults, well) {
  for (const text of faults) console.error(`Not ready: ${text}`);
  if (faults.length) process.exitCode = 1;
  else console.log(well);
}

function main() {
  const test = process.argv.includes("--test");
  const files = process.argv.slice(2).filter((word) => !word.startsWith("--"));
  const [file] = files;
  if (!file) throw new Error("Which file? node tools/release-check.mjs [--test] <app.apk>, or --code <files.hbc>");
  if (process.argv.includes("--code")) return report(files.flatMap((name) => codeFaults(readFileSync(name)).map((fault) => `${name}: ${fault}`)), "The code has no self-check and no address without https.");
  const tool = findTool();
  const dump = (what, ...more) => execFileSync(tool, ["dump", what, file, ...more], { encoding: "utf8", maxBuffer: 2 ** 26 });
  const apk = readFileSync(file);
  const { name, number } = build(dump("badging"));
  const names = asked(dump("permissions"));
  // The build carries its own app.config.ts, so it knows if the player is in it
  const player = JSON.parse(unpack(apk, "assets/app.config").toString("utf8")).extra?.player === true;
  console.log(`${name}, build ${number}, ${player ? "with" : "without"} the player. Permissions:\n${names.map((one) => `  ${one}`).join("\n")}`);

  const faults = permissionFaults(names, name, player);
  if (!test) {
    const releases = path.join(import.meta.dirname, "../RELEASES.md");
    faults.push(...codeFaults(unpack(apk, "assets/index.android.bundle")), ...manifestFaults(dump("xmltree", "--file", "AndroidManifest.xml")), ...numberFaults(number, lastBuild(readFileSync(releases, "utf8"))));
  }
  report(faults, test ? "No permission that we do not know." : "Ready for the store.");
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) main();
