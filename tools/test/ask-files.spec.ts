// The files of "Ask for a song", and the lists in the code that must be the same as in them.
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { DatabaseSync } from "node:sqlite";
import { expect, it } from "vitest";
import { ABOUT_FILES } from "../../site/src/ask/source.ts";
import { ASK, ASK_MIC, ASK_STEPS } from "../../site/src/ask/settings.ts";
import { MEANING, Texts } from "../../worker/src/ask/packed.ts";
import { askFiles, openMic, putAskFiles } from "../ask-files.ts";

const root = path.join(import.meta.dirname, "../.."), json = (file: string) => JSON.parse(readFileSync(path.join(root, file), "utf8"));
const { version } = json("site/public/data/version.json") as { version: string }, from = path.join(root, "ask", version);
const inFolder = (use: (to: string) => void) => { const to = mkdtempSync(path.join(tmpdir(), "ask-")); try { use(to); } finally { rmSync(to, { recursive: true }); } };
const build = (on: boolean, dist: string) => {
  const plugin = askFiles(on, root) as unknown as { configResolved: (c: object) => void; closeBundle: () => void };
  plugin.configResolved({ root, build: { outDir: dist } });
  plugin.closeBundle();
};

it("the owner pastes the same block of SQL, whichever file they open", () => {
  const blockOf = (file: string, from = "") => { const text = readFileSync(path.join(root, file), "utf8"); return /```sql\n(CREATE TABLE IF NOT EXISTS ask_days.*?)```/s.exec(text.slice(text.indexOf(from)))?.[1]; };
  expect(blockOf("docs/OWNER.md", '### Put "Ask for a song" online')).toBe(blockOf("docs/AI.md"));
  expect(blockOf("docs/AI.md")).toContain("0005_ask.sql");
});

it("on as shipped, in the version that the owner decides about. Off is the way back, and then the build puts nothing online", () => {
  expect([ASK, ASK_MIC, ASK_STEPS]).toEqual(["on", "off", "off"]);
  inFolder((to) => { build(false, to); expect(readdirSync(to)).toEqual([]); });
});

it("on, the files stand beside the songs of the same version, and are small", () => {
  inFolder((to) => {
    build(true, to);
    const folder = path.join(to, "data", version, "ask"), size = (name: string) => statSync(path.join(folder, name)).size;
    expect(readdirSync(folder).sort()).toEqual(["about", "graph.json", "moods.json", "texts.bin", "vectors-256-1.bin"]);
    expect(readdirSync(path.join(folder, "about"))).toHaveLength(ABOUT_FILES);
    expect([gzipSync(readFileSync(path.join(folder, "graph.json"))).length < 400_000, size("about/0.json") < 60_000]).toEqual([true, true]);
    expect([size("moods.json") < 300_000, size("texts.bin") < 3_000_000, size("vectors-256-1.bin") < 600_000]).toEqual([true, true, true]);
    const b = readFileSync(path.join(folder, "texts.bin")), texts = new Texts(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer), { texts: all } = json(`ask/${version}/texts.json`) as { texts: string[] };
    expect([texts.songs, texts.of(0), texts.of(all.length - 1)]).toEqual([all.length, all[0], all.at(-1)]);
  });
});

it("refuses texts of other songs", () => {
  inFolder((to) => { expect(() => putAskFiles(from, to, "0123456789")).toThrow("belongs to"); expect(existsSync(path.join(to, "texts.bin"))).toBe(false); });
});

it("a wish is turned into numbers in the same way as the songs were", () => {
  const b = readFileSync(path.join(from, "vectors-256-1.bin")), head = new DataView(b.buffer, b.byteOffset);
  const about = JSON.parse(b.subarray(24, 24 + head.getUint32(20, true)).toString().trim()) as Record<string, unknown>;
  expect(about).toMatchObject({ cloudflare: MEANING.model, data: version });
  expect(head.getUint32(16, true)).toBe(MEANING.numbers);
  expect(Object.values(about)).toContain(MEANING.before);
});

it("the lines that the owner pastes make the same tables as the migration", () => {
  const read = (file: string) => readFileSync(path.join(root, file), "utf8"), pasted = /```sql\n(.*?)```/s.exec(read("docs/AI.md"))?.[1] ?? "";
  const made = (sql: string) => {
    const db = new DatabaseSync(":memory:");
    db.exec("CREATE TABLE d1_migrations (id INTEGER PRIMARY KEY, name TEXT UNIQUE)");
    db.exec(sql);
    db.exec(sql); // twice does no harm
    return ["ask_days", "ask_keys", "ask_plans"].map((name) => db.prepare(`PRAGMA table_info(${name})`).all().concat(db.prepare(`PRAGMA index_list(${name})`).all()));
  };
  expect(made(pasted)).toEqual(made(read("worker/migrations/0005_ask.sql")));
});

it("the header for the microphone comes only with its switch, for our own pages alone, and changes nothing else", () => {
  const headers = readFileSync(path.join(root, "site/public/_headers"), "utf8");
  expect(headers).not.toMatch(/microphone|Permissions-Policy/i);
  expect(openMic(headers).split("\n").filter((l) => !headers.split("\n").includes(l))).toEqual(["  Permissions-Policy: microphone=(self)"]);
  expect(openMic(headers).startsWith("/*\n  Permissions-Policy: microphone=(self)\n  X-Content-Type-Options")).toBe(true);
  expect(() => openMic("/data/*\n")).toThrow();
});
