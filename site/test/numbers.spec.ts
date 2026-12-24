// "Your songs in numbers": only what is true and worth saying.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { openLibrary } from "../src/library.ts";
import type { OwnList, Saved } from "../src/mine.ts";
import { type Fact, facts, numbers } from "../src/numbers.ts";
import type { SongFile } from "../src/types.ts";

const FILE: SongFile = {
  version: "0123456789",
  made: "2026-12-23",
  languages: { hi: "Hindi", ta: "Tamil", cl: "Classical", "": "Other" },
  films: [["Big Film", 1], ["Small Album", 0], ["Late Film", 1]],
  singers: ["Asha", "Bela", "Chand", "Music Man", "Dev"],
  music: [3],
  songs: [
    [1, "One", 0, [0, 3], 1961, "hi", 0],
    [2, "Two", 0, [0, 1], 1975, "hi", 0],
    [3, "Three", 0, [0], 1975, "hi", 0],
    [4, "Four", 1, [1, 3], 1994, "hi", 0],
    [5, "Five", 1, [1], 1994, "hi", 0],
    [6, "Six", 2, [2, 3], 2001, "ta", 0],
    [7, "Seven", 2, [2], 2003, "ta", 0],
    [8, "Eight", -1, [3], 2005, "ta", 0],
    [9, "Nine", -1, [0, 2], 2008, "hi", 0],
    [10, "Ten", -1, [4], 2009, "hi", 0],
    [11, "Eleven", -1, [], 0, "", 0],
    [12, "Twelve", 0, [0], 1961, "cl", 0],
  ],
};
const lib = await openLibrary(FILE);

const day = (year: number, month: number, date = 5) => new Date(year, month - 1, date).getTime();
const NOW = day(2026, 12, 24);
/** ids: Apple's numbers. at: when it was liked */
const kept = (ids: number[], at = (i: number) => day(2026, 11, 20 - i)): Saved[] => ids.map((id, i) => ({ id, title: `Old name ${id}`, singer: id > 100 ? "Zeb" : "", at: at(i) }));
const list = (id: number, ids: number[]): OwnList => ({ id, name: `List ${id}`, made: 1, songs: kept(ids) });
const count = (likes: Saved[], lately: Saved[] = [], lists: OwnList[] = []) => numbers(lib, { likes, lately, lists }, NOW);
const TWELVE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

describe("the right numbers", () => {
  const n = count(kept(TWELVE.slice(0, 9)), kept([1, 10, 11]), [list(1, [1, 2, 12]), list(2, [1, 4, 5, 6, 7]), list(3, [8, 9, 1, 3])]);
  it("each song counts once, wherever it stands", () => expect(n.songs).toBe(12));
  it("singers: those who mainly compose count only where nobody else sings, and equals stand together", () =>
    expect(n.singers.map(({ name, songs }) => [name, songs])).toEqual([["Asha", 5], ["Bela", 3], ["Chand", 3]])); // Music Man sings one, Dev one
  it("films and albums", () => {
    // Nine songs from films are one too few.
    expect(n.films).toEqual([]);
    const more = count(kept(TWELVE), kept([101, 102]));
    expect(more.films).toEqual([]);
  });
  it("languages: those that we do not know, and Classical, are not counted", () =>
    expect(n.languages).toEqual({ counts: [{ key: "hi", name: "Hindi", songs: 7 }, { key: "ta", name: "Tamil", songs: 3 }], unknown: 2 }));
  it("decades: also those in between that have no song", () =>
    expect(n.decades).toEqual({ counts: [["1960", 2], ["1970", 2], ["1980", 0], ["1990", 2], ["2000", 5]].map(([key, songs]) => ({ key, name: `${key}s`, songs })), unknown: 1 }));
  it("the oldest songs together, and the newest one, with the name that it has now", () => {
    expect(n.oldest).toEqual({ year: 1961, songs: [{ title: "One", singer: "Asha", row: 0 }, { title: "Twelve", singer: "Asha", row: 11 }].toSorted((a, b) => n.oldest!.songs.findIndex(({ row }) => row === a.row) - n.oldest!.songs.findIndex(({ row }) => row === b.row)) });
    expect(n.newest).toEqual({ year: 2009, songs: [{ title: "Ten", singer: "Dev", row: 9 }] });
  });
  it("the song in most lists", () => expect(n.listed).toEqual({ songs: [{ title: "One", singer: "Asha", row: 0 }], lists: 3 }));
  it("the month with most likes needs ten likes", () => {
    expect(n.months).toBeNull();
    const months = count(kept(TWELVE, (i) => day(2026, i < 7 ? 3 : 8))).months;
    expect(months).toEqual({ from: [new Date(2026, 2)], songs: 7 });
  });
});

