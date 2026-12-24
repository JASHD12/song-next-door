// "Start with singers you like": whose houses stand in the street, and the mix that follows from the answers. With the real list.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { openLibrary } from "../src/library.ts";
import type { Next } from "../src/rank.ts";
import { HOUSES, houses, type Mixed, MOST, mix, nameOf, needed, SONGS, still, type Taste, why } from "../src/taste.ts";
import type { NextFile, SongFile } from "../src/types.ts";
import { buttonLanguages } from "../src/words.ts";
import { small } from "./small.ts";

const data = path.join(import.meta.dirname, "../public/data");
const read = <T>(name: string): T => JSON.parse(readFileSync(path.join(data, name), "utf8")) as T;
const { version } = read<{ version: string }>("version.json");
const lib = await openLibrary(read<SongFile>(`${version}/songs.json`));
const { shop } = lib;
const next = new Map<number, Next[]>();
for (let n = 0; n < 256; n++) for (const [id, found] of Object.entries(read<NextFile>(`${version}/next/${n}.json`))) next.set(shop.rowOf.get(Number(id)) ?? -1, found as Next[]);

const ALL = buttonLanguages(lib).map(([code]) => code);
const name = (singer: number) => lib.places.singers[singer] ?? "";
const singer = (text: string) => lib.places.singers.indexOf(text);
const composers = new Set(lib.file.music);

/** The mix as the page gets it: only the lists that it has asked for are there. */
function mixed(taste: Taste, skipped?: number[]): Mixed[] {
  shop.next.clear();
  for (const row of needed(lib, taste)) shop.next.set(row, next.get(row) ?? []);
  return mix(lib, taste, skipped);
}
/** Answers of all kinds: each language, two of them, none; with nobody, one, two and five singers of the street */
const ANSWERS: Taste[] = [...ALL.map((code) => [code]), ["ta", "te"], ["pa", "ur", "bn"], []].flatMap((languages) => {
  const street = houses(lib, languages, HOUSES).map((house) => house.singer);
  return [[], [0], [5, 1], [0, 3, 4, 8, 9]].map((places) => ({ languages, singers: places.flatMap((place) => street[place] ?? []) }));
});

describe("the street of singers", () => {
  it("has 24 houses for every language with many songs, each singer once, with a song of theirs in that language", () => {
    for (const code of ALL) {
      const street = houses(lib, [code], HOUSES);
      expect(street.length, code).toBeGreaterThanOrEqual(shop.popular(code).length > 150 ? HOUSES : 10);
      expect(new Set(street.map((house) => house.singer)).size).toBe(street.length);
      for (const house of street) {
        expect(name(house.singer)).not.toBe("");
        expect(shop.song(house.song).singers).toContain(house.singer);
        expect(shop.song(house.song).language).toBe(code);
      }
    }
  });

  it("knows the best-known singers, women and men, from several decades", () => {
    const hindi = houses(lib, ["hi"], HOUSES);
    const names = hindi.map((house) => name(house.singer));
    for (const known of ["Arijit Singh", "Shreya Ghoshal", "Lata Mangeshkar", "Kishore Kumar"]) expect(names).toContain(known);
    expect(names.filter((n) => ["Shreya Ghoshal", "Lata Mangeshkar", "Alka Yagnik", "Asha Bhosle", "Sunidhi Chauhan", "Shilpa Rao"].includes(n)).length).toBeGreaterThanOrEqual(5);
    for (const code of ["hi", "ta", "pa"]) {
      const years = houses(lib, [code], HOUSES).map((house) => shop.song(house.song).year);
      expect(new Set(years.map((year) => Math.floor(year / 10))).size, code).toBeGreaterThanOrEqual(4);
    }
  });

  it("stays as it is when more are shown", () => {
    for (const languages of [["ta"], ["hi", "bn"], []]) expect(houses(lib, languages, 3 * HOUSES).slice(0, HOUSES)).toEqual(houses(lib, languages, HOUSES));
  });

  it("gives each of several languages its houses", () => {
    const street = houses(lib, ["ta", "hi", "ml"], HOUSES).map((house) => shop.song(house.song).language);
    for (const code of ["ta", "hi", "ml"]) expect(street.filter((language) => language === code)).toHaveLength(HOUSES / 3);
  });

  it("keeps the chosen singers who still have a house after another choice of languages", () => {
    const chosen = [singer("Sid Sriram"), singer("S. Janaki")];
    expect(still(lib, ["ta", "te"], chosen)).toEqual(chosen);
    expect(still(lib, ["pa"], chosen)).toEqual([]);
  });

  it("works with a list that is almost empty", async () => {
    const tiny = await small();
    expect(houses(tiny, ["ta"], HOUSES)).toEqual([{ singer: 2, song: 6 }]);
    expect(houses(tiny, ["xx"], HOUSES)).toEqual([]);
    expect(mix(tiny, { languages: ["ta"], singers: [2] }).map(({ row }) => row)).toContain(6);
  });
});

