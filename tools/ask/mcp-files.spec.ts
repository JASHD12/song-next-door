// The files behind /mcp and /a2a, made from the real songs: the same search as on the page, no fact that the open facts do not have, no reason that is not true.
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import type { GraphFile } from "../../site/src/ask/graph-file.ts";
import { Index } from "../../site/src/search.ts";
import type { NextFile, SongFile } from "../../site/src/types.ts";
import { MOST, Search, Ways } from "../../worker/src/mcp/pack.ts";
import type { Fact } from "../../worker/src/mcp/songs.ts";
import { clean, factsIn, make, mcpFiles, NEXT, putMcpFiles } from "./mcp-files.ts";

const root = path.join(import.meta.dirname, "../.."), json = <T>(file: string) => JSON.parse(readFileSync(path.join(root, file), "utf8")) as T;
const { version } = json<{ version: string }>("site/public/data/version.json");
const data = path.join(root, "site/public/data", version), ask = path.join(root, "ask", version);
const file = json<SongFile>(`site/public/data/${version}/songs.json`), { texts } = json<{ texts: string[] }>(`ask/${version}/texts.json`), graph = json<GraphFile>(`ask/${version}/graph.json`);
const made = make(data, ask);
const fact = (row: number): Fact => made.facts[row]!;
const lists = new Map<number, NextFile[string]>();
const list = (row: number) => {
  const id = file.songs[row]![0], shelf = id % 256;
  if (!lists.has(id)) for (const [key, all] of Object.entries(json<NextFile>(`site/public/data/${version}/next/${shelf}.json`))) lists.set(Number(key), all);
  return lists.get(id)!;
};
const buffer = (b: Uint8Array) => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer;
/** A line of the open facts without signs that nobody sees, but whole */
const line = (row: number) => texts[row]!.replace(/[\p{C}\p{Zl}\p{Zp}]+/gu, " ").replace(/\s+/g, " ").trim();
const inFolder = (use: (to: string) => void) => { const to = mkdtempSync(path.join(tmpdir(), "mcp-")); try { use(to); } finally { rmSync(to, { recursive: true }); } };
const build = (on: boolean, to: string) => {
  const plugin = mcpFiles(on, root) as unknown as { configResolved: (c: object) => void; closeBundle: () => void };
  plugin.configResolved({ root, build: { outDir: to } });
  plugin.closeBundle();
};

describe("the build", () => {
  it("puts nothing online while both doors are closed", () => inFolder((to) => { build(false, to); expect(readdirSync(to)).toEqual([]); }));
  it("puts small files beside the songs of the same version", () => inFolder((to) => {
    build(true, to);
    const folder = path.join(to, "data", version, "mcp");
    expect([readdirSync(folder).sort(), readdirSync(path.join(folder, "next")).length]).toEqual([["facts.bin", "next", "search.bin", "ways.bin"], 256]);
    expect([made.search.length < 1_000_000, made.ways.length < 600_000, statSync(path.join(folder, "facts.bin")).size < 1_500_000, Math.max(...made.next.map((f) => JSON.stringify(f).length)) < 25_000]).toEqual([true, true, true, true]);
  }), 30_000);
  it("refuses facts of other songs", () => inFolder((to) => { expect(() => putMcpFiles(data, path.join(root, "ask", version, "nowhere"), to)).toThrow(); }));
});

describe("facts", () => {
  it("are the open ones of every song, and nothing of the page's own list", () => {
    file.songs.forEach(([id], row) => {
      const [number, title, singers, film, year, language, ...rest] = fact(row), text = line(row);
      expect(number).toBe(id);
      expect(text.startsWith(title), text).toBe(true);
      if (singers.length < 120) expect(text, `${row}`).toContain(singers);
      if (year) expect(text).toContain(`From ${year}, `);
      if (language) expect(text).toContain(`${language} song`);
      if (film) expect(text.includes(`Song from the film ${film}`) || graph.films[graph.songs[row]![0]]?.[0] === film, `${row} ${film}`).toBe(true);
      expect(rest.every((page) => typeof page === "string" && page.startsWith("/song/") && page.endsWith(`-${id}`))).toBe(true);
    });
  });
  it("take a line apart, also with full stops in names", () => {
    expect(factsIn("Mr. X. Song from the film Dr. No. Sung by A. R. Rahman, KK. Music by M. M. Keeravani. Hindi song. From 1999, the 1990s. Moods: calm (relaxing).", "Mr. X")).toEqual({ title: "Mr. X", film: "Dr. No", singers: "A. R. Rahman, KK", music: "M. M. Keeravani", language: "Hindi", year: 1999 });
    expect(factsIn("Paaro.", "Other")).toEqual({ title: "Paaro", film: "", singers: "", music: "", language: "", year: 0 });
    expect(clean(`a\u202e\u0000b\n\nc${"x".repeat(200)}`)).toHaveLength(120);
    expect(clean("a\u202e\u0000b\n\nc")).toBe("a b c");
  });
});

it("the year of a newer film is not said of an old recording: assistant/years.py", () => {
  const { texts: late } = json<{ texts: number[] }>(`ask/${version}/undated.json`);
  expect(late.length).toBeGreaterThan(0);
  for (const row of late) { expect(texts[row]).toMatch(/\. From \d{4}, /); expect(fact(row)[4], fact(row)[1]).toBe(0); }
});

