// npm run report: reads the votes from the live database, prints the comparison for each engine alone, and lists videos that visitors called wrong.
// npm run report -- --local reads the local one.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { SongFile } from "../site/src/types.ts";
import { byEngine, compare, lines, type Vote } from "./compare.ts";
import { ENGINES } from "./engines.ts";
import { clean } from "./old.ts";
import { type Reported, reported } from "./reported.ts";

const root = path.join(import.meta.dirname, "..");
const where = process.argv.includes("--local") ? "--local" : "--remote";
const sql = "SELECT sid, kind, to_id, card, src, version FROM events WHERE kind IN ('like', 'skip') AND length(version) = 10 ORDER BY id;" // longer: a card of the comparison in worker/src/learn.ts
  + " SELECT song_id, video, count(DISTINCT sid) AS voices FROM wrong_videos GROUP BY song_id, video";
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
clean(root, Date.now(), console.log);
try {
  const text = execFileSync(process.execPath, [path.join(root, "node_modules/wrangler/bin/wrangler.js"), "d1", "execute", "DB", where, "--json", "--command", sql],
    { cwd: root, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
  const [votes, wrong] = JSON.parse(text) as [{ results: Vote[] }?, { results: Reported[] }?];
  if (!votes || !wrong) throw new Error("the database gave no answer");
  const engines = byEngine(votes.results, ENGINES);
  if (!engines.length) console.log(lines(compare([])).join("\n"));
  for (const [name, of] of engines) console.log([`\n${name}`, ...lines(compare(of))].join("\n"));
  const file = JSON.parse(read(`site/public/data/${JSON.parse(read("site/public/data/version.json")).version}/songs.json`)) as SongFile;
  const known = new Set(read("tools/wrong-videos.tsv").split(/\r?\n/).map((line) => line.split("\t").slice(0, 2).join(" ")));
  console.log(["", ...reported(wrong.results, file, known)].join("\n"));
} catch (error) {
  const { stdout, stderr, message } = error as Error & { stdout?: string; stderr?: string };
  console.error("The votes could not be read. Are you logged in (npx wrangler login), and is the site online?");
  console.error((stderr || stdout || message).trim());
  process.exitCode = 1;
}
