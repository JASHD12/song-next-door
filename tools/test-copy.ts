// The test copy of the site for GitHub Pages, "npm run build-pages": what its files need besides the pages themselves. The words are in the pages,
// between <!--no server--> and <!--/no server-->, and the switches in site/.env.pages.
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";

/** What the pages may load, from site/public/_headers, which GitHub Pages does not read. Without the part about frames of others: a page cannot say that itself. */
export function policyIn(headers: string): string {
  const found = /^ *Content-Security-Policy: *(.+)$/m.exec(headers)?.[1];
  if (!found) throw new Error("site/public/_headers has no Content-Security-Policy");
  return found.split(/; */).filter((rule) => !rule.startsWith("frame-ancestors")).join("; ");
}

/** The file for the home screen of a phone, for a site that stands in this folder */
export function manifestIn(folder: string, text: string): string {
  const manifest = JSON.parse(text) as { start_url: string; icons: { src: string }[] };
  const start = folder + manifest.start_url;
  return JSON.stringify({ ...manifest, start_url: start, scope: start, icons: manifest.icons.map((icon) => ({ ...icon, src: folder + icon.src })) }, null, 2);
}

/** closeBundle runs after Vite has copied site/public. The files for the phone app are not made at all: it does not use this copy. */
export function testCopy(folder: string): Plugin {
  if (!/^(\/[\w.-]+)*$/.test(folder)) throw new Error(`VITE_FOLDER must look like "/song-next-door". Now it is ${JSON.stringify(folder)}.`);
  let out = "";
  return {
    name: "test copy",
    apply: "build",
    enforce: "pre", // the style sheet as it is written, before Vite makes it small
    configResolved(config) {
      out = config.build.outDir;
    },
    transform(code, id) {
      return id.endsWith("/src/style.css") ? code + readFileSync(path.join(path.dirname(id), "test-copy.css"), "utf8") : null;
    },
    closeBundle() {
      rmSync(path.join(out, "_headers"));
      const manifest = path.join(out, "manifest.webmanifest");
      writeFileSync(manifest, manifestIn(folder, readFileSync(manifest, "utf8")));
      writeFileSync(path.join(out, ".nojekyll"), ""); // GitHub gives out the files as they are
    },
  };
}
