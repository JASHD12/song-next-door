// Which wall a song stands on. Test 14 of section 13 of HANDOVER-APP.md
import { beforeEach, expect, it, jest } from "@jest/globals";
import type { Kept } from "../contracts.ts";
import { type Library, openLibrary } from "../shared.ts";
import { FILE, ROW } from "../test/small.ts";

const ALL = Object.values(ROW);
let lib: Library;
let wallsOf: typeof import("./paint.ts").wallsOf;
beforeEach(async () => {
  lib = await openLibrary(structuredClone(FILE));
  jest.isolateModules(() => { ({ wallsOf } = require("./paint.ts") as typeof import("./paint.ts")); }); // as after a start of the app
});
const kept = (id: number, film = "", title = `Song ${id}`): Kept => ({ key: `a:${id}`, title, singers: [], film, year: 0, language: "" });

it("songs from one film share a colour, two others on a page never do", () => {
  const [first, sameFilm, sameAlbum, duet, ...others] = wallsOf(ALL, lib);
  expect(sameFilm).toBe(first);
  expect(duet).toBe(sameAlbum);
  const different = [first, sameAlbum, ...others];
  expect(new Set(different).size).toBe(different.length);
});

it("a song keeps its colour when it is opened, in a list, and whatever stands beside it", () => {
  const page = wallsOf(ALL, lib);
  ALL.forEach((row, i) => {
    expect(wallsOf([row], lib)).toEqual([page[i]]);
    expect(wallsOf([row, ...ALL.filter((other) => other !== row)], lib)[0]).toBe(page[i]);
  });
});

it("a row, a key and a stored song are the same song", () => {
  const [row] = wallsOf([ROW.lonely], lib);
  expect(wallsOf(["a:1006"], lib)).toEqual([row]);
  expect(wallsOf([kept(1006)], lib)).toEqual([row]);
});

it("the song at the top of a page chooses first", () => {
  const [lonely] = wallsOf([ROW.lonely], lib);
  // Two houses that would like the same colour: the one that is named first gets it
  const twins = [kept(12), kept(18)]; // both leave nothing when divided by six
  const [one, two] = wallsOf(twins, lib);
  expect(one).not.toBe(two);
  expect(wallsOf([ROW.lonely, ...twins], lib)[0]).toBe(lonely);
});

it("songs that have left our list share a colour by the name of their film", () => {
  const [one, two, three] = wallsOf([kept(71, "Old Film"), kept(72, "Old Film"), kept(73, "Another Film")], lib);
  expect(two).toBe(one);
  expect(three).not.toBe(one);
});

it("before the songs are open there are colours too, and they stay when the songs come, or a newer list", async () => {
  const song = kept(1005);
  const [before] = wallsOf([song], null);
  expect(wallsOf([ROW.otherSinger], lib)).toEqual([before]);
  const newer = structuredClone(FILE);
  newer.songs.reverse();
  const later = await openLibrary(newer);
  expect(wallsOf([later.shop.rowOf.get(1005)!], later)).toEqual([before]);
});

it("an artist song has the colour of its letters, always", () => {
  const sum = [..."test000001"].reduce((all, letter) => all + letter.charCodeAt(0), 0);
  expect(wallsOf(["o:test000001", ROW.first, "o:test000001"], lib).filter((_, i) => i !== 1)).toEqual([sum % 6, sum % 6]);
});
