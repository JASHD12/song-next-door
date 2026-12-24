// The real songs of the app, opened once for this file. Test 7 of section 13 of HANDOVER-APP.md, as far as it is not about drawing.
import { beforeAll, expect, it } from "@jest/globals";
import type { Store } from "../contracts.ts";
import { listOf, picks } from "../shared.ts";
import { PretendDisk } from "../test/disk.ts";
import { PhoneSongs } from "./songs.ts";

const store = { setting: () => undefined, set: async () => {}, renumber: async () => {} } as unknown as Store;
const songs = new PhoneSongs({ store, disk: new PretendDisk(), site: "", fetch: async () => { throw new Error("no website here"); }, now: Date.now, rest: async () => {} });
beforeAll(() => songs.open(), 60_000);

it("test 7: every spelling finds the song, and a few letters the singer", () => {
  for (const text of ["tumhi ho", "तुम ही हो", "aashiqui"]) expect(songs.find(text).songs.map((row) => songs.kept(row).title)).toContain("Tum Hi Ho");
  expect(songs.find("arij").singers[0]).toBe("Arijit Singh");
  expect(songs.find("rahman").singers[0]).toBe("A. R. Rahman");
  expect(songs.find("xqzt")).toEqual({ songs: [], films: [], singers: [] });
});

it("every film and singer that is found leads to a list", () => {
  const { lib } = songs;
  if (!lib) throw new Error("not open");
  for (const text of ["aashiqui", "don", "kk", "a", "s", "dil", "अरिजित"]) {
    const { films, singers } = songs.find(text);
    expect(films.length + singers.length).toBeGreaterThan(0);
    for (const { name, of } of films) expect(listOf(lib, { film: name, of })?.rows.length).toBeGreaterThan(0);
    for (const singer of singers) expect(listOf(lib, { singer })?.rows.length).toBeGreaterThan(0);
  }
  expect(songs.find("don").films.map(({ name }) => name)).toContain("Don");
});

it("without a connection, five cards after a real song", async () => {
  const [row = -1] = songs.find("tum hi ho").songs;
  await songs.next([row]);
  expect([songs.standIn(row), picks(songs.lib!.shop, [row]).length]).toEqual([true, 5]);
});

it("a search is quick", () => {
  const texts = ["arij", "tum hi ho", "kesariya", "a", "dil se re", "a r rahman tamil songs from the film roja"];
  songs.find("warm up");
  const took = texts.map((text) => {
    const start = performance.now();
    songs.find(text);
    return performance.now() - start;
  });
  if (process.env.SHOW) process.stdout.write(`find: ${took.map((ms) => ms.toFixed(1)).join(", ")} ms\n`);
  // 60 ms is the aim here, and it takes about 10. The limit is wider, because a busy machine must not make a test fail
  expect(Math.min(...took)).toBeLessThan(60);
  expect(took.sort((a, b) => a - b)[Math.floor(took.length / 2)]).toBeLessThan(400);
});
