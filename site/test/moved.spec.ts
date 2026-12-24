// Songs that had a wrong Apple number: `moved` in songs.json. Old links, shared lists and next songs find them, and the chart does not mix them up.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { asked } from "../src/address.ts";
import { ownNumber } from "../src/apple.ts";
import { addChart, openLibrary } from "../src/library.ts";
import { chartRows, listOf } from "../src/lists.ts";
import { listLink, readLink } from "../src/list-link.ts";
import { rowsOf } from "../src/mine.ts";
import type { ChartSong, NextFile, SongFile } from "../src/types.ts";
import { FILE, ROW } from "./small.ts";

const open = () => openLibrary({ ...structuredClone(FILE), moved: [[5001, 1001], [1002, 1003], [5009, 4444]] });

describe("a song under its old number", () => {
  it("is found by links, lists and shared lists", async () => {
    const lib = await open();
    expect([lib.shop.rowOf.get(5001), lib.shop.rowOf.get(1001), lib.shop.rowOf.get(5009)]).toEqual([ROW.first, ROW.first, undefined]);
    expect(rowsOf(lib, readLink(listLink({ name: "Old", songs: [{ id: 5001 }, { id: 1005 }] }).split("#")[1]!)!.songs)).toEqual([ROW.first, ROW.otherSinger]);
    expect(listOf(lib, asked({ pathname: "/", search: "?film=Big+Film&of=5001" }) as Parameters<typeof listOf>[1])?.title).toBe("Songs from Big Film");
  });
  it("never hides the song that has this number now", async () => {
    expect((await open()).shop.rowOf.get(1002)).toBe(ROW.sameFilm);
  });
  it("says nothing on the chart: there the number is another song, which would answer to our links", async () => {
    const lib = await open();
    const chart: ChartSong[] = [{ id: 5001, title: "Something Else", credit: "Nobody", album: "Something Else - Single", year: 2026, genre: "Bollywood", explicit: false }];
    expect([addChart(lib, chart), chartRows(lib, chart)]).toEqual([[], []]);
  });
});

describe("the songs that are online", async () => {
  const folder = new URL("../public/data/", import.meta.url);
  const read = <T>(file: string) => JSON.parse(readFileSync(new URL(file, folder), "utf8")) as T;
  const { version } = read<{ version: string }>("version.json");
  const file = read<SongFile>(`${version}/songs.json`);
  const lib = await openLibrary(file);
  it("Mahiya of Awarapan has its own number, and the old one leads there", () => {
    const row = lib.shop.rowOf.get(1732271402)!;
    expect(lib.shop.song(row)).toMatchObject({ id: 1842083808, title: "Mahiya", year: 2007 });
  });
  it("every old number leads to a song, is no number of another one, and the next songs stand under the new one", () => {
    const ids = new Set(file.songs.map(([id]) => id));
    expect(file.moved?.length).toBeGreaterThan(50);
    for (const [old, now] of file.moved!) {
      expect([ids.has(old), ids.has(now)], String(old)).toEqual([false, true]);
      expect(read<NextFile>(`${version}/next/${now % 256}.json`)[now]?.length, String(now)).toBeGreaterThan(0);
      expect(read<NextFile>(`${version}/next/${old % 256}.json`)[old], String(old)).toBeUndefined();
    }
  });
  it("numbers of our own are only there because an old one led to them", () => {
    const now = new Set(file.moved!.map(([, id]) => id));
    for (const [id] of file.songs) if (ownNumber(id)) expect(now.has(id), String(id)).toBe(true);
  });
});
