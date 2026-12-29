import { afterEach, describe, expect, it, vi } from "vitest";
import { Files } from "../src/files.ts";
import { small } from "./small.ts";

const song = (id: number) => ({ id, title: `New ${id}`, credit: "Somebody", album: "", year: 2026, genre: "Tamil", explicit: false });
afterEach(() => vi.unstubAllGlobals());

/** Answers every call with these songs, or fails. */
function server(answer: () => Response) {
  const calls: string[] = [];
  vi.stubGlobal("fetch", async (address: string) => { calls.push(address); return answer(); });
  return calls;
}

describe("the chart of one language", () => {
  it("is asked for once, and its songs know where they are from", async () => {
    const lib = await small();
    const calls = server(() => Response.json({ songs: Array.from({ length: 45 }, (_, i) => song(i + 1)) }));
    const files = new Files();
    expect(await Promise.all([files.language(lib, "ta"), files.language(lib, "ta")])).toEqual([true, false]);
    expect(calls).toEqual(["/api/new?chart=ta"]);
    expect(lib.shop.songs.length - lib.shop.shipped).toBe(45);
    expect([lib.charts.size, lib.charts.get(lib.shop.shipped)]).toEqual([45, "ta"]);
  });
  it("names the song that a link asks for", async () => {
    const calls = server(() => Response.json({ songs: [] }));
    await new Files().language(await small(), "ta", 7);
    expect(calls).toEqual(["/api/new?chart=ta&song=7"]);
  });
  it("is asked for once more when a link wants a song that did not come with it, and never adds a song twice", async () => {
    const lib = await small();
    let songs = [song(1)];
    const calls = server(() => Response.json({ songs }));
    const files = new Files();
    const first = files.language(lib, "ta"), second = files.language(lib, "ta", 1);
    expect(await Promise.all([first, second])).toEqual([true, false]); // it waited for the first call, and that had its song
    songs = [song(2), song(1)];
    expect(await files.language(lib, "ta", 2)).toBe(true);
    expect(calls).toEqual(["/api/new?chart=ta", "/api/new?chart=ta&song=2"]);
    expect(lib.shop.songs.length - lib.shop.shipped).toBe(2);
  });
  it("is not asked for when Apple has none", async () => {
    const calls = server(() => Response.json({ songs: [] }));
    const lib = await small();
    for (const code of ["", "ur", "cl", "en"]) expect(await new Files().language(lib, code)).toBe(false);
    expect(calls).toEqual([]);
  });
  it("fails without a word, and the next song in this language tries again", async () => {
    const calls = server(() => new Response("no", { status: 503 }));
    const files = new Files(), lib = await small();
    expect([await files.language(lib, "ta"), await files.language(lib, "ta")]).toEqual([false, false]);
    expect([calls.length, lib.shop.songs.length]).toEqual([2, lib.shop.shipped]);
  });
  it("songs of the Top 100 have no language of their own", async () => {
    server(() => Response.json({ songs: [song(1)] }));
    const lib = await small();
    await new Files().chart(lib);
    expect([lib.shop.songs.length - lib.shop.shipped, lib.charts.size]).toEqual([1, 0]);
  });
});
