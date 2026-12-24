// Films and singers of the search page, section 7.1 of HANDOVER-APP.md, with made-up names
import { expect, it } from "@jest/globals";
import { openLibrary, type SongFile } from "../shared.ts";
import { Names } from "./names.ts";

const films: SongFile["films"] = [["Dil Ka Rishta", 1], ["Dil", 1], ["Dilbar", 0], ["Dil Pagal", 1], ["Dil Chahta", 1], ["Raat", 1], ["Akela", 0], ["Akela", 1]];
const singers = ["Meera Test", "KK", "Kabir Test", "Kiran", "Kamla"];
/** Film and singers of each song, the best known first */
const songs: [title: string, film: number, singers: number[]][] = [
  ["One", 0, [0, 2]], ["Two", 0, [0]], ["Three", 0, [3]], ["Four", 2, [3]], ["Five", 2, [3]], ["Six", 3, [4]], ["Seven", 3, [4]], ["Eight", 4, [2]], ["Nine", 4, [2]], ["Ten", 4, [1]], ["Raat", 5, []], ["Akela", 6, []], ["Akela", 7, []], ["Dil", 1, []],
];
const file: SongFile = { version: "0123456789", made: "2026-12-23", languages: { hi: "Hindi" }, films, singers, music: [], songs: songs.map(([title, film, who], i) => [100 + i, title, film, who, 0, "hi", 0]) };

it("finds films and singers by the beginning of every word, most songs first", async () => {
  const names = new Names(await openLibrary(file));
  songs.forEach((_, row) => { names.add(row); });
  expect(names.find("test").singers).toEqual(["Kabir Test", "Meera Test"]);
  expect(names.find("MIRA").singers).toEqual(["Meera Test"]);
  expect(names.find("मीरा").singers).toEqual(["Meera Test"]);
  expect(names.find("rishta").films).toEqual([{ name: "Dil Ka Rishta", of: 100 }]);
  expect(names.find("ishta").films).toEqual([]);
  // Three at most. The whole name is always among them
  expect(names.find("di").films.map(({ name }) => name)).toEqual(["Dil Ka Rishta", "Dil Chahta", "Dilbar"]);
  expect(names.find("dil").films.map(({ name }) => name)).toEqual(["Dil Ka Rishta", "Dil Chahta", "Dil"]);
  expect(names.find("kk").singers).toEqual(["Kabir Test", "Kiran", "KK"]);
  // An album that is named after its only song says nothing new. A film does
  expect(names.find("raat").films).toEqual([{ name: "Raat", of: 110 }]);
  expect(names.find("akela").films).toEqual([{ name: "Akela", of: 112 }]);
  for (const nothing of ["", " ", "!?", "xqzt"]) expect(names.find(nothing)).toEqual({ films: [], singers: [] });
});
