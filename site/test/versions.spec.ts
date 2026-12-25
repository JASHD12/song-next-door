import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { openLibrary } from "../src/library.ts";
import type { SongFile } from "../src/types.ts";
import { isVersion } from "../src/versions.ts";
import { FILE } from "./small.ts";

describe("versions of a song", async () => {
  /** Is the last of these songs a version? All are by the same singer and from no film */
  const is = async (...titles: string[]) => {
    const lib = await openLibrary({ ...FILE, songs: titles.map((title, i) => [i + 1, title, -1, [0], 2001, "hi", 0]) });
    const twins = (base: string) => titles.map((_, row) => row).filter((row) => lib.shop.base(row) === base);
    return isVersion(lib, titles.length - 1, twins);
  };
  it("the words of the title say so", async () => {
    for (const title of ["Tum Hi Ho (Remix)", "Tum Hi Ho - Lofi Flip", "Kesariya Lofi Flip", "Baarishein (Acoustic)", "Judai [Mikey mix]", "Kabira (Encore)", "Dil (Sad Version)", "Pani Da Rang (Male)", "Oorum Blood Unplugged", "Dard - Slowed and Reverb"]) expect(await is(title), title).toBe(true);
  });
  it("a word that belongs to the name says nothing", async () => {
    for (const title of ["Tum Hi Ho", "Dance Pe Chance", "Kalank (Title Track)", "Ulaga Nayagan (Come Dance With Me)", "Change (In the House of Flies)", "Khalasi | Coke Studio Bharat", "Ari Ari (Part 2)", "Remix", "96 (Theme)", "Jai Ho (Slumdog Millionaire)"]) expect(await is(title), title).toBe(false);
  });
  it("something more behind the title of a better-known song of the same singer, but not another part", async () => {
    expect(await is("Powerhouse", "Powerhouse (Tamil)")).toBe(true);
    expect(await is("Powerhouse (Tamil)", "Powerhouse")).toBe(false);
    expect(await is("Saat Samundar", "Saat Samundar (Part 2)")).toBe(false);
  });
  it("leaves out a small part of the real songs", async () => {
    const data = path.join(import.meta.dirname, "../public/data");
    const { version } = JSON.parse(readFileSync(path.join(data, "version.json"), "utf8")) as { version: string };
    const lib = await openLibrary(JSON.parse(readFileSync(path.join(data, version, "songs.json"), "utf8")) as SongFile);
    const share = lib.shop.songs.filter((_, row) => isVersion(lib, row, () => [])).length / lib.shop.shipped;
    expect(share).toBeGreaterThan(0.02);
    expect(share).toBeLessThan(0.06);
  });
});
