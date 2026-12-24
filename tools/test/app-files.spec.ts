import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { type AppChoices, appChoices, builds, filesFor, wrongIn } from "../app-files.ts";
import { setting } from "../ready.ts";

const PRINT = Array.from({ length: 32 }, (_, n) => (160 + n).toString(16).toUpperCase()).join(":"); // A0:A1:… to BF
const app: AppChoices = { clips: "", oldest: "1,1", id: "com.songnextdoor.app", fingerprints: PRINT, team: "ABCDE12345" };
const file = (place: string, more: Partial<AppChoices> = {}, clips = true) => JSON.parse(filesFor({ ...app, ...more }, clips)[place] ?? "null");
const ASSETS = ".well-known/assetlinks.json";
const APPLE = ".well-known/apple-app-site-association";

it("app.json says no to clips until the owner says yes, and looks as in section 7.4 of the app's handover", () => {
  expect(file("app.json")).toEqual({ clips: { android: false, ios: false }, oldest: { android: 1, ios: 1 } });
  expect(file("app.json", { clips: "android" }).clips).toEqual({ android: true, ios: false });
  expect(file("app.json", { clips: "ios" }).clips).toEqual({ android: false, ios: true });
  expect(file("app.json", { clips: "android,ios" }).clips).toEqual({ android: true, ios: true });
  expect(file("app.json", { clips: "ios, android" }).clips).toEqual({ android: true, ios: true });
  expect(file("app.json", { oldest: "12, 7" }).oldest).toEqual({ android: 12, ios: 7 });
});

it("a build without clips takes them off the app too, whatever the owner's line says", () => {
  for (const clips of ["", "android", "ios", "android,ios"]) expect(file("app.json", { clips }, false).clips).toEqual({ android: false, ios: false });
  expect(file("app.json", { clips: "android,ios", oldest: "4,2" }, false).oldest).toEqual({ android: 4, ios: 2 });
});

it("links to songs open the app: the files as Google and Apple want them", () => {
  // https://developer.android.com/training/app-links/configure-assetlinks
  expect(file(ASSETS)).toEqual([{
    relation: ["delegate_permission/common.handle_all_urls"],
    target: { namespace: "android_app", package_name: "com.songnextdoor.app", sha256_cert_fingerprints: [PRINT] },
  }]);
  // https://developer.apple.com/documentation/xcode/supporting-associated-domains
  expect(file(APPLE)).toEqual({ applinks: { details: [{ appIDs: ["ABCDE12345.com.songnextdoor.app"], components: [{ "/": "/song/*" }, { "/": "/list" }, { "/": "/list/" }] }] } });
});

it("takes several fingerprints, because Google Play signs a new app with three keys", () => {
  const three = [PRINT, PRINT.replace("A0", "0F"), PRINT.replace("A0", "77")];
  expect(file(ASSETS, { fingerprints: three.join(",") })[0].target.sha256_cert_fingerprints).toEqual(three);
  expect(file(ASSETS, { fingerprints: three.join(" , ").toLowerCase() })[0].target.sha256_cert_fingerprints).toEqual(three);
});

it("leaves out a file for links while something for it is missing", () => {
  const places = (more: Partial<AppChoices>) => Object.keys(filesFor({ ...app, ...more }, true));
  expect(places({})).toEqual(["app.json", ASSETS, APPLE]);
  expect(places({ fingerprints: "" })).toEqual(["app.json", APPLE]);
  expect(places({ team: "" })).toEqual(["app.json", ASSETS]);
  expect(places({ id: "" })).toEqual(["app.json"]);
  expect(places({ fingerprints: "", team: "" })).toEqual(["app.json"]);
});

it("refuses a line that makes no sense, and names it", () => {
  const wrong: [name: string, key: keyof AppChoices, values: string[]][] = [
    ["APP_CLIPS", "clips", ["yes", "on", "Android", "android ios", "android,", ",", "iphone", "true"]],
    ["APP_OLDEST", "oldest", ["", "1", "1,", ",1", "1,1,1", "0,1", "1,0", "-1,1", "1.5,1", "01,1", "one,two", "1 1", "99999999999,1"]],
    ["APP_ID", "id", ["songnextdoor", "com.song next door", "com..app", ".com.app", "com.app.", "com.1app", 'com.app"', "https://com.app"]],
    ["APP_FINGERPRINTS", "fingerprints", [PRINT.slice(3), `${PRINT}:C0`, PRINT.replaceAll(":", ""), PRINT.replace("A0", "G0"), `${PRINT},`, `${PRINT} ${PRINT}`]],
    ["APP_TEAM", "team", ["ABCDE1234", "ABCDE123456", "abcde12345", "ABCDE 2345"]],
  ];
  for (const [name, key, values] of wrong) {
    for (const value of values) {
      expect(wrongIn({ ...app, [key]: value }), `${name} = ${JSON.stringify(value)}`).toEqual([expect.stringMatching(`^${name} in site/src/settings.ts must `)]);
      expect(() => filesFor({ ...app, [key]: value }, true), `${name} = ${JSON.stringify(value)}`).toThrow(name);
    }
  }
  expect(wrongIn(app)).toEqual([]);
  expect(wrongIn({ clips: "", oldest: "1,1", id: "", fingerprints: "", team: "" })).toEqual([]);
  expect(wrongIn({ clips: "x", oldest: "x", id: "x", fingerprints: "x", team: "x" })).toHaveLength(5);
});

it("does not mind a blank too many", () => {
  const lines: Record<string, string> = { APP_CLIPS: " ios", APP_OLDEST: "3, 2 ", APP_ID: "com.a.b ", APP_FINGERPRINTS: " ", APP_TEAM: " ABCDE12345 " };
  const read = appChoices((name) => lines[name] ?? "");
  expect(read).toEqual({ clips: "ios", oldest: "3, 2", id: "com.a.b", fingerprints: "", team: "ABCDE12345" });
  expect(wrongIn(read)).toEqual([]);
  expect(builds(read.oldest)).toEqual({ android: 3, ios: 2 });
});

it("finds every line in the real settings, and none of them is wrong", () => {
  const source = readFileSync(path.join(import.meta.dirname, "../../site/src/settings.ts"), "utf8");
  expect(wrongIn(appChoices((name) => setting(source, name)))).toEqual([]);
});
