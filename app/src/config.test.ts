// What app.config.ts makes of a build: for the stores, for tests, and once the website has an address.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { afterEach, expect, it, jest } from "@jest/globals";
import type { ExpoConfig } from "expo/config";
import { LINE, withLine } from "../plugins/no-url-cache.ts";
import { DARK, LIGHT } from "./parts/theme.ts";
import { ADDRESS } from "./settings.ts";
import { listLink, songPage } from "./shared.ts";

const before = { ...process.env };
afterEach(() => { process.env = { ...before }; jest.dontMock("node:fs"); });

/** test: a test build. site: EXPO_PUBLIC_SITE. address: ADDRESS in settings.ts */
function build({ test = false, site = "", address }: { test?: boolean; site?: string; address?: string } = {}): ExpoConfig {
  process.env["EXPO_PUBLIC_TEST"] = test ? "1" : "";
  process.env["EXPO_PUBLIC_SITE"] = site;
  let config: ExpoConfig | undefined;
  jest.isolateModules(() => {
    jest.doMock("node:fs", () => {
      const fs = jest.requireActual<typeof import("node:fs")>("node:fs");
      const now = (text: string) => (address === undefined ? text : text.replace(/^(export const ADDRESS = ").*(";)$/m, `$1${address}$2`));
      return { ...fs, readFileSync: (file: string, code: "utf8") => now(fs.readFileSync(file, code)) };
    });
    config = (require("../app.config.ts") as { default: ExpoConfig }).default;
  });
  if (!config) throw new Error("no config");
  return config;
}
/** What Android gives to the app: the pages of songs, and the one page of shared lists. Not "/", and nothing that only begins with "/list" */
const links = ({ android, ios }: ExpoConfig) => [android?.intentFilters, ios?.associatedDomains];
const linksTo = (host: string) => [[{ action: "VIEW", autoVerify: true, data: [{ scheme: "https", host, pathPrefix: "/song/" }, { scheme: "https", host, path: "/list" }, { scheme: "https", host, path: "/list/" }], category: ["BROWSABLE", "DEFAULT"] }], [`applinks:${host}`]];

it("version 1 goes to the stores without clips and without the player. Test builds have both", () => {
  expect(build().extra).toEqual({ player: false, clips: false });
  expect(build({ test: true }).extra).toEqual({ player: true, clips: true });
});

it("3: what a library would add to the permissions of section 4.4 is taken out again", () => {
  // The library that plays sound wants to keep the phone awake. It plays without that too: it looks first if it may
  for (const test of [false, true]) expect(build({ test }).android?.blockedPermissions).toContain("android.permission.WAKE_LOCK");
});

it("50: links to songs and shared lists open the app, and the start page does not, on the website's own address and nowhere else", () => {
  expect(links(build({ address: "https://songs.example" }))).toEqual(linksTo("songs.example"));
  expect(links(build())).toEqual(ADDRESS ? linksTo(new URL(ADDRESS).hostname) : [undefined, undefined]);
  expect(links(build({ address: "" }))).toEqual([undefined, undefined]);
});

it("50: the paths are those of the links that the website and the app give away", () => {
  const [filter] = build({ address: "https://songs.example" }).android?.intentFilters ?? [];
  const data = [filter?.data ?? []].flat();
  const opens = (address: string) => { const { pathname } = new URL(address, "https://songs.example"); return data.some(({ path, pathPrefix }) => (path ? pathname === path : pathname.startsWith(pathPrefix ?? "/"))); };
  for (const address of [songPage("Tum Hi Ho", 1073359419), listLink({ name: "Rain", songs: [{ id: 1001 }] }), "/list/#a"]) expect([address, opens(address)]).toEqual([address, true]);
  for (const address of ["/", "/#a0", "/?song=1001", "/about", "/lists", "/list/x", "/song"]) expect([address, opens(address)]).toEqual([address, false]);
});

it("50: only a test build takes the address of a computer that stands in for the website, and only with https", () => {
  expect(links(build({ test: true, site: "https://try.example", address: "https://songs.example" }))).toEqual(linksTo("try.example"));
  expect(links(build({ test: true, site: "http://10.0.2.2:8787" }))).toEqual([undefined, undefined]);
  expect(links(build({ site: "https://try.example", address: "https://songs.example" }))).toEqual(linksTo("songs.example"));
});

it("an iPhone gets a cache without room before the app does anything else, also after an update of Expo", () => {
  expect(build().plugins).toContain("./plugins/no-url-cache.ts");
  // The file that this version of Expo makes
  const template = path.join(path.dirname(require.resolve("expo/package.json")), "template.tgz");
  const swift = execFileSync("tar", ["-xzOf", template, "package/ios/HelloWorld/AppDelegate.swift"], { encoding: "utf8" });
  const made = withLine(swift);
  expect(made.split("\n").filter((line) => !swift.includes(line)).map((line) => line.trim())).toEqual(["// Nothing that a server answers is kept on the phone", LINE]);
  const work = made.slice(made.indexOf("didFinishLaunchingWithOptions launchOptions"));
  expect(work.slice(work.indexOf("{") + 1).trimStart().split("\n")[1]?.trim()).toBe(LINE);
  expect(withLine(made)).toBe(made); // once is enough
  expect(() => withLine("class AppDelegate {}")).toThrow("no-url-cache.ts");
});

it("only native parts that the app uses go into it. expo-router only offers three others, and with their newest versions no Android build works", () => {
  const tool = path.join(__dirname, "../node_modules/expo-modules-autolinking/bin/expo-modules-autolinking.js");
  for (const platform of ["android", "ios"]) {
    const { dependencies } = JSON.parse(execFileSync(process.execPath, [tool, "react-native-config", "--platform", platform, "--json"], { cwd: path.join(__dirname, ".."), encoding: "utf8" })) as { dependencies: Record<string, unknown> };
    const names = Object.keys(dependencies);
    expect(names).toEqual(expect.arrayContaining(["react-native-safe-area-context", "react-native-screens"]));
    expect(names.filter((name) => /gesture-handler|reanimated|worklets/.test(name))).toEqual([]);
  }
});

it("the app starts on the colour of its pages, light and dark, so nothing flashes when the first one stands", () => {
  const [, start] = (build().plugins ?? []).find((plugin): plugin is [string, { image: string; backgroundColor: string; dark: { image: string; backgroundColor: string } }] => plugin[0] === "expo-splash-screen") ?? [];
  expect([start?.backgroundColor, start?.dark.backgroundColor]).toEqual([LIGHT.page, DARK.page]);
  const pictures = [start?.image ?? "", start?.dark.image ?? ""];
  expect(new Set(pictures).size).toBe(2); // the frame of the door is dark on the light page and light on the dark one
  for (const picture of pictures) expect([picture, existsSync(path.join(__dirname, "..", picture))]).toEqual([picture, true]);
});
