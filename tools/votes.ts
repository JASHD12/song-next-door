// npm run votes: fetches the sums of likes and skips that "python -m learn step" learns from. docs/ML-PLAN.md, section 9.
// Only sums leave the database: no time of a vote, no number of a page load. They go to data/votes.json, which never gets into git.
// npm run votes -- --local reads the local database.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ENGINES } from "./engines.ts";
import { COUNTS, type Hour, question, sameEngine, waves } from "./tally.ts";

const root = path.join(import.meta.dirname, "..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const where = process.argv.includes("--local") ? "--local" : "--remote";
/** One or more questions, the answers in the same order */
function ask(sql: string): Record<string, unknown>[][] {
  const text = execFileSync(process.execPath, [path.join(root, "node_modules/wrangler/bin/wrangler.js"), "d1", "execute", "DB", where, "--json", "--command", sql],
    { cwd: root, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
  return (JSON.parse(text) as { results: Record<string, unknown>[] }[]).map(({ results }) => results);
}
const [, hourly, daily] = /^HOURLY, DAILY = (\d+), (\d+)/m.exec(read("engine/learn/__init__.py")) ?? [];

try {
  const [hours, days] = ask(COUNTS) as unknown as [Hour[]?, { day: number; ratings: number }[]?];
  if (!hours || !days) throw new Error("the database gave no answer");
  const leftOut = waves(hours);
  const versions = sameEngine(ENGINES, JSON.parse(read("site/public/data/version.json")).version);
  const sql = question(read("engine/learn/sums.sql").replace(/^--.*\n/gm, ""), versions, leftOut, { hourly: Number(hourly), daily: Number(daily) });
  const [sums = []] = ask(sql);
  const fields = ["part", "from_id", "to_id", "card", "arm", "chance", "step", "likes", "votes"];
  mkdirSync(path.join(root, "data"), { recursive: true });
  writeFileSync(path.join(root, "data/votes.json"), JSON.stringify({
    versions, days: days.map(({ day, ratings }) => [new Date(day * 86_400_000).toISOString().slice(0, 10), ratings]), waves: leftOut.length,
    sums: sums.map((row) => fields.map((field) => row[field])),
  }));
  console.log(`${days.reduce((sum, { ratings }) => sum + ratings, 0)} ratings since the comparison began. ${leftOut.length ? `${leftOut.length} hours with a sudden wave are left out. ` : ""}Next: python -m learn step, in engine/`);
} catch (error) {
  const { stdout, stderr, message } = error as Error & { stdout?: string; stderr?: string };
  const text = (stderr || stdout || message).trim();
  console.error(/no such table/i.test(`${stdout}${stderr}`) ? "The table for learning is not there: docs/OWNER.md, section 11." : "The votes could not be read. Are you logged in (npx wrangler login), and is the site online?");
  console.error(text);
  process.exitCode = 1;
}
