// Draws the pages of the site, one for every song and one for shared lists among them, right after Vite has built it: see site/src/draw.tsx.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { type Plugin, runnerImport } from "vite";
import type { Choices } from "./pages.ts";

/** root: the folder "site". address: where the site is online, "" if that is not known yet. */
export function songPages(root: string, { address, clips, full, copy }: Choices): Plugin {
  let out = "";
  // The switches as the browser's script has them. runnerImport reads no .env file, so they are named here.
  const define = { "import.meta.env.VITE_CLIPS": JSON.stringify(clips ? "on" : "off"), "import.meta.env.VITE_FULL": JSON.stringify(full ? "on" : "off"), "import.meta.env.VITE_SERVER": JSON.stringify(copy ? "off" : "on"), "import.meta.env.VITE_FOLDER": JSON.stringify(copy?.folder ?? "") };
  return {
    name: "song pages",
    apply: "build",
    configResolved(config) {
      out = config.build.outDir;
    },
    async closeBundle() {
      const from = performance.now();
      // The pages are drawn by the same code as in the browser.
      const load = async (file: string) => (await runnerImport<any>(path.join(root, "src", file), { configFile: false, root, define, logLevel: "error" })).module;
      const { drawStart, drawShared, drawSong, drawText, oldPages, openLibrary } = await load("draw.tsx");
      const read = (file: string) => JSON.parse(readFileSync(path.join(out, "data", file), "utf8"));
      const { version } = read("version.json");
      const file = read(`${version}/songs.json`);
      const lib = await openLibrary(file);
      for (const name of readdirSync(path.join(out, "data", version, "next"))) {
        for (const [id, list] of Object.entries(read(`${version}/next/${name}`))) lib.shop.next.set(lib.shop.rowOf.get(Number(id)), list);
      }
      for (const name of ["about.html", "privacy.html", "app-privacy.html", "terms.html", "404.html"]) {
        const file = path.join(out, name);
        writeFileSync(file, drawText(readFileSync(file, "utf8"), lib));
      }
      const start = path.join(out, "index.html");
      const shell = readFileSync(start, "utf8");
      writeFileSync(start, drawStart(shell, lib));
      const shared = drawShared(shell, lib);
      writeFileSync(path.join(out, `${shared.address}.html`), shared.html);
      mkdirSync(path.join(out, "song"));
      for (let row = 0; row < file.songs.length; row++) {
        const page = drawSong(shell, lib, row, address);
        writeFileSync(path.join(out, `${page.address}.html`), page.html);
      }
      for (const { address: old, row } of oldPages(lib)) writeFileSync(path.join(out, `${old}.html`), drawSong(shell, lib, row, address).html);
      console.log(`${file.songs.length} song pages in ${((performance.now() - from) / 1000).toFixed(1)} seconds`);
    },
  };
}
