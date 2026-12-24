import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import * as copy from "../app-privacy-copy.ts";
import { fill } from "../pages.ts";
import { setting } from "../ready.ts";

const root = path.join(import.meta.dirname, "../..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const choices = { contact: "https://example.com/issues", address: "", clips: true, full: true };
const page = (more: object = {}) => fill(read("site/app-privacy.html"), { ...choices, ...more });
/** Every sentence, in the order of the page */
const words = [...copy.LEAD, ...copy.PRIVACY.flatMap(({ title, text }) => [title, ...text.flat()])];

const original = "app/src/privacy-text.ts";
it.skipIf(!existsSync(path.join(root, original)))("the website says word for word what the app says about privacy", () => {
  expect(read("tools/app-privacy-copy.ts"), `Run this in the main folder: cp ${original} tools/app-privacy-copy.ts`).toBe(read(original));
});

it("the page has every sentence once, in the right order, and the day of the last change", () => {
  const html = page().replace(/&#(\d+);/g, (_, code) => String.fromCharCode(code));
  let at = html.indexOf("<main");
  for (const sentence of words) {
    const next = html.indexOf(`>${sentence}</`, at);
    expect(next, sentence).toBeGreaterThan(at);
    at = next;
  }
  expect(words.length).toBeGreaterThan(20);
  expect(html.indexOf(`<p>Last changed on ${copy.CHANGED}</p>`)).toBeGreaterThan(at);
  expect(html).not.toMatch(/<!--app privacy-->|%[A-Z]+%/);
});

it("is the same on a site without clips and without full songs: the app has switches of its own", () => {
  expect(page({ clips: false, full: false })).toBe(page());
});

it("can be found as the privacy policy of the app, from the site's own page too", () => {
  // Google Play asks for these words in the title: https://support.google.com/googleplay/android-developer/answer/10144311
  expect(page()).toContain("<title>Privacy policy of the app | Song Next Door</title>");
  expect(page()).toContain("<h1>Privacy policy of the app</h1>");
  expect(words[0]).toMatch(/privacy policy of the app Song Next Door/);
  for (const on of [true, false]) expect(fill(read("site/privacy.html"), { ...choices, clips: on, full: on })).toContain('<a href="/app-privacy">Privacy policy of the app</a>');
});

it("ends with the way to reach us, and speaks of a public page only while there is one", () => {
  const last = copy.PRIVACY.at(-1)?.text.flat().join(" ");
  expect(page()).toMatch(/<h2>Questions<\/h2>.*\n *<p><a href="https:\/\/example\.com\/issues">example\.com\/issues<\/a><\/p>/);
  expect(page({ contact: "songs@example.com" })).toContain('<p><a href="mailto:songs@example.com">songs@example.com</a></p>');
  expect(page({ contact: "" })).not.toMatch(/<p><\/p>|href=""/);
  // With a mailbox as CONTACT, the app needs other words there: app/src/privacy-text.ts
  expect(/public page/.test(last ?? "")).toBe(setting(read("site/src/settings.ts"), "CONTACT").startsWith("https://"));
});
