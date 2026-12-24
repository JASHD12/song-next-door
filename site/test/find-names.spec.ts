// Films and singers for the search box, with made-up names
import { describe, expect, it } from "vitest";
import { asked, findList, LONGEST } from "../src/address.ts";
import { findNames, inOrder, learnNames, nameFacts, nameList, typedPart } from "../src/find-names.ts";
import { addChart, type Library, openLibrary } from "../src/library.ts";
import type { SongFile, SongRow } from "../src/types.ts";

const FILMS: SongFile["films"] = [["Dil Ka Rishta", 1], ["Dil", 1], ["Dilbar", 0], ["Dil Pagal", 1], ["Raat", 1], ["Akela", 0], ["Akela", 1], ["Don", 1], ["Don", 1], ["The Best of Meera", 0]];
const SINGERS = ["Meera Testshekhar", "KK", "Kabir Test", "Kiran", "Music Man", "Mira Testshekar", "S. Preeti"];
const songs = (n: number, title: string, film: number, singers: number[], year = 2001, language = "hi"): [string, number, number[], number, string][] => Array.from({ length: n }, (_, i) => [`${title} ${i}`, film, singers, year, language]);
/** The best known first */
const SONGS = [
  ...songs(3, "Rishta", 0, [0, 4]), ...songs(1, "Heart", 1, [2]), ...songs(2, "Bar", 2, [2]), ...songs(5, "Pagal", 3, [3]),
  ["Raat", 4, [1], 2001, "hi"], ["Akela", 5, [1], 2001, "hi"], ["Akela", 6, [1], 2001, "hi"],
  ...songs(2, "Old", 7, [6], 1978), ...songs(4, "New", 8, [6], 2006, "ta"), ...songs(1, "Eighties", 9, [0], 1985), ...songs(1, "Nineties", 9, [0], 1995), ...songs(1, "Alone", -1, [5]),
] as [string, number, number[], number, string][];
const file: SongFile = {
  version: "0123456789", made: "2026-12-23", languages: { hi: "Hindi", ta: "Tamil" }, films: FILMS, singers: SINGERS, music: [4],
  songs: SONGS.map(([title, film, singers, year, language], i): SongRow => [100 + i, title, film, singers, year, language, 0]),
};
const open = (): Promise<Library> => openLibrary(structuredClone(file));

describe("films and singers", async () => {
  const lib = await open();
  const films = (text: string) => findNames(lib, text).films.map(({ name, of }) => `${name} ${of}`);
  const singers = (text: string) => findNames(lib, text).singers.map(({ name }) => name);

  it("found by the beginning of every word, in every spelling, most songs first", () => {
    expect(singers("test")).toEqual(["Meera Testshekhar", "Kabir Test"]); // and not "Mira Testshekar", who is the first one in another spelling
    expect(singers("MIRA")).toEqual(["Meera Testshekhar"]);
    expect(singers("मीरा")).toEqual(["Meera Testshekhar"]);
    expect(singers("ki")).toEqual(["Kiran"]);
    expect(films("rishta")).toEqual(["Dil Ka Rishta 100"]);
    expect(films("ishta")).toEqual([]);
  });
  it("three at most, and a name that was typed to its end is not lost among them", () => {
    expect(films("dil")).toEqual(["Dil 103", "Dil Pagal 106", "Dil Ka Rishta 100"]);
    expect(films("dilb")).toEqual(["Dilbar 104"]);
  });
  it("two letters at least, and KK is two, although search makes one of them", () => {
    for (const nothing of ["", " ", "k", "d!", "!?", "xqzt"]) expect(findNames(lib, nothing), nothing).toEqual({ films: [], singers: [] });
    expect(singers("kk")).toEqual(["KK"]);
  });
  it("an album that is named after its only song says nothing new. A film does", () => {
    expect(films("raat")).toEqual(["Raat 111"]);
    expect(films("akela")).toEqual(["Akela 113"]);
  });
  it("each says what it is, and films with the same name are told apart", () => {
    const said = (text: string) => inOrder(findNames(lib, text)).map((name) => [name.name, ...nameFacts(name)].join(" · "));
    expect(said("don")).toEqual(["Don · Film · 2006 · Tamil · 4 songs", "Don · Film · 1978 · Hindi · 2 songs"]);
    expect(said("dilbar")).toEqual(["Dilbar · Album · 2001 · 2 songs"]);
    expect(said("raat")).toEqual(["Raat · Film · 2001 · 1 song"]);
    expect(said("music")).toEqual(["Music Man · Composer · 3 songs"]);
    expect(said("kiran")).toEqual(["Kiran · Singer · 5 songs"]);
    expect(said("best of")).toEqual(["The Best of Meera · Album · 2 songs"]); // from many years
  });
  it("each leads to its own songs", () => {
    const [don] = findNames(lib, "don").films;
    const [kk] = findNames(lib, "kk").singers;
    expect(don && nameList(don)).toBe("/?film=Don&of=116");
    expect(kk && nameList(kk)).toBe("/?singer=KK");
  });
  it("a singer whose name is spelled a little differently, but not while a song or a film is called like that", () => {
    expect(singers("kirn")).toEqual([]); // too short to say
    expect(singers("meeru testshekar")).toEqual(["Meera Testshekhar"]);
    expect(singers("kabeer tast")).toEqual(["Kabir Test"]);
    expect(findNames(lib, "kabeer tast", [0]).singers).toHaveLength(1);
    expect(films("dil pagall")).toEqual(["Dil Pagal 106"]);
    expect(films("dil pugal")).toEqual(["Dil Pagal 106"]);
    expect(findNames(lib, "pagul", [6]).films).toEqual([]);
    expect(findNames(lib, "eightees").films).toEqual([]);
  });
});

