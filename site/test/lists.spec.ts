// The lists beside those of address.spec.ts: decades, Apple's chart, and the line under the title of a singer or a film.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { asked, bestList, languageList, singerList } from "../src/address.ts";
import { addChart, openLibrary } from "../src/library.ts";
import { chartRows, decadesOf, type List, listOf, spanOf, timesOf } from "../src/lists.ts";
import type { ChartSong, SongFile } from "../src/types.ts";

interface Made { title?: string; singers?: string[]; year: number; language?: string }
const LANGUAGES = { hi: "Hindi", ta: "Tamil", pa: "Punjabi", te: "Telugu", bn: "Bengali", ur: "Urdu", "": "Other" };

/** A made-up library, best known first. Whoever is not named sings only one song. */
function made(...songs: Made[]) {
  const singers = [...new Set(songs.flatMap((s) => s.singers ?? []))];
  const own = (i: number) => singers.push(`Singer of ${i}`) - 1;
  const rows = songs.map(({ title, singers: names, year, language = "hi" }, i): SongFile["songs"][number] =>
    [i + 1, title ?? `Song ${i}`, -1, names ? names.map((name) => singers.indexOf(name)) : [own(i)], year, language, 0]);
  return openLibrary({ version: "0123456789", made: "2026-12-24", languages: LANGUAGES, films: [], singers, music: [], songs: rows });
}
const times = (n: number, song: Made) => Array.from({ length: n }, () => song);
const from = (first: number, n: number): number[] => Array.from({ length: n }, (_, i) => first + i);
const list = (lib: Parameters<typeof listOf>[0], address: string) => listOf(lib, asked(new URL(address, "https://x.test")) as Parameters<typeof listOf>[1]);

describe("the best of a decade", () => {
  it("twenty songs of a language make a list, best known first, and a year that we do not know belongs to none", async () => {
    const lib = await made({ year: 2003 }, { year: 1999 }, ...times(19, { year: 1990 }), ...times(40, { year: 0 }), ...times(19, { year: 1985 }), ...times(25, { year: 1994, language: "ta" }));
    expect(decadesOf(lib, "hi")).toEqual([1990]);
    expect(list(lib, bestList("hi", 1990))).toMatchObject({ title: "Hindi songs of the 1990s", rows: from(1, 20) });
    expect(list(lib, bestList("ta", 1990))?.rows).toHaveLength(25);
    for (const decade of [0, 1980, 2000]) expect(list(lib, `/?best=hi-${String(decade).padStart(4, "0")}`), String(decade)).toBeNull();
  });
  it("no other address has one", async () => {
    const lib = await made(...times(30, { year: 1990 }), ...times(30, { year: 1990, language: "" }));
    for (const best of ["hi-1995", "hi-0", "hi", "1990", "-1990", "xx-1990", "ur-1990", "constructor-1990", "HI-1990", "hi-1990s"]) expect(list(lib, `/?best=${best}`), best).toBeNull();
    expect(decadesOf(lib, "")).toEqual([]);
  });
  it("leads to the decades beside it and to the language, which leads to all of them", async () => {
    const lib = await made(...times(20, { year: 2020 }), ...times(20, { year: 1975 }), ...times(5, { year: 1985 }), ...times(20, { year: 1995 }), ...times(20, { year: 2001, language: "ta" }), { year: 2001, language: "bn" });
    const near = (address: string) => list(lib, address)?.near?.map(({ text, to, turn }) => [text, to, turn]);
    const all = ["All Hindi songs", languageList("Hindi"), undefined];
    expect(near(bestList("hi", 1970))).toEqual([all, ["1990s", bestList("hi", 1990), "later"]]);
    expect(near(bestList("hi", 1990))).toEqual([["1970s", bestList("hi", 1970), "earlier"], all, ["2020s", bestList("hi", 2020), "later"]]);
    expect(near(bestList("hi", 2020))).toEqual([["1990s", bestList("hi", 1990), "earlier"], all]);
    expect(near(languageList("Hindi"))).toEqual([1970, 1990, 2020].map((decade) => [`${decade}s`, bestList("hi", decade), undefined]));
    expect(near(languageList("Tamil"))).toEqual([["2000s", bestList("ta", 2000), undefined]]);
    expect(list(lib, languageList("Bengali"))).toEqual({ title: "Bengali songs", rows: [85] });
  });
  it("a song that is much older than everything else by its singers has a wrong year, and belongs to none", async () => {
    const asha = [2001, 2004, 2008, 2012].map((year) => ({ year, singers: ["Asha"] }));
    const bela = [1961, 1964, 1966, 1968].map((year) => ({ year, singers: ["Bela"] }));
    const old = times(20, { year: 1960 });
    const rows = async (...songs: Made[]) => (await list(await made(...songs, ...old, ...asha, ...bela), bestList("hi", 1960)))?.rows.filter((row) => row < songs.length);
    expect(await rows({ year: 1963, singers: ["Asha"] }, { year: 1963, singers: ["Bela"] })).toEqual([1]);
    expect(await rows({ year: 1963, singers: ["Asha", "Bela"] }), "Bela was there").toEqual([0]);
    expect(await rows({ year: 1963, singers: ["Asha", "Somebody"] }), "of Somebody we know nothing").toEqual([]);
    expect(await rows({ year: 1963, singers: ["Somebody"] })).toEqual([0]);
    // Without one of the four others we know too little about Asha.
    expect((await list(await made({ year: 1963, singers: ["Asha"] }, ...old, ...asha.slice(1)), bestList("hi", 1960)))?.rows).toHaveLength(21);
    // Twelve years before the rest is much, eleven are not.
    const late = times(20, { year: 1990 });
    for (const [year, left] of [[1989, 20], [1990, 21]] as const) expect((await list(await made({ year, singers: ["Asha"] }, ...late, ...times(20, { year: 1980 }), ...asha), bestList("hi", year - (year % 10))))?.rows, String(year)).toHaveLength(left);
  });
  it("such a song does not make a decade", async () => {
    const songs = [...times(19, { year: 1960 }), { year: 1963, singers: ["Asha"] }, ...times(9, { year: 2010, singers: ["Asha"] })];
    expect(decadesOf(await made(...songs), "hi")).toEqual([]);
    expect(decadesOf(await made(...songs, { year: 1961 }), "hi")).toEqual([1960]);
  });
});

