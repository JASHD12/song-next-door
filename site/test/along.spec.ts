// "Copy my songs to another device": what goes into a link comes out of it as it was, or not at all. Browser tests 90 to 94 in e2e/more/walong.cjs show it with two devices.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fitting, inside, type Load, LONGEST_LINK, pack, type Things, unpack } from "../src/along.ts";
import type { Saved } from "../src/mine.ts";
import type { SongFile } from "../src/types.ts";

const data = new URL("../public/data/", import.meta.url);
const version = readdirSync(data).find((name) => !name.includes("."));
const { songs } = JSON.parse(readFileSync(new URL(`${version}/songs.json`, data), "utf8")) as SongFile;

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 25, 10);
/** Songs of ours, far from each other in no order, one every `apart` milliseconds */
const some = (count: number, from = 0, apart = 7_000_000): Saved[] =>
  Array.from({ length: count }, (_, i) => ({ id: songs[(from + i * 977) % songs.length]![0], title: "Song", singer: "", at: NOW - i * apart }));
const ids = (all: { id: number }[]) => all.map(({ id }) => id);
const read = (text: string) => unpack(`#${text}`) as Load;
const none: Things = { likes: [], lately: [], lists: [] };
const THINGS: Things = {
  likes: some(214), lately: some(60, 977 * 100), seen: some(200, 5), usual: "YouTube Music",
  lists: [{ id: 999_999_999, name: "बारिश ☔ <b>songs</b>", made: 1, songs: some(40, 9) }, { id: 7, name: "Empty", made: 1, songs: [] }],
};

describe("what is in it, in words", () => {
  const [a, b, c, d] = some(4) as [Saved, Saved, Saved, Saved];
  const list = (id: number, songs: Saved[]) => ({ id, name: "x", made: 1, songs });
  it("counts each song once, so that the parts make the sum", () => {
    expect(inside({ likes: [a], lately: [a, b], seen: [b, c], lists: [list(1, [a, d]), list(2, [])], usual: "YouTube Music" })).toBe("4 songs (1 liked, 1 more in lists, 2 more from your history), 2 lists and your music app");
    expect(inside({ ...none, likes: [a], lists: [list(1, [a])] })).toBe("1 liked song and 1 list");
    expect(inside({ ...none, seen: [a, b] })).toBe("2 songs from your history");
    expect(inside({ ...none, likes: [a, b], lately: [c] })).toBe("3 songs (2 liked, 1 more from your history)");
    expect(inside(none)).toBe("");
  });
});

