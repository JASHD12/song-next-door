// npm run report: reads the votes from the live database and prints the comparison, for each engine alone. npm run report -- --local reads the local one.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { byEngine, compare, lines, type Vote } from "./compare.ts";
import { ENGINES } from "./engines.ts";

const root = path.join(import.meta.dirname, "..");
const where = process.argv.includes("--local") ? "--local" : "--remote";
const sql = "SELECT sid, kind, to_id, card, src, version FROM events WHERE kind IN ('like', 'skip') ORDER BY id";
try {
  const text = execFileSync(process.execPath, [path.join(root, "node_modules/wrangler/bin/wrangler.js"), "d1", "execute", "DB", where, "--json", "--command", sql],
    { cwd: root, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
  const [answer] = JSON.parse(text) as { results: Vote[] }[];
  if (!answer) throw new Error("the database gave no answer");
  const engines = byEngine(answer.results, ENGINES);
  if (!engines.length) console.log(lines(compare([])).join("\n"));
  for (const [name, votes] of engines) console.log([`\n${name}`, ...lines(compare(votes))].join("\n"));
} catch (error) {
  const { stdout, stderr, message } = error as Error & { stdout?: string; stderr?: string };
  console.error("The votes could not be read. Are you logged in (npx wrangler login), and is the site online?");
  console.error((stderr || stdout || message).trim());
  process.exitCode = 1;
}