describe("back in time, on the start view", () => {
  it("the four languages with most songs that have more than one decade", async () => {
    const both = (n: number, language: string) => [...times(n, { year: 2020, language }), ...times(n, { year: 2010, language })];
    const lib = await made(...both(30, "hi"), ...both(26, "ta"), ...times(60, { year: 2020, language: "pa" }), ...both(24, "te"), ...both(22, "bn"), ...both(20, "ur"));
    expect(timesOf(lib)).toEqual([["hi", "Hindi"], ["ta", "Tamil"], ["te", "Telugu"], ["bn", "Bengali"]].map(([code, name]) => ({ code, name, decades: [2010, 2020] })));
  });
});

describe("lately on Apple's chart", () => {
  const song = (id: number, title: string, credit: string, more: Partial<ChartSong> = {}): ChartSong => ({ id, title, credit, album: `${title} - Single`, year: 2026, genre: "Bollywood", explicit: false, ...more });
  const shop = () => made({ title: "Old Song", singers: ["Asha"], year: 2024 }, { title: "Old Song (Remix)", singers: ["Asha"], year: 2024 }, { title: "Old Song", singers: ["Bela"], year: 2025 }, ...times(20, { year: 2020 }));

  it("the songs come in the order of the chart, those we had before too, under any number of Apple's, and each once", async () => {
    const lib = await shop();
    const chart = [
      song(900, "New Song", "Chand"), song(5, "Song 4", "Singer of 4"), song(901, "Old Song (From \"Big Film\")", "Dev, Asha"), song(902, "OLD SONG", "Bela"),
      song(5, "Song 4", "Singer of 4"), song(903, "Old Song", "Asha"), song(904, "Another New Song", "Asha"),
    ];
    const added = addChart(lib, chart);
    expect(added).toEqual([23, 24]);
    expect(chartRows(lib, chart)).toEqual([23, 4, 0, 2, 24]);
    expect(chartRows(lib, chart), "twice is no harm").toEqual([23, 4, 0, 2, 24]);
  });
  it("a remix on the chart is not the song itself, and a song that somebody else sings is another one", async () => {
    const lib = await shop();
    const chart = [song(900, "Old Song (Lofi)", "Asha"), song(901, "Old Song - Remix", "Asha"), song(902, "Song 4", "Somebody Else")];
    expect(addChart(lib, chart)).toEqual([23]);
    expect(chartRows(lib, chart)).toEqual([1, 23]);
  });
  it("is a list with an order of its own, and none while our server knows no songs", async () => {
    const lib = await shop();
    expect(listOf(lib, { chart: true })).toBeNull();
    expect(listOf(lib, { chart: true }, chartRows(lib, []))).toBeNull();
    expect(listOf(lib, { chart: true }, [3, 1])).toMatchObject({ title: "Lately on Apple's India chart", rows: [3, 1], order: "the latest chart first" });
  });
  it("its new songs stand at the end of their language and decade, but make no decade", async () => {
    const lib = await shop();
    const before = decadesOf(lib, "hi");
    const rows = addChart(lib, [song(900, "New Song", "Chand"), ...from(910, 25).map((id) => song(id, `Tamil Song ${id}`, "Dev", { genre: "Tamil" }))]);
    expect(list(lib, bestList("hi", 2020))?.rows).toEqual([...from(0, 23), rows[0]]);
    expect([decadesOf(lib, "hi"), decadesOf(lib, "ta")]).toEqual([before, []]);
  });
});

