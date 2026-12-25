// "Ask for a song": the search in the browser. The real list of songs, and the files that the build puts beside it.
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { shown } from "../src/ask/check.ts";
import { Meaning, vectorOf } from "../src/ask/meaning.ts";
import { cleanPlan, EMPTY, MOODS, type Plan } from "../src/ask/shapes.ts";
import { type Found, type MoodFile, openWords, Tools, type Want } from "../src/ask/tools.ts";
import { best, joined, Words } from "../src/ask/words.ts";
import { type Library, openLibrary } from "../src/library.ts";
import type { NextFile, SongFile } from "../src/types.ts";

const root = path.join(import.meta.dirname, "../.."), json = (file: string) => JSON.parse(readFileSync(path.join(root, file), "utf8"));
const version = (json("site/public/data/version.json") as { version: string }).version;
const vectors = () => { const b = readFileSync(path.join(root, `ask/${version}/vectors-256-1.bin`)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer; };
let lib: Library, tools: Tools;

beforeAll(async () => {
  lib = await openLibrary(json(`site/public/data/${version}/songs.json`) as SongFile);
  const next = async (rows: number[]) => {
    for (const row of rows) {
      const { id } = lib.shop.song(row), list = (json(`site/public/data/${version}/next/${id % 256}.json`) as NextFile)[String(id)];
      if (list) lib.shop.next.set(row, list);
    }
  };
  tools = new Tools(lib, json(`ask/${version}/moods.json`) as MoodFile, await openWords(lib), new Meaning(vectors()), next);
}, 60_000);

const ask = async (plan: Partial<Plan>, near: number[] = []): Promise<{ want: Want; found: Found }> => {
  const want = tools.understand({ ...EMPTY, ...plan }, near);
  return { want, found: await tools.find(want, null) };
};
const five = async (plan: Partial<Plan>) => { const { want, found } = await ask(plan); return shown(tools, want, found, []); };
const singersOf = (row: number) => lib.shop.song(row).singers.map((k) => lib.places.singers[k]);
const title = (row: number) => (row < 0 ? "" : lib.shop.song(row).title);

describe("what real models get wrong, seen in the contest", () => {
  it("whoever is unwanted is not wanted too", () => {
    const p = cleanPlan({ kind: "songs", singers: ["Kishore Kumar", "Asha Bhosle"], notSingers: ["kishore kumar"], films: ["Rockstar"], notFilms: ["Rockstar"], from: 1970, to: 1979 });
    expect([p?.singers, p?.notSingers, p?.films, p?.notFilms]).toEqual([["Asha Bhosle"], ["kishore kumar"], [], ["Rockstar"]]);
  });

  it("a name that a model wrote down as a song and as a film is what we have it as", () => {
    const film = tools.understand({ ...EMPTY, films: ["Zindagi Na Milegi Dobara"], like: "Zindagi Na Milegi Dobara", same: ["film"] });
    expect([film.missing, film.like, film.films?.size]).toEqual([[], -1, 1]);
    const song = tools.understand({ ...EMPTY, films: ["Malare"], like: "Malare", same: ["film"] });
    expect([song.missing, title(song.like)]).toEqual([[], "Malare"]);
    expect(song.films?.size).toBe(1);
    expect(tools.understand({ ...EMPTY, films: ["The Seventh Umbrella"], like: "The Seventh Umbrella" }).missing).toEqual(["The Seventh Umbrella", "The Seventh Umbrella"]);
    expect(tools.understand({ ...EMPTY, films: ["The Seventh Umbrella"], like: "Malare" }).missing).toEqual(["The Seventh Umbrella"]);
  });
});

describe("word search", () => {
  it("gives the same points as the search that was compared, engine/assistant/words.py", () => {
    const { songs, asks } = json("check/ask-words.json") as { songs: { title: string; film: string; names: string[] }[]; asks: { asked: string; points: [number, number][] }[] };
    const words = new Words();
    for (const s of songs) words.add(s);
    words.finish();
    for (const { asked, points } of asks) {
      const got = words.find(asked);
      expect([...got.keys()].sort((a, b) => a - b), asked).toEqual(points.map(([row]) => row));
      for (const [row, n] of points) expect(got.get(row), asked).toBeCloseTo(n, 6);
    }
  });

  it("joins lists by place", () => {
    expect(best(joined([[[7, 3], 1], [[3, 9], 1], [[7], 0.5]]))).toEqual([3, 7, 9]);
  });
});

describe("search by meaning", () => {
  const file = (bits: number[]) => {
    const text = new TextEncoder().encode('{"cloudflare":"m","data":"v"}   '), out = new Uint8Array(24 + text.length + bits.length), head = new DataView(out.buffer);
    head.setUint32(0, 0x534e4456);
    [1, 1, bits.length, 8, text.length].forEach((n, i) => head.setUint32(4 + 4 * i, n, true));
    out.set(text, 24);
    out.set(bits, 24 + text.length);
    return out.buffer;
  };

  it("adds a number of the wish where the bit is 1 and takes it away where it is 0, highest bit first", () => {
    const m = new Meaning(file([0b10000000, 0b11111111, 0]));
    expect([m.model, m.data, m.songs]).toEqual(["m", "v", 3]);
    expect([...m.near([5, 1, 1, 1, 1, 1, 1, 1])]).toEqual([-2, 12, -12]);
    expect([...m.of(0)]).toEqual([1, -1, -1, -1, -1, -1, -1, -1]);
    expect([m.alike(1, 1), m.alike(1, 2), m.alike(0, 2)]).toEqual([1, 0, 0.875]);
  });

  it("refuses files and vectors of another form", () => {
    expect(() => new Meaning(new ArrayBuffer(10))).toThrow();
    expect(() => new Meaning(file([1, 2]).slice(0, -1))).toThrow();
    expect(vectorOf("AAAA")).toBeNull();
    expect(vectorOf(btoa(String.fromCharCode(...new Array<number>(256).fill(255))))?.[7]).toBe(-1);
  });

  it("belongs to our songs, and knows a song by itself", () => {
    const m = tools.meaning;
    expect([m?.data, m?.songs]).toEqual([version, lib.file.songs.length]);
    const near = [...(m?.near(m.of(12)) ?? [])];
    expect(near.indexOf(Math.max(...near))).toBe(12);
  });
});

it("the moods of a plan are those that passed their test", () => {
  expect((json(`ask/${version}/moods.json`) as MoodFile).tags).toEqual([...MOODS]);
});

describe("names", () => {
  it.each([["Arijit Singh", "Arijit Singh"], ["arijit", "Arijit Singh"], ["shreya ghosal", "Shreya Ghoshal"], ["श्रेया घोषाल", "Shreya Ghoshal"], ["A R Rahman", "A. R. Rahman"], ["RD Burman", "Rahul Dev Burman"], ["R. D. Burman", "Rahul Dev Burman"]])("%s is %s", (asked, name) => {
    expect(tools.names.singer(asked).map((k) => lib.places.singers[k])).toContain(name);
  });

  it("knows songs by other spellings, by their first line, and by their singer", () => {
    expect(title(tools.names.song("Kesaria"))).toBe("Kesariya");
    expect(title(tools.names.song("tumhi ho"))).toBe("Tum Hi Ho");
    expect(title(tools.names.song("Lag Ja Gale"))).toMatch(/^Lag Ja Gale/);
    expect(singersOf(tools.names.song("Chura Liya Hai Tumne"))).toContain("Asha Bhosle");
  });

  it("does not guess", () => {
    expect(tools.names.song("Moonlight Over Patiala")).toBe(-1);
    expect(tools.names.song("x")).toBe(-1);
    expect([tools.names.singer("Ranveer Dusky"), tools.names.film("The Seventh Umbrella"), tools.names.singer("")]).toEqual([[], [], []]);
    expect(tools.understand({ ...EMPTY, singers: ["Arijit Singh", "Ranveer Dusky"], notSingers: ["Nobody Atall"] }).missing).toEqual(["Ranveer Dusky"]);
  });
});

describe("filters", () => {
  it("every song shown fits: language, years, singer, not that film", async () => {
    const songs = await five({ singers: ["Mohit Chauhan"], languages: ["hi"], from: 2010, to: 2015, notFilms: ["Rockstar"] });
    expect(songs).toHaveLength(5);
    for (const { row, unsure } of songs) {
      const s = lib.shop.song(row);
      expect(singersOf(row)).toContain("Mohit Chauhan");
      expect([s.language, s.year >= 2010 && s.year <= 2015, lib.places.films[s.film] === "Rockstar", unsure]).toEqual(["hi", true, false, []]);
    }
  });

  it("a song without a known composer is not shown as sure, and only if there are hardly others", async () => {
    const { want, found } = await ask({ composers: ["Ilaiyaraaja"] });
    expect(found.sure).toBeGreaterThan(50);
    expect(found.open).toBeGreaterThan(1000);
    for (const { row, unsure } of shown(tools, want, found, [])) expect([singersOf(row).includes("Ilaiyaraaja"), unsure]).toEqual([true, []]);
  });

  it("says for which songs the mood is not known", async () => {
    const { found } = await ask({ moods: ["rain"], languages: ["hi"], taste: true });
    expect(found.sure).toBeGreaterThan(20);
    for (const row of found.rows.slice(0, 5)) expect(tools.moods(row)).toContain("rain");
    const open = found.rows.filter((row) => found.doubt.get(row)?.includes("mood"));
    expect(open.length).toBeGreaterThan(0);
    for (const row of open) expect(tools.moods(row)).toEqual([]);
  });

  it("follows one more step: same film, same singer, same composer, same year", async () => {
    const film = await five({ like: "Tum Hi Ho", same: ["film"] });
    for (const { row } of film) expect([lib.places.films[lib.shop.song(row).film], title(row) === "Tum Hi Ho"]).toEqual(["Aashiqui 2", false]);
    for (const { row } of await five({ like: "Naatu Naatu", same: ["composer"], languages: ["te"] })) expect(singersOf(row)).toContain("M. M. Keeravani");
    for (const { row } of await five({ like: "Tum Hi Ho", same: ["year"], languages: ["ta"] })) expect(lib.shop.song(row).year).toBe(2013);
  });

  it("international songs and remixes come only when asked for", async () => {
    const plain = await ask({ from: 2015 }), world = await ask({ from: 2015, languages: ["wo"] });
    expect(plain.found.rows.some((row) => lib.shop.song(row).language === "wo" || /remix/i.test(title(row)))).toBe(false);
    expect(world.found.rows.slice(0, 5).every((row) => lib.shop.song(row).language === "wo")).toBe(true);
  });

  it("nothing fits, so nothing is shown", async () => {
    expect(await five({ singers: ["Arijit Singh"], from: 1970, to: 1979 })).toEqual([]);
  });

  it("the music graph has its place: its songs count, and its refusal is passed on", async () => {
    const make = (graph: ConstructorParameters<typeof Tools>[5]) => new Tools(lib, json(`ask/${version}/moods.json`) as MoodFile, new Words().finish(), null, async () => {}, graph, new Set(["graph"]));
    const plan = { ...EMPTY, steps: [{ from: "film", is: "Rockstar" }, { to: "songs" }] };
    const some = make(async (steps) => { expect(steps).toEqual(plan.steps); return { rows: [40, 7, 12] }; });
    expect((await some.find(some.understand(plan), null)).rows).toEqual([7, 12, 40]);
    const none = make(async () => ({ say: 'No film here is called "X".' }));
    expect(await none.find(none.understand(plan), null)).toMatchObject({ rows: [], say: 'No film here is called "X".' });
  });
});

describe("the checker", () => {
  it("lets no song through that was not in the list, was shown before or stands twice", async () => {
    const { want, found } = await ask({ languages: ["hi"], moods: ["sad"], taste: true }), [a = 0, b = 0, c = 0] = found.rows;
    const odd = [999_999, -1, 14_000, b, b, a];
    const songs = shown(tools, want, found, odd, new Set([c])).map((s) => s.row);
    expect(songs.slice(0, 2)).toEqual([b, a]);
    expect(songs).toHaveLength(5);
    expect(songs).not.toContain(c);
    expect(songs.every((row) => found.rows.includes(row))).toBe(true);
  });

  it("checks the facts again, whatever the search has said", async () => {
    const { want, found } = await ask({ languages: ["ta"] }), hindi = lib.file.songs.findIndex((s) => s[5] === "hi");
    expect(shown(tools, want, { ...found, rows: [hindi, ...found.rows] }, [hindi]).map((s) => s.row)).not.toContain(hindi);
  });

  it("gives every song a true reason", async () => {
    const wishes: Partial<Plan>[] = [{ like: "Kesariya", taste: true }, { moods: ["party"], languages: ["pa"] }, { singers: ["KK"], composers: ["Pritam"] }, { notLanguages: ["hi"] }, { known: "less", singers: ["Prateek Kuhad"] }, { title: "Kesariya" }];
    for (const plan of wishes) {
      const { want, found } = await ask(plan);
      for (const { row, reasons } of shown(tools, want, found, [])) {
        expect(reasons.length, title(row)).toBeGreaterThan(0);
        for (const r of reasons) {
          if (r.is === "singers" || r.is === "composer") expect(singersOf(row)).toContain(r.of);
          if (r.is === "mood") expect(tools.moods(row)).toContain(r.of);
          if (r.is === "language") expect(lib.shop.song(row).language).toBe(r.of);
          if (r.is === "often played with") expect(lib.shop.next.get(lib.shop.rowOf.get(r.of) ?? -1)?.some(([x, , why]) => x === row && why === 0)).toBe(true);
        }
      }
    }
  });
});

describe("a plan from outside", () => {
  it("keeps what is right and leaves out the rest", () => {
    expect(cleanPlan({ kind: "songs", speech: "klingon", languages: ["hi", "xx", 3], from: 2005, to: 1990, moods: "sad", singers: ["  Lata\n Mangeshkar ", 7, "", "a", "b", "c", "d"], known: "most", clean: "yes", evil: 1, same: ["film"], words: "<b>maa</b>" }))
      .toEqual({ ...EMPTY, languages: ["hi"], from: 1990, to: 2005, moods: ["sad"], singers: ["Lata Mangeshkar", "a", "b", "c"], words: "b maa /b" });
  });

  it("is unclear without a hint, whatever the model says, and clear with one", () => {
    expect(cleanPlan({ kind: "songs" })?.kind).toBe("unclear");
    expect(cleanPlan({ kind: "unclear", moods: ["rain"] })?.kind).toBe("songs");
    expect(cleanPlan({ kind: "other", moods: ["rain"] })?.kind).toBe("other");
    expect([cleanPlan(null), cleanPlan("songs"), cleanPlan([])]).toEqual([null, null, null]);
  });

  it("cuts what is too long", () => {
    const plan = cleanPlan({ singers: ["x".repeat(5000)], from: 1e9, steps: Array.from({ length: 50 }, () => ({ from: "film", is: "y".repeat(999), deep: { a: 1 } })) });
    expect([plan?.singers[0]?.length, plan?.from, plan?.steps.length, plan?.steps[0]]).toEqual([80, 0, 8, { from: "film", is: "y".repeat(120) }]);
  });
});
