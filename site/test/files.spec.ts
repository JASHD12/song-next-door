import { afterEach, describe, expect, it, vi } from "vitest";
import { Files } from "../src/files.ts";
import type { ChartSong } from "../src/types.ts";
import { small } from "./small.ts";

const song = (id: number) => ({ id, title: `New ${id}`, credit: "Somebody", album: "", year: 2026, genre: "Tamil", explicit: false });
afterEach(() => vi.unstubAllGlobals());

/** Answers every call to our server with this, or fails. */
function server(answer: () => Response) {
  const calls: string[] = [];
  vi.stubGlobal("fetch", async (address: string) => { calls.push(address); return answer(); });
  return calls;
}

/** The files with a pretend Apple. What it is asked for stands in calls: a chart by Apple's number of the genre, a song as "song 7". */
function files(chart: () => ChartSong[] | null, one: (id: number) => ChartSong | null = () => null) {
  const calls: (number | string)[] = [];
  const files = new Files();
  files.apple = {
    chart: async (genre: number) => { calls.push(genre); return chart(); },
    song: async (id: number) => { calls.push(`song ${id}`); return one(id); },
  };
  return { files, calls };
}

describe("the chart of one language", () => {
  it("comes from Apple, once, not from our server, and its songs know where they are from", async () => {
    const lib = await small();
    const ours = server(() => Response.json({ songs: [] }));
    const { files: its, calls } = files(() => Array.from({ length: 45 }, (_, i) => song(i + 1)));
    expect(await Promise.all([its.language(lib, "ta"), its.language(lib, "ta")])).toEqual([true, false]);
    expect(await its.language(lib, "ta")).toBe(false);
    expect([calls, ours]).toEqual([[1264], []]);
    expect(lib.shop.songs.length - lib.shop.shipped).toBe(45);
    expect([lib.charts.size, lib.charts.get(lib.shop.shipped)]).toEqual([45, "ta"]);
  });
  it("a song that a link asks for comes by its number, also when it has left the chart, and is never added twice", async () => {
    const lib = await small();
    const { files: its, calls } = files(() => [song(1), song(2)], (id) => (id < 5 ? song(id) : null));
    expect(await Promise.all([its.song(lib, "ta", 3), its.language(lib, "ta"), its.song(lib, "ta", 1)])).toEqual([true, true, true]);
    expect(await its.song(lib, "ta", 9)).toBe(false);
    expect(calls).toEqual(["song 3", 1264, "song 1", "song 9"]);
    expect(lib.shop.songs.length - lib.shop.shipped).toBe(3);
    expect(lib.charts.get(lib.shop.rowOf.get(3)!)).toBe("ta");
  });
  it("is not asked for when Apple has none, and not without calls to Apple", async () => {
    const { files: its, calls } = files(() => [song(1)], song);
    const lib = await small();
    for (const code of ["", "ur", "cl", "en"]) expect([await its.language(lib, code), await its.song(lib, code, 7)]).toEqual([false, false]);
    expect(calls).toEqual([]);
    expect([await new Files().language(lib, "ta"), await new Files().song(lib, "ta", 7)]).toEqual([false, false]);
  });
  it("fails without a word, and the next song in this language tries again", async () => {
    const { files: its, calls } = files(() => null);
    const lib = await small();
    expect([await its.language(lib, "ta"), await its.language(lib, "ta")]).toEqual([false, false]);
    expect([calls.length, lib.shop.songs.length]).toEqual([2, lib.shop.shipped]);
  });
  it("songs of the Top 100 have no language of their own", async () => {
    server(() => Response.json({ songs: [song(1)] }));
    const lib = await small();
    await new Files().chart(lib);
    expect([lib.shop.songs.length - lib.shop.shipped, lib.charts.size]).toEqual([1, 0]);
  });
});
