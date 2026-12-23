// A tiny made-up songs.json for tests, with every kind of song in it.
import { type Library, openLibrary } from "../src/library.ts";
import type { SongFile } from "../src/types.ts";

/** Rows, by what is special about them */
export const ROW = { first: 0, sameFilm: 1, sameAlbum: 2, duet: 3, otherSinger: 4, lonely: 5, tamil: 6 };

export const FILE: SongFile = {
  version: "0123456789",
  made: "2026-12-23",
  languages: { hi: "Hindi", ta: "Tamil", "": "Other" },
  films: [["Big Film", 1], ["Small Album", 0]],
  singers: ["Asha", "Bela", "Chand", "Music Man", "Dev", "Esha"],
  music: [3],
  songs: [
    [1001, "First Song", 0, [0, 3], 2001, "hi", 0],
    [1002, "Second Song", 0, [1, 3], 2001, "hi", 0],
    [1003, "Album Song", 1, [0], 2005, "hi", 1],
    [1004, "Duet", 1, [1, 0], 2005, "hi", 0],
    [1005, "Other Song", -1, [2], 2010, "hi", 0],
    [1006, "Lonely Song", -1, [], 0, "", 0],
    [1007, "Tamil Song", -1, [2], 2012, "ta", 0],
    [1008, "Eighth Song", -1, [4], 2015, "hi", 0],
    [1009, "Ninth Song", -1, [5], 2016, "hi", 0],
  ],
};

export const small = (): Promise<Library> => openLibrary(structuredClone(FILE));
