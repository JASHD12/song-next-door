// The tools around learning from likes and skips: what is asked of the database, what comes on the site, what the pages say. docs/ML-PLAN.md, section 9.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { learnedFile } from "../learned.ts";
import { fill } from "../pages.ts";
import { COUNTS, question, sameEngine, waves } from "../tally.ts";

const root = path.join(import.meta.dirname, "../..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const all = { contact: "songs@example.com", address: "https://x.workers.dev", clips: true, full: true };

it("finds the same waves as Python", () => {
  const { waves: cases } = JSON.parse(read("check/learn.json")) as { waves: [hours: [number, number][], found: number[]][] };
  expect(cases.length).toBeGreaterThan(4);
  expect(cases.some(([, found]) => found.length > 0) && cases.some(([, found]) => found.length === 0)).toBe(true);
  for (const [hours, found] of cases) expect(waves(hours.map(([hour, votes]) => ({ hour, votes })))).toEqual(found);
});

it("asks for sums only: no time, no page load, and nothing foreign gets into the question", () => {
  const sql = question(read("engine/learn/sums.sql").replace(/^--.*\n/gm, ""), ["30afcf84fc"], [5, 6], { hourly: 2, daily: 5 });
  expect(sql).toContain("version IN ('30afcf84fc') AND hour NOT IN (5, 6)");
  expect(sql).not.toMatch(/[[\]]|--/);
  const [, asked] = /SELECT ((?:(?!SELECT)[^])*?)FROM in_days/.exec(sql)!;
  expect(asked!.trim()).toBe("part, from_id, to_id, card, arm, chance, step, sum(liked) AS likes, count(*) AS votes");
  expect(COUNTS).not.toMatch(/sid|_id|part/);
  const most = { hourly: 2, daily: 5 };
  expect(() => question("", ["x') OR 1"], [], most)).toThrow();
  expect(() => question("", [], [], most)).toThrow();
  expect(() => question("", ["30afcf84fc"], [NaN], most)).toThrow();
});

it("votes of all versions count that the same engine has made", () => {
  expect(sameEngine({ a: "one", b: "two", c: "two" }, "c")).toEqual(["c", "b"]);
  expect(sameEngine({ a: "one" }, "z")).toEqual(["z"]); // not yet named
});

it("a learned order goes on the site only with the switch on, and only if it is for the songs of today", () => {
  const folder = mkdtempSync(path.join(tmpdir(), "song-learned-"));
  try {
    const { version } = JSON.parse(read("site/public/data/version.json")) as { version: string };
    const site = path.join(root, "site"), file = path.join(folder, "learned.json");
    const put = (body: object) => writeFileSync(file, JSON.stringify(body));
    expect(learnedFile(true, site, file).address).toBe("");
    put({ version, step: 2, before: 1, orders: {} });
    expect(learnedFile(true, site, file).address).toBe(`/learned/${version}-2.json`);
    expect(learnedFile(false, site, file).address).toBe("");
    put({ version: "0123456789", step: 2, before: 1, orders: {} });
    expect(learnedFile(true, site, file).address).toBe("");
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

it("Privacy and About speak of learning only while it is on, and say what is kept and how to stay out of it", () => {
  for (const [page, words] of [["privacy", /second note|learn from likes|64 groups|two ways to choose/], ["about", /part of a comparison/]] as const) {
    const [off, on, without] = [fill(read(`site/${page}.html`), all), fill(read(`site/${page}.html`), { ...all, learn: true }), fill(read(`site/${page}.html`), { ...all, learn: false })];
    expect(off).toBe(without);
    expect(off).not.toMatch(words);
    expect(off).not.toContain("learn-->");
    expect(on).toMatch(words);
  }
  const on = fill(read("site/privacy.html"), { ...all, learn: true });
  expect(on).toMatch(/the hour, both songs, the place, the version, how the song was chosen, and one of 64 groups/);
  expect(on).toMatch(/If you do not want to take part, do not tap Like or Skip on a card/);
  expect(on).toMatch(/We delete it after 180 days, the second note too/);
  // The test copy has no server: there is nothing to say
  const copy = fill(read("site/privacy.html"), { ...all, copy: { folder: "", policy: "" }, learn: false });
  expect(copy).not.toMatch(/second note|64 groups/);
});

it("the owner can paste the table: OWNER.md has the same columns as the migration", () => {
  const plain = (sql: string) => sql.replace(/--.*$/gm, "").replace(/\s+/g, " ").replace(/\( /g, "(").replace(/ \)/g, ")").trim();
  const tables = (file: string) => [...read(file).matchAll(/CREATE TABLE IF NOT EXISTS tries [^;]*;/g)].map(([table]) => plain(table));
  const [table] = tables("worker/migrations/0007_learning.sql");
  expect(tables("docs/OWNER.md")).toEqual([table, table]); // for the copy to try, and in section 11
});

it("the job at GitHub starts by hand only, may write nothing, and stops while the switch is off", () => {
  const job = read(".github/workflows/learn.yml");
  const active = job.replace(/^\s*#.*$/gm, "");
  expect(active).not.toMatch(/schedule|cron|push:|pull_request/);
  expect(active).toMatch(/^on:\s+workflow_dispatch:/m);
  expect(active).toMatch(/^permissions:\n {2}contents: read\n/m);
  expect(active.indexOf("LEARN is off")).toBeLessThan(active.indexOf("npm run votes"));
});
