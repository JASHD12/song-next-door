import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { manifestIn, policyIn, testCopy } from "../test-copy.ts";

const read = (file: string) => readFileSync(path.join(import.meta.dirname, "../..", file), "utf8");

it("the pages of the test copy may load what those of the real site may load", () => {
  const policy = policyIn(read("site/public/_headers"));
  expect(policy).toMatch(/^default-src 'self'; connect-src 'self' https:\/\/itunes\.apple\.com; /);
  expect(policy).toMatch(/; form-action 'self'$/);
  expect(policy).not.toContain("frame-ancestors");
  expect(() => policyIn("/*\n  X-Content-Type-Options: nosniff\n")).toThrow("no Content-Security-Policy");
});

it("the file for the home screen names the folder everywhere", () => {
  const text = read("site/public/manifest.webmanifest");
  const manifest = JSON.parse(manifestIn("/copy", text));
  expect(manifest).toMatchObject({ name: "Song Next Door", start_url: "/copy/", scope: "/copy/" });
  expect(manifest.icons).toHaveLength(JSON.parse(text).icons.length);
  for (const { src } of manifest.icons) expect(src).toMatch(/^\/copy\/icon-\d+\.png$/);
});

it("a folder that makes no sense stops the build", () => {
  for (const folder of ["copy", "/copy/", "/a b", "//x", "https://x.test"]) expect(() => testCopy(folder), folder).toThrow("VITE_FOLDER");
  for (const folder of ["", "/copy", "/song-next-door"]) expect(() => testCopy(folder)).not.toThrow();
});
