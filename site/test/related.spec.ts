// Singers and films that belong together. How well the real ones fit is for people to judge.
import { describe, expect, it } from "vitest";
import { type Library, openLibrary } from "../src/library.ts";
import { FANS, type Next, PLAYED } from "../src/rank.ts";
import { related, seedsOf } from "../src/related.ts";
import type { SongFile, SongRow } from "../src/types.ts";

const [ASHA, BELA, CHAND, DEV, STAR, MUSIC, CHNDA] = [0, 1, 2, 3, 4, 5, 6];
const [BIG, SMALL, ALBUM, TWO] = [0, 1, 2, 3];
/** Star sings the thirty best known songs. Chnda is Chand in another spelling. */
const FILE: SongFile = {
  version: "0123456789", made: "2026-12-24", languages: { hi: "Hindi", "": "Other" },
  films: [["Big Film", 1], ["Small Film", 1], ["Some Album", 0], ["Big Film / Small Film", 1]],
  singers: ["Asha", "Bela", "Chand", "Dev", "Star", "Music Man", "Chaand"], music: [MUSIC],
  songs: [
    ...Array.from({ length: 30 }, (_, i): SongRow => [100 + i, `Hit ${i}`, -1, [STAR], 2010, "hi", 0]),
    [200, "Asha One", BIG, [ASHA, MUSIC], 2001, "hi", 0], // row 30
    [201, "Mashup", -1, [ASHA, BELA, CHAND, DEV], 2001, "hi", 0],
    [202, "Duet", -1, [ASHA, BELA], 2001, "hi", 0],
    [203, "Chand One", BIG, [CHAND, MUSIC], 2001, "hi", 0],
    [204, "Dev One", SMALL, [DEV], 2001, "hi", 0],
    [205, "Chand Two", ALBUM, [CHNDA], 2001, "hi", 0],
    [206, "Both Films", TWO, [DEV], 2001, "hi", 0],
  ],
};
const open = (songs = FILE.songs): Promise<Library> => openLibrary(structuredClone({ ...FILE, songs }));
const asha = { singer: "Asha" };
const names = (lib: Library, what = asha as Parameters<typeof related>[1]) => related(lib, what).map(({ name }) => name);

describe("the songs that speak", () => {
  it("are the eight best known ones, and none for somebody we do not have", async () => {
    const lib = await open();
    expect(seedsOf(lib, asha)).toEqual([30, 31, 32]);
    expect(seedsOf(lib, { singer: "Star" })).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(seedsOf(lib, { film: "Big Film", of: 203 })).toEqual([30, 33]);
    for (const what of [{ singer: "Nobody" }, { singer: "constructor" }, { film: "Big Film", of: 204 }, { film: "Big Film", of: 9 }]) expect([seedsOf(lib, what), related(lib, what)]).toEqual([[], []]);
  });
});

describe("singers", () => {
  it("who come up most come first, but a star needs more than others, and composers stay away", async () => {
    const lib = await open();
    lib.shop.next.set(30, [[0, 100, PLAYED], [34, 90, PLAYED], [33, 40, PLAYED]]);
    lib.shop.next.set(31, []);
    lib.shop.next.set(32, []);
    expect(names(lib)).toEqual(["Dev", "Chand", "Star"]);
  });
  it("come once, in whatever spelling, and never the one herself", async () => {
    const lib = await open();
    lib.shop.next.set(30, [[33, 100, PLAYED], [35, 90, PLAYED], [31, 50, PLAYED]]);
    expect(names(lib).filter((name) => name.startsWith("Ch"))).toHaveLength(1);
    expect(names(lib)).not.toContain("Asha");
  });
  it("have a reason that is true: a duet rather than a mashup, a film, what is played together, fans, or none", async () => {
    const next: Next[] = [[32, 100, 2], [33, 90, 1], [0, 80, FANS], [34, 70, PLAYED]];
    const because = async (songs = FILE.songs) => {
      const lib = await open(songs);
      lib.shop.next.set(30, next);
      return Object.fromEntries(related(lib, asha).map(({ name, because: why, songs: many, of }) => [name, [why, many, of]]));
    };
    expect(await because()).toMatchObject({ Bela: ["Together in Duet", 2, 201], Chand: ["Together in Mashup", 2, 201], Dev: ["Together in Mashup", 3, 201], Star: ["Fans of Asha also play Star", 30, 100] });
    // Without the mashup
    const others = FILE.songs.map((song): SongRow => (song[0] === 201 ? [201, "Asha Two", -1, [ASHA], 2001, "hi", 0] : song));
    expect(await because(others)).toMatchObject({ Chand: ["Both in Big Film", 1, 203], Dev: ["Often played with Asha One", 2, 204] });
  });
  it("come from the songs alone while nothing is loaded, also for a composer and for somebody with one song", async () => {
    const lib = await open();
    expect(lib.shop.next.size).toBe(0);
    expect(names(lib)).toEqual(expect.arrayContaining(["Bela", "Chand", "Dev"]));
    expect(names(lib, { singer: "Music Man" })).toEqual(expect.arrayContaining(["Asha", "Chand"]));
    expect(names(lib, { singer: "Chaand" }).length).toBeGreaterThan(0);
  });
});

describe("films", () => {
  it("lead to films, with one of their songs and a reason, and an album also to albums", async () => {
    const lib = await open();
    for (const row of [30, 33]) lib.shop.next.set(row, [[34, 100, PLAYED], [35, 90, PLAYED], [36, 80, PLAYED], [0, 70, PLAYED]]);
    expect(related(lib, { film: "Big Film", of: 200 })).toEqual([{ name: "Small Film", of: 204, songs: 1, because: "Often played with Asha One" }]);
    lib.shop.next.set(35, [[33, 100, 5], [34, 90, 5]]);
    expect(names(lib, { film: "Some Album", of: 205 }).toSorted()).toEqual(["Big Film", "Small Film"]);
  });
});

it("a song of the chart counts as soon as it is there", async () => {
  const lib = await open();
  expect(seedsOf(lib, { singer: "Bela" })).toEqual([31, 32]);
  lib.shop.addNew({ id: 900, title: "New", film: -1, singers: [BELA], year: 2026, language: "hi", explicit: false });
  expect(seedsOf(lib, { singer: "Bela" })).toEqual([31, 32, 37]);
});