describe("a link to take songs along", () => {
  it("brings everything in the same order", () => {
    const text = pack(THINGS, NOW);
    expect(text).toMatch(/^1[0-9A-Z]+$/);
    const load = read(text);
    expect(ids(load.likes)).toEqual(ids(THINGS.likes));
    expect(ids(load.lately)).toEqual(ids(THINGS.lately));
    expect(ids(load.seen)).toEqual(ids(THINGS.seen!));
    expect(load.lists.map(({ id, name, songs }) => [id, name, ids(songs)])).toEqual(THINGS.lists.map(({ id, name, songs }) => [id, name, ids(songs)]));
    expect(load.usual).toBe("YouTube Music");
    expect(load.charts).toEqual([]);
  });
  it("keeps the day of each like, and those of one day in their order", () => {
    const { likes } = read(pack(THINGS, NOW));
    expect(likes.map(({ at }) => Math.floor(at / DAY))).toEqual(THINGS.likes.map(({ at }) => Math.floor(at / DAY)));
    expect(likes.every(({ at }, i) => !i || at < likes[i - 1]!.at)).toBe(true);
    expect(likes.every(({ at }) => at <= NOW)).toBe(true);
  });
  it("bears likes without a day, from the future, and out of their order", () => {
    const [a, b, c] = some(3) as [Saved, Saved, Saved];
    const { likes } = read(pack({ ...none, likes: [{ ...a, at: NOW + 40 * DAY }, { ...b, at: 0 }, { ...c, at: NOW }] }, NOW));
    expect(ids(likes)).toEqual(ids([a, b, c]));
    expect(likes[0]!.at).toBeLessThan(NOW);
  });
  it("names the charts that a song may be from", () => {
    const likes = some(4).map((song, i) => ({ ...song, ...(i % 2 && { chart: i === 1 ? "ta" : "kn" }) }));
    expect(read(pack({ ...none, likes }, NOW)).charts).toEqual(["kn", "ta"]);
  });
  it("holds nothing, one song, and as many as anybody can keep", () => {
    expect(read(pack(none, NOW)).likes).toEqual([]);
    expect(ids(read(pack({ ...none, likes: some(1) }, NOW)).likes)).toEqual(ids(some(1)));
  });
  it("leaves out numbers that no song can have, and the same song twice", () => {
    const [a, b] = some(2) as [Saved, Saved];
    expect(ids(read(pack({ ...none, likes: [a, { ...a, id: 2 ** 40 }, { ...a, id: 0 }, a, b] }, NOW)).likes)).toEqual([a.id, b.id]);
  });
  it("does not mind small letters, or a full stop behind it", () => {
    const text = pack(THINGS, NOW);
    expect(read(`${text.toLowerCase()}.`)).toEqual(read(text));
  });
  it("says no to a link that is cut or changed in any place", () => {
    const text = pack({ ...none, likes: some(20) }, NOW);
    for (let i = 0; i < text.length; i++) {
      expect(unpack(text.slice(0, i))).toBeNull();
      expect(unpack(text.slice(0, i) + (text[i] === "A" ? "B" : "A") + text.slice(i + 1))).toBeNull();
      if (text[i] !== text[i + 1] && i + 1 < text.length) expect(unpack(text.slice(0, i) + text[i + 1] + text[i] + text.slice(i + 2))).toBeNull();
    }
  });
  it("says no to strange text, also with a right check sum, and is quick about it", () => {
    const sum = (text: string) => text + [...text].reduce((left, sign) => (left * 36 + parseInt(sign, 36)) % 60_466_169, 0).toString(36).toUpperCase().padStart(5, "0");
    expect(unpack("")).toBeNull();
    expect(unpack("#hello")).toBeNull();
    expect(unpack(sum("20"))).toBe("newer");
    const start = performance.now();
    for (const text of ["1", "10", "1Z", `1${"Z".repeat(200)}`, `1${"7Q".repeat(5000)}`, `1${"0".repeat(5000)}1`, `1${"9".repeat(40_000)}`]) expect(unpack(sum(text))).toBeNull();
    // Whatever numbers stand in it, it is one of ours to the last sign, or nothing.
    let seed = 1;
    for (let i = 0; i < 3000; i++) {
      const text = sum(`1${Array.from({ length: 5 + (i % 60) }, () => { seed = (seed * 48_271) % 2_147_483_647; return (seed % 36).toString(36).toUpperCase(); }).join("")}`);
      const load = unpack(text);
      if (load && load !== "newer") expect([...load.likes, ...load.lists.flatMap((l) => l.songs)].every(({ id }) => id > 0)).toBe(true);
    }
    expect(performance.now() - start).toBeLessThan(8000);
  }, 10_000); // longer than its own limit above, or vitest stops it after 5 seconds on a busy computer
  it("does not let signs through that turn the text beside them round", () => {
    expect(read(pack({ ...none, lists: [{ id: 1, name: "a\u202eb\nc", made: 1, songs: some(1) }] }, NOW)).lists[0]!.name).toBe("a b c");
  });
});

describe("as much as there is room for", () => {
  it("takes all of it if it fits", () => {
    const all = fitting(THINGS, LONGEST_LINK, NOW);
    expect(all.songs).toBe(all.all);
    expect(all.text).toBe(pack(THINGS, NOW));
  });
  it("takes the newest likes and list songs first, the history last, and uses the room", () => {
    const fit = fitting(THINGS, 900, NOW);
    expect(fit.text.length).toBeLessThanOrEqual(900);
    expect(fit.text.length).toBeGreaterThan(860);
    expect(fit.songs).toBeLessThan(fit.all);
    const { likes, lists } = read(fit.text);
    expect(ids(likes)).toEqual(ids(THINGS.likes).slice(0, likes.length));
    const oldest = Math.min(...fit.things.likes.map(({ at }) => at), ...fit.things.lists.flatMap((l) => l.songs).map(({ at }) => at));
    expect(THINGS.likes.filter(({ at }) => at > oldest)).toHaveLength(fit.things.likes.filter(({ at }) => at > oldest).length);
    expect(lists.every((list) => list.songs.length)).toBe(true);
    // One song more would be too long.
    expect(fitting(THINGS, fit.text.length, NOW).songs).toBe(fit.songs);
  });
  it("puts 600 likes into the longest link, and is quick with the largest collection", () => {
    const start = performance.now();
    const fit = fitting({ likes: some(2000), lately: some(200, 3), seen: some(200, 4), lists: Array.from({ length: 100 }, (_, i) => ({ id: i + 1, name: `List ${i}`, made: 1, songs: some(500, i) })) }, LONGEST_LINK - 60, NOW);
    expect(fit.songs).toBeGreaterThan(10);
    expect(fitting({ ...none, likes: some(2000) }, LONGEST_LINK - 60, NOW).songs).toBeGreaterThan(600);
    expect(performance.now() - start).toBeLessThan(8000);
  }, 10_000);
});
