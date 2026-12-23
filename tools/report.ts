// npm run report: reads the votes from the live database and prints the comparison. npm run report -- --local reads the local one.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { compare, lines, type Vote } from "./compare.ts";

const root = path.join(import.meta.dirname, "..");
const where = process.argv.includes("--local") ? "--local" : "--remote";
const sql = "SELECT sid, kind, to_id, card, src FROM events WHERE kind IN ('like', 'skip')";
try {
  const text = execFileSync(process.execPath, [path.join(root, "node_modules/wrangler/bin/wrangler.js"), "d1", "execute", "DB", where, "--json", "--command", sql],
    { cwd: root, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
  const [answer] = JSON.parse(text) as { results: Vote[] }[];
  if (!answer) throw new Error("the database gave no answer");
  console.log(lines(compare(answer.results)).join("\n"));
} catch (error) {
  const { stdout, stderr, message } = error as Error & { stdout?: string; stderr?: string };
  console.error("The votes could not be read. Are you logged in (npx wrangler login), and is the site online?");
  console.error((stderr || stdout || message).trim());
  process.exitCode = 1;
}
