// Keeps the list of videos off the site when it is of no use there. Rule 12 of HANDOVER.md: nothing from YouTube's data service is older than 30 days.
import { rmSync } from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";

/** may: full songs are on, and the list is not too old. Vite copies everything in site/public, so otherwise the list has to go again. */
export function videoList(may: boolean): Plugin {
  let out = "";
  return {
    name: "list of videos",
    apply: "build",
    configResolved(config) {
      out = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      if (!may) rmSync(path.join(out, "data/videos.json"), { force: true });
    },
  };
}
