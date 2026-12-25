// Searches for a kind of song, such as "sad songs". Found by the first visitors: the box said that we do not have this song.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { finderPage, found, NOTHING, type Wish, wishOf } from "../src/finder.ts";
import { fold } from "../src/fold.ts";
import { kindOf } from "../src/kind.ts";
import { openLibrary } from "../src/library.ts";
import type { SongFile } from "../src/types.ts";
import { buttonLanguages } from "../src/words.ts";

const data = path.join(import.meta.dirname, "../public/data");
const { version } = JSON.parse(readFileSync(path.join(data, "version.json"), "utf8")) as { version: string };
const lib = await openLibrary(JSON.parse(readFileSync(path.join(data, version, "songs.json"), "utf8")) as SongFile);
/** As the search box does it */
const kind = (text: string) => {
  const rows = lib.index.find(text, 5);
  return kindOf(text, buttonLanguages(lib), lib.places.singers, rows.length > 0, rows.some((row) => lib.shop.base(row) === fold(text)));
};

describe("a search for a kind of song", () => {
  const all: [string, Partial<Wish>][] = [
    ["sad song 1990s film", { from: 1990, to: 1990 }], ["sad songs", {}], ["songs from the 90s", { from: 1990, to: 1990 }], ["90s", { from: 1990, to: 1990 }], ["90's hindi songs", { language: "hi", from: 1990, to: 1990 }],
    ["romantic tamil songs", { language: "ta" }], ["old hindi songs", { language: "hi" }], ["80s 90s bollywood hits", { language: "hi", from: 1980, to: 1990 }], ["2000s punjabi songs", { language: "pa", from: 2000, to: 2000 }],
    ["songs", {}], ["party songs", {}], ["nineties love songs", { from: 1990, to: 1990 }], ["1970 songs", { from: 1970, to: 1970 }], ["10s telugu songs", { language: "te", from: 2010, to: 2010 }],
    ["gaane", {}], ["purane gaane", {}], ["dard bhare gaane", {}], ["90 ke gaane", { from: 1990, to: 1990 }], ["80 ke dashak ke gane", { from: 1980, to: 1980 }], ["shaadi ke gaane", {}], ["पुराने गाने", {}], ["हिंदी गाने", { language: "hi" }], ["90s के गाने", { from: 1990, to: 1990 }],
    ["Arijit Singh sad songs", { singer: "Arijit Singh" }], ["a. r. rahman tamil songs 90s", { singer: "A. R. Rahman", language: "ta", from: 1990, to: 1990 }],
  ];
  it.each(all)("%s: the finder begins with what stands there", (text, wish) => {
    const asked = kind(text);
    expect(asked?.sure).toBe(true);
    expect(asked?.to).toBe(finderPage({ ...NOTHING, ...wish }));
    const { stranger, ...rest } = wishOf(lib, new URL(asked!.to, "https://x.test").search);
    expect([stranger, rest]).toEqual(["", { ...NOTHING, ...wish }]);
    expect(found(lib, rest).length).toBeGreaterThan(20);
  });
  it("says that the box knows no moods, and only then", () => {
    expect(kind("sad song 1990s film")).toMatchObject({ says: "This box finds songs, films and singers, but no moods. The song finder has more like this.", name: "Song finder: 1990s" });
    expect(kind("90s hindi songs")).toMatchObject({ says: "This box finds songs, films and singers by their names. The song finder has more like this.", name: "Song finder: Hindi, 1990s" });
    expect(kind("sad songs")).toMatchObject({ says: "This box finds songs, films and singers, but no moods. In the song finder you choose language, years and singer.", name: "Song finder" });
  });
  it("while somebody types it, nobody reads that we do not have this song", () => {
    for (const text of ["sad song 1990s film", "romantic songs from the 90s", "purane gaane", "hindi sad songs"]) for (let end = text.indexOf(" ") + 2; end <= text.length; end++) {
      const now = text.slice(0, end);
      expect([now, lib.index.find(now, 5).length > 0 || kind(now) !== null]).toEqual([now, true]);
    }
  });
  it("a song, a film or a singer stays one, and what is not there is still said", () => {
    for (const text of ["tum hi ho", "kesariya", "arijit singh", "love aaj kal", "ishq", "geet", "hindi medium", "new york nagaram", "dard e disco", "1920", "band baaja baaraat", "old monk", "chaiyya", "party all night", "pyaar", "xqzt", "a", "", "xqzt wvvk song"]) expect([text, kind(text)?.sure ?? false]).toEqual([text, false]);
    // They are called just like that
    for (const text of ["Sad Gaana", "Wedding Party", "Happy"]) expect([text, kind(text)?.sure ?? false]).toEqual([text, false]);
  });
  it("whatever somebody types, it stays quick", () => {
    const from = performance.now();
    for (let i = 0; i < 200; i++) kind(`sad ${"x ".repeat(40)}songs ${i}`);
    expect(performance.now() - from).toBeLessThan(3000);
  });
});
