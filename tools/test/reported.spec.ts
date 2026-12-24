import { expect, it } from "vitest";
import type { SongFile } from "../../site/src/types.ts";
import { reported } from "../reported.ts";

const file: SongFile = { version: "0123456789", made: "2026-12-01", languages: { hi: "Hindi" }, films: [], singers: ["Arijit Singh"], music: [], songs: [[11, "Tum Hi Ho", -1, [0], 2013, "hi", 0]] };

it("lists what several visitors called wrong, most voices first, with a line to copy", () => {
  const said = reported([{ song_id: 11, video: "aaaaaaaaaaa", voices: 2 }, { song_id: 99, video: "bbbbbbbbbbb", voices: 5 }, { song_id: 11, video: "ccccccccccc", voices: 1 }], file, new Set());
  expect(said[0]).toContain("2 videos were called wrong");
  expect(said.slice(1)).toEqual([
    "", "a song that we no longer have, 5 visitors: https://www.youtube.com/watch?v=bbbbbbbbbbb", "99\tbbbbbbbbbbb\t",
    "", "Tum Hi Ho (Arijit Singh), 2 visitors: https://www.youtube.com/watch?v=aaaaaaaaaaa", "11\taaaaaaaaaaa\tTum Hi Ho",
  ]);
});

it("leaves out what the owner has dealt with", () => {
  expect(reported([{ song_id: 11, video: "aaaaaaaaaaa", voices: 9 }], file, new Set(["11 aaaaaaaaaaa"]))).toEqual(["No video was called wrong by several visitors."]);
});

it("a song whose wrong number was corrected is named by the right one", () => {
  const said = reported([{ song_id: 7, video: "aaaaaaaaaaa", voices: 2 }], { ...file, moved: [[7, 11]] }, new Set());
  expect(said.at(-1)).toBe("11\taaaaaaaaaaa\tTum Hi Ho");
});