describe("from when to when, and in which languages", () => {
  const names: Record<string, string> = { ...LANGUAGES, "": "", cl: "Classical" };
  const span = (...songs: [years: number[], language?: string][]) => spanOf(songs.flatMap(([years, language = "hi"]) => years.map((year) => ({ year, language }))), (code) => names[code] ?? "");
  it("says what holds for every song", () => {
    expect(span([from(2001, 6)])).toBe("Mostly from 2001 to 2005, in Hindi");
    expect(span([[2001, 2001, 2001, 2007, 2007, 2007]])).toBe("From 2001 to 2007, in Hindi");
    expect(span([[2013, 2013, 2013, 2013, 2013]])).toBe("All from 2013, in Hindi");
    expect(span([[2013, 2013, 2013]], [[2013, 2013], "ta"])).toBe("All from 2013, in Hindi and Tamil");
    expect(span([[2013, 2013]], [[2013, 2013, 2013], "ta"], [[2013, 2013], "bn"])).toBe("All from 2013, in Tamil, Hindi and Bengali");
  });
  it("one old song, one wrong year or one song in another language does not count", () => {
    expect(span([[1957, 2005, 2008, 2009, 2011]])).toBe("Mostly from 2005 to 2011, in Hindi");
    expect(span([[1957, 2013, 2013, 2013, 2013]])).toBe("Mostly from 2013, in Hindi");
    expect(span([[2013, 2013, 2013, 2013]], [[2013], "ta"])).toBe("Mostly from 2013, in Hindi");
  });
  it("does not claim what it does not know", () => {
    expect(span([[2013, 2013, 2013, 0, 0]])).toBe("In Hindi");
    expect(span([[2013, 2013, 2013, 2013, 0]])).toBe("Mostly from 2013, in Hindi");
    expect(span([[2013, 2013, 2013]], [[2013, 2013], ""])).toBe("All from 2013");
    expect(span([[2013, 2013, 2013]], [[2013, 2013], "cl"])).toBe("All from 2013");
    expect(span([[0, 0, 0, 2013, 2014], ""])).toBe("");
  });
  it("is not there for a few songs, which say it themselves", () => {
    expect(span([[2013, 2013, 2013, 2013]])).toBe("");
    expect(span()).toBe("");
  });
  it("stands on the lists of singers and films only", async () => {
    const lib = await made(...times(25, { year: 2013, singers: ["Asha"] }));
    expect(list(lib, singerList("Asha"))).toEqual({ title: "Songs by Asha", rows: from(0, 25), about: "All from 2013, in Hindi" });
    for (const address of [languageList("Hindi"), bestList("hi", 2010)]) expect(list(lib, address)).not.toHaveProperty("about");
  });
});

describe("with all our songs", async () => {
  const data = new URL("../public/data/", import.meta.url);
  const version = readdirSync(data).find((name) => !name.includes("."));
  const file = JSON.parse(readFileSync(new URL(`${version}/songs.json`, data), "utf8")) as SongFile;
  const lib = await openLibrary(file);
  const lists = (addresses: string[]) => addresses.map((address): [string, List | null] => [address, list(lib, address)]);

  it("each link from list to list leads to one, and each decade is in the right order", () => {
    const languages = lists(Object.entries(file.languages).filter(([code]) => code).map(([, name]) => languageList(name))).filter(([, found]) => found);
    const decades = lists(languages.flatMap(([, found]) => found?.near?.map(({ to }) => to) ?? []));
    expect(decades.length).toBeGreaterThan(25);
    for (const [address, found] of decades) {
      expect(found?.rows.length, address).toBeGreaterThanOrEqual(20);
      expect(found?.rows, address).toEqual([...(found?.rows ?? [])].sort((a, b) => a - b));
      for (const [to, other] of lists(found?.near?.map(({ to }) => to) ?? [])) expect(other, `${address} to ${to}`).not.toBeNull();
    }
  });
  it("hardly one song in a hundred is missing in its decade because its year can't be right", () => {
    let [all, missing] = [0, 0];
    for (const code of Object.keys(file.languages)) for (const decade of decadesOf(lib, code)) {
      const songs = file.songs.filter(([, , , , year, language]) => language === code && year >= decade && year < decade + 10).length;
      all += songs;
      missing += songs - (list(lib, bestList(code, decade))?.rows.length ?? 0);
    }
    expect(all).toBeGreaterThan(file.songs.length * 0.9);
    expect(missing).toBeLessThan(all / 100);
  });
});