describe("the mix", () => {
  it("has 30 songs for all kinds of answers, never one twice, and never two of one singer in a row", () => {
    for (const taste of ANSWERS) {
      const songs = mixed(taste);
      const what = nameOf(lib, taste);
      expect(songs, what).toHaveLength(SONGS);
      expect(new Set(songs.map(({ row }) => shop.base(row))).size, what).toBe(SONGS);
      for (const [i, { row }] of songs.entries()) {
        const before = songs[i - 1];
        // Composers stand beside the singers of half the songs. Whoever sang a song stands before them.
        const voices = (r: number) => shop.song(r).singers.filter((k, place) => !place || !composers.has(k));
        if (before) expect(voices(row).filter((k) => voices(before.row).includes(k)).map(name), `${what}: ${shop.song(before.row).title}, ${shop.song(row).title}`).toEqual([]);
      }
    }
  });

  it("begins with the chosen singers, and has about as many songs of theirs as others", () => {
    const taste = { languages: ["ta"], singers: [singer("Sid Sriram"), singer("Shreya Ghoshal")] };
    const songs = mixed(taste);
    expect(songs.slice(0, 2).map(({ chosen }) => chosen)).toEqual(taste.singers);
    for (const { row } of songs) expect(shop.song(row).language).toBe("ta");
    for (const chosen of taste.singers) expect(songs.filter(({ row }) => shop.song(row).singers.includes(chosen)).length).toBeGreaterThanOrEqual(6);
    expect(songs.filter(({ chosen }) => chosen < 0).length).toBeGreaterThanOrEqual(10);
  });

  it("stays in the chosen languages as long as they have enough songs", () => {
    for (const taste of ANSWERS) if (taste.languages.length) expect(mixed(taste).filter(({ row }) => !taste.languages.includes(shop.song(row).language)), nameOf(lib, taste)).toEqual([]);
  });

  it("gives a true reason for every song", () => {
    for (const taste of ANSWERS) for (const song of mixed(taste)) {
      const { singers, language, film } = shop.song(song.row);
      const says = why(lib, song);
      const from = song.because < 0 ? null : shop.song(song.because);
      if (song.chosen >= 0) {
        expect(taste.singers).toContain(song.chosen);
        expect(singers).toContain(song.chosen);
        expect(says).toBe(`You chose ${name(song.chosen)}`);
      } else if (says.startsWith("Often played with ")) {
        // The song that it names is one of those we began with, and has it in its list of next songs.
        expect(says).toBe(`Often played with ${from!.title}`);
        expect(needed(lib, taste)).toContain(song.because);
        expect(next.get(song.because)!.map(([row]) => row)).toContain(song.row);
      } else if (says.startsWith("Popular in ")) {
        expect(says).toBe(`Popular in ${lib.file.languages[language]}`);
        expect(shop.popular(language)).toContain(song.row);
      } else if (says === "Popular international song") {
        expect(language).toBe("wo");
      } else if (says.startsWith("Also by ")) {
        const shared = singers.map(name).filter((n) => from!.singers.map(name).includes(n));
        expect(shared).toContain(says.replace("Also by ", ""));
      } else if (says.startsWith("Same ")) expect(film).toBe(from!.film);
      else expect(says).toMatch(/^(Fans of .+ also play .+|Popular)$/);
    }
  });

  it("asks for few files", () => {
    for (const taste of ANSWERS) expect(needed(lib, taste).length).toBeLessThanOrEqual(8);
    expect(needed(lib, { languages: [], singers: [] }).length).toBeGreaterThan(0);
  });

  it("does not bring back what the visitor has skipped", () => {
    const taste = { languages: ["hi"], singers: [singer("Arijit Singh")] };
    const skipped = mixed(taste).slice(0, 4).map(({ row }) => row);
    const songs = mixed(taste, skipped);
    expect(songs).toHaveLength(SONGS);
    expect(songs.filter(({ row }) => skipped.includes(row))).toEqual([]);
  });

  it("is named after the answers", () => {
    const [a, b, c, d] = ["Sid Sriram", "Shreya Ghoshal", "Karthik", "S. Janaki"].map(singer) as [number, number, number, number];
    expect(nameOf(lib, { languages: ["ta"], singers: [a] })).toBe("Sid Sriram");
    expect(nameOf(lib, { languages: ["ta"], singers: [a, b] })).toBe("Sid Sriram and Shreya Ghoshal");
    expect(nameOf(lib, { languages: [], singers: [a, b, c] })).toBe("Sid Sriram, Shreya Ghoshal and Karthik");
    expect(nameOf(lib, { languages: [], singers: [a, b, c, d] })).toBe("Sid Sriram, Shreya Ghoshal and 2 more");
    expect(nameOf(lib, { languages: ["ta", "te"], singers: [] })).toBe("Tamil and Telugu songs");
    expect(nameOf(lib, { languages: [], singers: [] })).toBe("Well-known songs");
    expect(MOST).toBe(5);
  });
});