it("reads the names in pieces, and those of the chart when they come", async () => {
  const lib = await open();
  expect([learnNames(lib, 20), learnNames(lib, 20), learnNames(lib, 20)]).toEqual([false, true, true]);
  expect(findNames(lib, "naya").singers).toEqual([]);
  addChart(lib, [{ id: 9001, title: "Fresh", credit: "Naya Naam & Kiran", album: "Fresh - Single", year: 2026, genre: "Bollywood", explicit: false }]);
  expect(learnNames(lib, 0)).toBe(false);
  expect(findNames(lib, "naya").singers).toEqual([{ kind: "Singer", name: "Naya Naam", songs: 1 }]);
  expect(findNames(lib, "kiran").singers).toEqual([{ kind: "Singer", name: "Kiran", songs: 6 }]);
});

it("marks the piece of a name that was typed", () => {
  const marked = (name: string, text: string) => typedPart(name, text).join("|");
  expect(marked("Arijit Singh", "arij")).toBe("|Arij|it Singh");
  expect(marked("Arijit Singh", "sin")).toBe("Arijit |Sin|gh");
  expect(marked("Arijit Singh", "arijit s")).toBe("|Arijit S|ingh");
  expect(marked("Arijit Singh", "अरि")).toBe("|Ari|jit Singh");
  expect(marked("Shaan", "sa")).toBe("|Shaa|n");
  expect(marked("Émile", "emi")).toBe("|Émi|le"); // other letters than English ones have patterns of their own
  expect(marked("अरिजीत Singh", "sin")).toBe("अरिजीत |Sin|gh");
  expect(marked("S. Preeti", "priti")).toBe("S. |Preeti|");
  expect(marked("A. R. Rahman", "rahman")).toBe("A. R. |Rahman|");
  expect(marked("Legends - (Mohd. Rafi)", "mohd rafi")).toBe("Legends - (|Mohd. Rafi|)");
  expect(marked("Arijit Singh", "arjeet")).toBe("Arijit Singh||");
  expect(marked("<b>Bold</b>", "bold")).toBe("<b>|Bold|</b>");
  expect(marked("Anything", "")).toBe("Anything||");
});

it("the address of everything that a search finds", () => {
  const at = (address: string) => asked(new URL(address, "https://song.example"));
  expect(findList(" tum hi & ho ")).toBe("/?find=tum+hi+%26+ho");
  expect(at(findList("तुम ही हो"))).toEqual({ find: "तुम ही हो" });
  expect(at(`/?find=${"a".repeat(5000)}`)).toEqual({ find: "a".repeat(LONGEST) });
  expect(at("/?find=")).toBeNull();
});
