// What app.config.ts makes of a build: for the stores, for tests, and once the website has an address.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { afterEach, expect, it, jest } from "@jest/globals";
import type { ExpoConfig } from "expo/config";
import { LINE, withLine } from "../plugins/no-url-cache.ts";
import { ADDRESS } from "./settings.ts";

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
const links = ({ android, ios }: ExpoConfig) => [android?.intentFilters, ios?.associatedDomains];
const linksTo = (host: string) => [[{ action: "VIEW", autoVerify: true, data: { scheme: "https", host, pathPrefix: "/song/" }, category: ["BROWSABLE", "DEFAULT"] }], [`applinks:${host}`]];

it("version 1 goes to the stores without clips and without the player. Test builds have both", () => {
  expect(build().extra).toEqual({ player: false, clips: false });
  expect(build({ test: true }).extra).toEqual({ player: true, clips: true });
});

it("50: links to songs open the app, on the website's own address and nowhere else", () => {
  expect(links(build({ address: "https://songs.example" }))).toEqual(linksTo("songs.example"));
  expect(links(build())).toEqual(ADDRESS ? linksTo(new URL(ADDRESS).hostname) : [undefined, undefined]);
  expect(links(build({ address: "" }))).toEqual([undefined, undefined]);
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
