// The files of "Ask for a song", put beside songs.json of the same version: only when the feature is on. Without it nothing of it is online.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";
import { pack } from "../worker/src/ask/packed.ts";

/** For the browser as they are. The texts are for our server, packed: see worker/src/ask/packed.ts */
const COPIED = ["moods.json", "vectors-256-1.bin"];

/** from: ask/<version>. to: <built site>/data/<version>/ask */
export function putAskFiles(from: string, to: string, version: string): void {
  const { data, texts } = JSON.parse(readFileSync(path.join(from, "texts.json"), "utf8")) as { data: string; texts: string[] };
  if (data !== version) throw new Error(`${from}/texts.json belongs to the songs ${data}, not ${version}`);
  mkdirSync(to, { recursive: true });
  for (const name of COPIED) copyFileSync(path.join(from, name), path.join(to, name));
  writeFileSync(path.join(to, "texts.bin"), pack(texts));
}

export function askFiles(on: boolean, root: string): Plugin {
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
    },
  };
}
