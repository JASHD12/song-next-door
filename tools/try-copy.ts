// The copy at Cloudflare on which "Ask for a song" is tried with the real model, at an address apart from the live site: a "Preview" of the branch
// ask-try. Its database and its switch stand in the block "previews" of wrangler.jsonc, the owner's steps in docs/OWNER.md, section 4.
// Every other build is the same byte for byte with and without this file.
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";

export const TRY_BRANCH = "ask-try";

/** The line at the top of every page. tools/ask/try.ts looks for its first words, so that it never asks another copy */
export const MARK = "<b>Test copy.</b>";
export function marked(html: string, address: string): string {
  const out = html.replace(/<body[^>]*>/, (body) => `${body}\n    <aside class="copy" aria-label="About this copy"><p>${MARK} We try out “Ask for a song” here. Our real site is ${address.replace(/^https:\/\//, "")}</p></aside>`);
  if (!out.includes(MARK)) throw new Error("a page without <body>");
  return out;
}

/** The look of that line, the same as on the test copy for GitHub Pages */
export const tryCopy = (): Plugin => ({
  name: "copy for tries",
  apply: "build",
  enforce: "pre", // the style sheet as it is written, before Vite makes it small
  transform: (code, id) => (id.endsWith("/src/style.css") ? code + readFileSync(path.join(path.dirname(id), "test-copy.css"), "utf8") : null),
});