it("search finds the same songs in the same order as the search of the page", () => {
  const mine = new Search(buffer(made.search)), index = new Index();
  file.songs.forEach((_, row) => {
    const { singers, music } = factsIn(texts[row]!, file.songs[row]![1]);
    index.add({ title: fact(row)[1], film: fact(row)[3], singers: [singers, music].filter(Boolean).join(", ").split(", ") });
  });
  index.finish();
  const typed = ["kesariya", "tum hi ho", "तुम ही हो", "arijit singh", "tumhi ho arijit", "aa", "a", "", "!!", "99", "x", "lag ja gale se phir ye haseen raat", "sin sin sin sin sin", "love of my life queen", "dhurandhar title", "vaathi kaming", "zindgi"];
  for (let i = 0; i < 300; i++) { const row = (i * 7919) % file.songs.length, [, title, singers] = fact(row); typed.push(title, `${title} ${singers.split(" ")[0]}`, title.slice(0, 5), title.replace(/[aeiou]/, "")); }
  for (const text of typed) expect(mine.find(text.slice(0, 100), 10), text).toEqual(index.find(text.slice(0, 100), 10));
}, 60_000);

it("next songs: ten from the engine's own list, and every reason is true", () => {
  const seen = new Map<string, number>();
  for (const shelf of made.next) for (const [id, [row, next]] of Object.entries(shelf)) {
    const here = file.songs[row]!, moved = file.moved?.some(([old, now]) => old === Number(id) && now === here[0]);
    expect(Number(id) === here[0] || moved, id).toBe(true);
    expect(next.length).toBeLessThanOrEqual(NEXT);
    expect(new Set([row, ...next.map(([r]) => r)]).size).toBe(next.length + 1);
    for (const [to, why] of next) {
      const from = list(row).find(([r]) => r === to), [a, b] = [line(row), line(to)], said = why ?? "Often played with", told = (start: string) => said.slice(start.length);
      const kind = ["Often played with", "Same film: ", "Also by ", "Also with music by ", "Fans of ", "Popular international song", "Popular in ", "Also in ", "Also international", "Also from the ", "Only our guess"].find((k) => said.startsWith(k))!;
      seen.set(kind, (seen.get(kind) ?? 0) + 1);
      const good = {
        "Often played with": () => from?.[2] === 0,
        "Same film: ": () => from?.[2] === 1 && fact(row)[3] === told(kind) && fact(to)[3] === told(kind),
        "Also by ": () => from?.[2] === 2 && a.includes(told(kind)) && b.includes(told(kind)),
        "Also with music by ": () => from?.[2] === 2 && [a, b].every((t) => t.slice(t.indexOf("Music by ")).includes(told(kind))),
        "Fans of ": () => { const [, x = "", y = ""] = /^Fans of (.+) also play (.+)$/.exec(said) ?? []; return from?.[2] === 3 && x !== "" && a.includes(x) && b.includes(y); },
        "Popular international song": () => b.includes("International song"),
        "Popular in ": () => (!from || from[2] === 4) && b.includes(`${told(kind)} song`),
        "Also international": () => from?.[2] === 5 && a.includes("International song") && b.includes("International song"),
        "Also in ": () => { const [, language = "?"] = /^Also in (\S+?)(?:,|$)/.exec(said) ?? []; return from?.[2] === 5 && a.includes(`${language} song`) && b.includes(`${language} song`); },
        "Also from the ": () => from?.[2] === 5 && [a, b].every((t) => t.includes(`the ${told(kind)}`)),
        "Only our guess": () => from?.[2] === 5,
      }[kind]!;
      if (!good()) expect.fail(`${a} -> ${b}: ${said}`);
      const years = /also from the (\d{4}s)$/.exec(said);
      if (years && !(a.includes(`the ${years[1]}`) && b.includes(`the ${years[1]}`))) expect.fail(`${a} -> ${b}: ${said}`);
    }
  }
  expect([...seen.keys()]).toEqual(expect.arrayContaining(["Often played with", "Also by ", "Same film: ", "Fans of ", "Only our guess"]));
}, 60_000);

it("ways: every step was often played with the one before it, no song comes twice", () => {
  const ways = new Ways(buffer(made.ways)), many = file.songs.length;
  const played = (a: number, b: number) => list(a).some(([r, , why]) => r === b && why === 0) || list(b).some(([r, , why]) => r === a && why === 0);
  let found = 0;
  for (let i = 0; i < 400; i++) {
    const [a, b] = [(i * 7919) % many, (i * 104_729 + 13) % many], way = ways.find(a, b);
    if (!way) continue;
    found++;
    expect([way[0], way.at(-1), new Set(way).size]).toEqual([a, b, way.length]);
    expect(way.length >= 4 && way.length <= MOST + 1).toBe(true);
    way.slice(1).forEach((song, k) => expect(played(way[k]!, song), `${way[k]} ${song}`).toBe(true));
  }
  expect(found).toBeGreaterThan(300);
  expect([ways.find(0, 0), ways.find(0, many), ways.find(many, 0)]).toEqual([null, null, null]);
}, 60_000);

it("the lines that the owner pastes make the same table as the migration", () => {
  const read = (name: string) => readFileSync(path.join(root, name), "utf8"), pasted = /```sql\n([^`]*0006_programs[^`]*)```/.exec(read("docs/AI.md"))?.[1] ?? "";
  const table = (sql: string) => {
    const db = new DatabaseSync(":memory:");
    db.exec("CREATE TABLE d1_migrations (id INTEGER PRIMARY KEY, name TEXT UNIQUE)");
    db.exec(sql);
    db.exec(sql); // twice does no harm
    expect(() => db.exec("INSERT INTO programs VALUES (2, '', 0)")).toThrow("CHECK");
    return db.prepare("PRAGMA table_info(programs)").all();
  };
  expect(table(pasted)).toEqual(table(read("worker/migrations/0006_programs.sql")));
});
