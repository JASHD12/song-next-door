// The files of "Ask for a song", put beside songs.json of the same version: only when the feature is on. Without it nothing of it is online.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";
import { type About, aboutSong, type GraphFile, type NumberFile, type Row, smallGraph, voicesOn } from "../site/src/ask/graph-file.ts";
import { ABOUT_FILES } from "../site/src/ask/source.ts";
import { pack } from "../worker/src/ask/packed.ts";

/** For the browser as they are. The texts are for our server, packed: see worker/src/ask/packed.ts */
const COPIED = ["vectors-256-1.bin"];
const json = <T>(file: string) => JSON.parse(readFileSync(file, "utf8")) as T;

/** Rows whose year is that of a newer film or album and not that of the recording, for each file with years. engine/assistant/years.py makes the file */
interface Undated { data: string; list: [row: number, first: number, last: number][]; graph: number[]; texts: number[] }
/** One of the files with years, and the rows in it whose year must not be used */
function dated<T extends { data: string }>(folder: string, name: string, which: "graph" | "texts"): [file: T, late: ReadonlySet<number>] {
  const file = json<T>(path.join(folder, name)), late = json<Undated>(path.join(folder, "undated.json"));
  if (late.data !== file.data) throw new Error(`${folder}/undated.json belongs to the songs ${late.data}, not ${file.data}`);
  return [file, new Set(late[which])];
}
/** graph.json without these years: 7 is the year of a song, 8 the way in which it is known */
export function graphOf(folder: string): GraphFile {
  const [graph, late] = dated<GraphFile>(folder, "graph.json", "graph");
  return { ...graph, songs: graph.songs.map((song, row) => (late.has(row) ? song.with(7, 0).with(8, 0) as Row : song)) };
}
/** What a model may read about each song, without these years */
export function textsOf(folder: string): string[] {
  const [{ texts }, late] = dated<{ data: string; texts: string[] }>(folder, "texts.json", "texts");
  return texts.map((text, row) => (late.has(row) ? text.replace(/\. From \d{4}, the \d{4}s/, "") : text));
}
/** moods.json with a figure for the voices on each song, so that nobody needs the whole graph for them, and with the rows whose year in songs.json must not be used */
export function moodsAndVoices(folder: string) {
  const graph = json<GraphFile>(path.join(folder, "graph.json")), list = json<Parameters<typeof voicesOn>[1]>(path.join(folder, "../../site/public/data", graph.data, "songs.json"));
  return { ...json<{ data: string; tags: string[]; songs: number[][] }>(path.join(folder, "moods.json")), voices: voicesOn(graph, list), undated: json<Undated>(path.join(folder, "undated.json")).list };
}
/** Who made and who sings each song, with the sources: many small files, because five songs need only five of them */
export function aboutFiles(folder: string): Record<string, About>[] {
  const graph = json<GraphFile>(path.join(folder, "graph.json")), numbers = json<NumberFile>(path.join(folder, "graph-numbers.json"));
  const out = Array.from({ length: ABOUT_FILES }, (): Record<string, About> => ({}));
  graph.songs.forEach((_, row) => { const about = aboutSong(graph, numbers, row), file = out[row % ABOUT_FILES]; if (file && about) file[row] = about; });
  return out;
}

/** from: ask/<version>. to: <built site>/data/<version>/ask */
export function putAskFiles(from: string, to: string, version: string): void {
  const { data } = json<{ data: string }>(path.join(from, "texts.json"));
  if (data !== version) throw new Error(`${from}/texts.json belongs to the songs ${data}, not ${version}`);
  mkdirSync(to, { recursive: true });
  for (const name of COPIED) copyFileSync(path.join(from, name), path.join(to, name));
  writeFileSync(path.join(to, "texts.bin"), pack(textsOf(from)));
  const [graph, moods] = [smallGraph(graphOf(from)), moodsAndVoices(from)];
  if (graph.data !== version || moods.data !== version) throw new Error(`${from}: moods.json or graph.json belongs to other songs than ${version}`);
  writeFileSync(path.join(to, "moods.json"), JSON.stringify(moods));
  writeFileSync(path.join(to, "graph.json"), JSON.stringify(graph));
  mkdirSync(path.join(to, "about"), { recursive: true });
  aboutFiles(from).forEach((file, i) => writeFileSync(path.join(to, "about", `${i}.json`), JSON.stringify(file)));
}

/** The pages of our own site may use the microphone, and no page of others that stands in them. Only with the switch: without it the headers stay as they are */
export function openMic(headers: string): string {
  const out = headers.replace(/^\/\*\n/, (all) => `${all}  Permissions-Policy: microphone=(self)\n`);
  if (out === headers) throw new Error("site/public/_headers does not begin with the pages");
  return out;
}

export function askFiles(on: boolean, root: string, mic = false): Plugin {
  let out = "";
  return {
    name: "ask for a song",
    apply: "build",
    configResolved(config) { out = path.resolve(config.root, config.build.outDir); },
    closeBundle() {
      if (!on) return;
      const { version } = JSON.parse(readFileSync(path.join(root, "site/public/data/version.json"), "utf8")) as { version: string };
      const from = path.join(root, "ask", version);
      if (!existsSync(from)) throw new Error(`"Ask for a song" is on, but there is no folder ask/${version}. How it is made: engine/assistant/HOW-IT-FITS.md`);
      putAskFiles(from, path.join(out, "data", version, "ask"), version);
      if (mic) writeFileSync(path.join(out, "_headers"), openMic(readFileSync(path.join(out, "_headers"), "utf8")));
    },
  };
}