describe("only what is worth saying", () => {
  it("nine songs say nothing but how many they are", () =>
    expect(count(kept(TWELVE.slice(0, 9)))).toEqual({ songs: 9, singers: [], films: [], languages: null, decades: null, oldest: null, newest: null, listed: null, months: null }));
  it("ten songs from films name the films", async () => {
    const file = structuredClone(FILE);
    file.songs = file.songs.map(([id, title, film, ...rest]) => [id, title, film < 0 ? 1 : film, ...rest]);
    const all = numbers(await openLibrary(file), { likes: kept(TWELVE), lately: [], lists: [] }, NOW).films;
    expect(all.map(({ name, songs, film }) => [name, songs, film])).toEqual([["Small Album", 6, false], ["Big Film", 4, true], ["Late Film", 2, true]]);
  });
  it("a month alone is no best month, and likes from a wrong clock do not count", () => {
    expect(count(kept(TWELVE)).months).toBeNull();
    expect(count(kept(TWELVE, (i) => (i < 9 ? day(2026, i < 5 ? 3 : 8) : day(2040, 1)))).months).toBeNull();
    expect(count(kept(TWELVE, (i) => (i < 9 ? day(2026, i < 5 ? 3 : 8) : 5))).months).toBeNull();
  });
  it("too many in the first place are none", () => {
    const months = (which: number) => count(kept(TWELVE, (i) => day(2026, 1 + (i % which)))).months;
    expect(months(2)).toEqual({ from: [new Date(2026, 0), new Date(2026, 1)], songs: 6 });
    expect(months(4)).toBeNull();
    expect(count([], [], [list(1, TWELVE)]).listed).toBeNull(); // each is in one list only
  });
  it("songs that left our list keep their singer, and have no page", () => {
    const n = count(kept([...TWELVE.slice(0, 8), 101, 102, 103]));
    expect(n.songs).toBe(11);
    expect(n.singers.find(({ name }) => name === "Zeb")).toEqual({ name: "Zeb", songs: 3, page: "" });
    expect(n.languages).toBeNull(); // only eight are known
  });
});

describe("in words", () => {
  const said = (all: Fact[], about: Fact["about"]) => all.filter((fact) => fact.about === about).map(({ over, big, under, note }) => [over, big, under, note].filter(Boolean).join(" | "))[0];
  const likes = kept(TWELVE, (i) => day(2026, i < 7 ? 3 : 8));
  const lists = [list(1, [1, 2, 12]), list(2, [1, 4, 5, 6, 7]), list(3, [8, 9, 1, 3, 10])];
  const all = facts(count(likes, [], lists));
  it("each house says one thing", () => {
    expect(said(all, "songs")).toBe("On your street stand | 12 songs | liked, kept in a list or chosen lately");
    expect(said(all, "singers")).toBe("At home on your street | Asha | 5 songs, more than by any other singer");
    expect(all.find(({ about }) => about === "singers")?.names.map(({ name }) => name)).toEqual(["Bela", "Chand"]);
    expect(said(all, "languages")).toBe("Your songs speak | 2 languages | most of all Hindi | 2 songs are not counted: we do not know their language.");
    expect(said(all, "decades")).toBe("Your songs come from | 4 decades | most of all from the 2000s | 1 song is not counted: we do not know its year.");
    expect(said(all, "oldest")).toBe("The oldest on your street | One and Twelve | both from 1961");
    expect(said(all, "newest")).toBe("The newest on your street | Ten | from 2009, by Dev");
    expect(said(all, "lists")).toBe("In 3 of your lists stands | One | no other song is in as many");
    expect(said(all, "months")).toBe("You liked the most songs in | March 2026 | 7 songs");
  });
  it("on the picture the visitor speaks", () => {
    const mine = facts(count(likes, [], lists), true);
    expect(mine.map(({ over }) => over).join(" ")).not.toMatch(/\b[Yy]ou/);
    expect(said(mine, "months")).toBe("I liked the most songs in | March 2026 | 7 songs");
  });
  it("too many names for a wall become their number", () => {
    const film = (name: string, sure: boolean) => ({ name, songs: 3, page: "", film: sure, row: 0 });
    const n = facts({ ...count(likes), films: [film("A", true), film("B", true), film("C", true), film("D", false)] });
    expect(said(n, "films")).toBe("A house full of songs | 4 films and albums | 3 songs each, more than from any other film or album");
    expect(n.find(({ about }) => about === "films")?.names).toHaveLength(4);
  });
  it("one language, and all of it known", () => {
    const n = facts({ ...count(likes), languages: { counts: [{ key: "hi", name: "Hindi", songs: 12 }], unknown: 0 } });
    expect(said(n, "languages")).toBe("Your songs speak | Hindi | all of them");
  });
  it("no word of other apps", () => expect(readFileSync(new URL("../src/numbers.tsx", import.meta.url), "utf8") + JSON.stringify(all)).not.toMatch(/wrapped|unwrapped|rewind|replay/i));
});
