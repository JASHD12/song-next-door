import { describe, expect, it } from "vitest";
import { fold } from "../src/fold.ts";
import { type Facts, answer, buttonLanguages, factsOf, nextFacts, nothingFound, shortFacts } from "../src/words.ts";
import { openLibrary } from "../src/library.ts";
import { FILE, ROW, small } from "./small.ts";

describe("what the page says about a song", async () => {
  const lib = await small();
  it("says film only when it is sure, and leaves out what it does not know", () => {
    expect(factsOf(lib, ROW.first)).toEqual({ title: "First Song", film: "Big Film", filmKind: "Film", singers: ["Asha", "Music Man"], year: "2001", language: "Hindi", explicit: false });
    expect(factsOf(lib, ROW.sameAlbum)).toMatchObject({ film: "Small Album", filmKind: "Album", explicit: true });
    expect(factsOf(lib, ROW.lonely)).toEqual({ title: "Lonely Song", film: "", filmKind: "Album", singers: [], year: "", language: "", explicit: false });
  });
  it("puts film or album, main singer and year under a title", () => {
    expect(shortFacts(factsOf(lib, ROW.first))).toEqual(["Big Film", "Asha", "2001"]);
    expect(shortFacts(factsOf(lib, ROW.otherSinger))).toEqual(["Chand", "2010"]);
    expect(shortFacts(factsOf(lib, ROW.lonely))).toEqual([]);
  });
  it("leaves out an album that is only named after its song, but never a film", () => {
    const facts = factsOf(lib, ROW.first);
    expect(shortFacts({ ...facts, film: "First Song", filmKind: "Album" })).toEqual(["Asha", "2001"]);
    expect(shortFacts({ ...facts, film: "First Song" })).toEqual(["First Song", "Asha", "2001"]);
  });
  it("names on a card what it shares with the song on screen, once, and another language", () => {
    const [first, sameFilm, tamil, lonely] = [ROW.first, ROW.sameFilm, ROW.tamil, ROW.lonely].map((row) => factsOf(lib, row)) as [Facts, Facts, Facts, Facts];
    expect(nextFacts(sameFilm, first, "Often played with First Song")).toEqual(["Same film: Big Film", "Bela", "2001"]);
    expect(nextFacts(sameFilm, first, "Same film: Big Film")).toEqual(["Bela", "2001"]);
    expect(nextFacts(sameFilm, tamil, "")).toEqual(["Big Film", "Bela", "2001", "Hindi"]);
    expect(nextFacts(tamil, first, "")).toEqual(["Chand", "2012", "Tamil"]);
    expect(nextFacts(lonely, first, "")).toEqual([]);
  });
  it("answers a tap on Like or Skip with what it does", () => {
    expect(answer("liked", factsOf(lib, ROW.first))).toBe("More like this next.");
    expect(answer("skipped", factsOf(lib, ROW.first))).toBe("Less of Asha and Big Film next.");
    expect(answer("skipped", factsOf(lib, ROW.otherSinger))).toBe("Less of Chand next.");
    expect(answer("skipped", factsOf(lib, ROW.lonely))).toBe("It will not come again.");
  });
  it("has a button for each language with enough songs, never for Other", () => {
    expect(buttonLanguages(lib, 1)).toEqual([["hi", "Hindi"], ["ta", "Tamil"]]);
    expect(buttonLanguages(lib, 2)).toEqual([["hi", "Hindi"]]);
    expect(buttonLanguages(lib)).toEqual([]);
  });
  it("has no button for a language that nobody has judged", async () => {
    const gujarati = structuredClone(FILE);
    gujarati.languages["gu"] = "Gujarati";
    for (const s of gujarati.songs) if (s[5] === "ta") s[5] = "gu";
    expect(buttonLanguages(await openLibrary(gujarati), 1)).toEqual([["hi", "Hindi"]]);
  });
  it("has no button for a language without a single song", () => {
    lib.file.languages["or"] = "Odia";
    expect(buttonLanguages(lib, 1).map(([code]) => code)).toEqual(["hi", "ta"]);
  });
});

describe("a search that finds nothing", () => {
  const says = (text: string) => nothingFound(text, fold(text));
  const sorry = "We don't have this song yet. Try the film or singer.";
  it("needs two letters, also after folding", () => {
    for (const text of ["", " ", "x", "aa", "ee", "क", "a!"]) expect(says(text), text).toBe("");
    for (const text of ["xq", "xqzt", "क्षत्र", "12"]) expect(says(text), text).toBe(sorry);
  });
  it("tells people who type other letters what works", () => {
    for (const text of ["காதல்", "ਦਿਲ", "دل", "xq காதல்"]) expect(says(text), text).toBe(`${sorry} Search works with English and Hindi letters.`);
  });
});
