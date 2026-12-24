import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { build } from "vite";
import { afterEach, expect, it } from "vitest";
import { videoList } from "../video-list.ts";

const root = mkdtempSync(path.join(tmpdir(), "videos-"));
afterEach(() => rmSync(root, { recursive: true, force: true }));

it("the list of videos goes online only while it may be used", async () => {
  mkdirSync(path.join(root, "public/data"), { recursive: true });
  writeFileSync(path.join(root, "index.html"), "<!doctype html><title>x</title>");
  for (const file of ["videos.json", "version.json"]) writeFileSync(path.join(root, "public/data", file), "{}");
  for (const may of [true, false]) {
    await build({ root, configFile: false, logLevel: "error", plugins: [videoList(may)] });
    expect(existsSync(path.join(root, "dist/data/version.json"))).toBe(true);
    expect(existsSync(path.join(root, "dist/data/videos.json"))).toBe(may);
  }
  expect(existsSync(path.join(root, "public/data/videos.json"))).toBe(true); // the owner's own copy stays
}, 30_000); // two real builds, on a machine that may be busy
