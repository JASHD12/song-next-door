// npm run videos: which YouTube video belongs to which song. Needs a Google key in YOUTUBE_KEY, never in a file. Section 7.11 of HANDOVER.md.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { SongFile } from "../site/src/types.ts";
import { fresh } from "../site/src/videos.ts";
import { clean } from "./old.ts";
import { type Ask, type Channel, collect, empty, hide, Refused, shares, type State } from "./youtube.ts";

const root = path.join(import.meta.dirname, "..");
const data = path.join(root, "site/public/data"), raw = path.join(root, "raw/youtube");
const read = (file: string) => readFileSync(file, "utf8");
const table = (file: string) => read(path.join(import.meta.dirname, file)).split(/\r?\n/).filter((line) => line && !line.startsWith("#")).map((line) => line.split("\t"));
/** Never half a file, also when the run is stopped */
const write = (file: string, text: string) => { writeFileSync(`${file}.new`, text); renameSync(`${file}.new`, file); };

const key = process.env["YOUTUBE_KEY"]?.trim();
const say = (line: string) => console.log(hide(line, key));
/** The key goes into a header, not into the address, so that it is in no log. */
const ask: Ask = async (method, params) => {
  for (let attempt = 1; ; attempt++) {
    let reply: Response | null = null;
    try {
      reply = await fetch(`https://youtube.googleapis.com/youtube/v3/${method}?${new URLSearchParams(params)}`, { headers: { "x-goog-api-key": key ?? "" }, signal: AbortSignal.timeout(30_000) });
      if (reply.ok) return await reply.json();
    } catch (error) {
      if (attempt === 4) throw error;
    }
    if (reply && reply.status < 500) {
      const { error } = await reply.json().catch(() => ({})) as { error?: { message?: string; errors?: { reason?: string }[] } };
      throw new Refused(error?.errors?.[0]?.reason ?? String(reply.status), (error?.message ?? `YouTube answered ${reply.status}`).replace(/<[^>]+>/g, ""));
    }
    if (reply && attempt === 4) throw new Error(`YouTube answered ${reply.status} four times`);
    await new Promise((done) => setTimeout(done, 1000 * 2 ** attempt));
  }
};

async function main() {
  clean(root, Date.now(), say); // also without a key
  if (!key) throw new Error("There is no Google key in YOUTUBE_KEY. Section 9 of docs/OWNER.md says how to get one, and where it goes.");
  const { version } = JSON.parse(read(path.join(data, "version.json"))) as { version: string };
  const file = JSON.parse(read(path.join(data, version, "songs.json"))) as SongFile;
  const channels: Channel[] = table("channels.tsv").map(([id, name, language]) => ({ id: id!, name: name!, ...(language ? { language } : {}) }));
  const wrong = new Set(table("wrong-videos.tsv").map(([song, video]) => `${song} ${video}`));
  mkdirSync(raw, { recursive: true });
  const memory = path.join(raw, "state.json"), target = path.join(data, "videos.json");
  let state: State;
  try { state = JSON.parse(read(memory)); } catch { state = empty(version); }

  const { list, matches, left } = await collect({ file, channels, wrong, state, ask, now: Date.now(), say, save: () => write(memory, JSON.stringify(state)) });
  say(`Spent today: ${state.units} of 10,000 units, ${state.searches} of 100 searches.`);
  if (list) {
    write(target, JSON.stringify(list));
    say(shares(file, list.videos).join("\n"));
    // 200 matches drawn at random, to be looked at. The first 30 are to be heard.
    const drawn = matches.map((m) => ({ m, at: Math.random() })).sort((a, b) => a.at - b.at).slice(0, 200).map(({ m }) => {
      const [id, title, film, singers] = file.songs[m.row]!;
      return [id, title, file.films[film]?.[0] ?? "", singers.map((k) => file.singers[k]).join(", "), m.title, m.channel, `https://www.youtube.com/watch?v=${m.id}`].join("\t");
    });
    write(path.join(raw, "check.tsv"), ["song number\ttitle\tfilm\tsingers\ttitle at YouTube\tchannel\tlink", ...drawn, ""].join("\n"));
    say("Look at raw/youtube/check.tsv: 200 matches drawn at random. Wrong ones go into tools/wrong-videos.tsv.");
  } else {
    let old = "There is none yet.";
    try { if (fresh(JSON.parse(read(target)), version)) old = "The old one stays."; } catch { /* none */ }
    say(`No new list was made. ${old}`);
  }
  say(left.length ? `Not done yet: ${left.join("; ")}. Run it again after midnight in California (12:30 or 13:30 in India).` : "All done.");
}

try {
  await main();
} catch (error) {
  const reason = error instanceof Refused ? ` (${error.reason})` : "";
  console.error(hide(`${error instanceof Error ? error.message : "Unknown reason"}${reason}`, key));
  process.exitCode = 1;
}
