import { readFileSync } from "node:fs";
import path from "node:path";
import preact from "@preact/preset-vite";
import { defineConfig, loadEnv } from "vite";
import { LEARN } from "./site/src/learn/settings.ts";
import { fresh } from "./site/src/videos.ts";
import { ASK, ASK_MIC, ASK_MODEL, MODEL_NAMES, SPEECH_NAME } from "./site/src/ask/settings.ts";
import { askFiles } from "./tools/ask-files.ts";
import { mcpFiles } from "./tools/ask/mcp-files.ts";
import { A2A, MCP } from "./worker/src/mcp/settings.ts";
import { appChoices, appFiles } from "./tools/app-files.ts";
import { learnedFile } from "./tools/learned.ts";
import { fill } from "./tools/pages.ts";
import { setting } from "./tools/ready.ts";
import { songPages } from "./tools/song-pages.ts";
import { policyIn, testCopy } from "./tools/test-copy.ts";
import { marked, TRY_BRANCH, tryCopy } from "./tools/try-copy.ts";
import { videoList } from "./tools/video-list.ts";

const site = path.join(import.meta.dirname, "site");
const settings = readFileSync(path.join(site, "src/settings.ts"), "utf8");

/** Is there a list of videos that may still be used? Without one the build leaves full songs out by itself. */
function listed(): boolean {
  const read = (file: string) => JSON.parse(readFileSync(path.join(site, "public/data", file), "utf8"));
  try {
    return fresh(read("videos.json"), read("version.json").version);
  } catch {
    return false; // there is none
  }
}

export default defineConfig(({ mode }) => {
  const asked = (name: string) => process.env[name] ?? loadEnv(mode, site)[name];
  const clips = asked("VITE_CLIPS") !== "off";
  const full = asked("VITE_FULL") ? asked("VITE_FULL") !== "off" : listed();
  // The test copy for GitHub Pages: npm run build-pages. Its switches stand in site/.env.pages.
  const folder = asked("VITE_FOLDER") ?? "";
  const copy = asked("VITE_SERVER") === "off" ? { folder, policy: policyIn(readFileSync(path.join(site, "public/_headers"), "utf8")) } : undefined;
  if (folder && !copy) throw new Error("VITE_FOLDER is only for a copy without our server: set VITE_SERVER=off too.");
  // Cloudflare builds the copy of this one branch, on which "Ask for a song" is tried out. It names the branch itself
  const trying = !copy && process.env["WORKERS_CI_BRANCH"] === TRY_BRANCH;
  // "Ask for a song" needs our server, and files of its own
  const ask = !copy && (trying || (asked("VITE_ASK") ?? ASK) === "on");
  const mic = ask && (trying || (asked("VITE_ASK_MIC") ?? ASK_MIC) === "on");
  // The files for other programs: /mcp and /a2a. The server has its own look at the same two lines
  const programs = !copy && [asked("VITE_MCP") ?? MCP, asked("VITE_A2A") ?? A2A].includes("on");
  // Learning from likes and skips needs our server. Off, no file and no page is another one
  const learn = !copy && (asked("VITE_LEARN") ?? LEARN) === "on";
  const learned = learnedFile(learn, site, asked("VITE_LEARNED_FILE"));
  // ADDRESS is that of the real site, and the test copy must not speak for it.
  const choices = { contact: setting(settings, "CONTACT"), address: copy ? "" : setting(settings, "ADDRESS"), clips, full, copy, ask: ask ? (MODEL_NAMES[ASK_MODEL] ?? "") : "", mic: mic ? SPEECH_NAME : "", learn };
  // The lines about the phone app. While somebody tries things out, a variable takes the place of a line: VITE_APP_CLIPS that of APP_CLIPS.
  const app = appChoices((name) => asked(`VITE_${name}`) ?? setting(settings, name));
  return {
    root: "site",
    base: `${folder}/`,
    define: { "import.meta.env.VITE_FULL": JSON.stringify(full ? "on" : "off"), "import.meta.env.VITE_ASK": JSON.stringify(ask ? "on" : "off"), "import.meta.env.VITE_ASK_MIC": JSON.stringify(mic ? "on" : "off"), "import.meta.env.VITE_LEARN": JSON.stringify(learn ? "on" : "off"), "import.meta.env.VITE_LEARNED": JSON.stringify(learned.address), __ASK__: JSON.stringify(ask) },
    build: {
      outDir: path.join(import.meta.dirname, mode === "pages" ? "dist-pages" : "dist"),
      emptyOutDir: true,
      // Without the 400 bytes that make old browsers load the second script a little earlier. They load it all the same, and every visitor saves them
      modulePreload: { polyfill: false },
      rolldownOptions: { input: ["index", "about", "privacy", "app-privacy", "terms", "404"].map((page) => path.join(site, `${page}.html`)) },
    },
    plugins: [preact(), { name: "owner's choices", transformIndexHtml: (html: string) => (trying ? marked(fill(html, choices), choices.address) : fill(html, choices)) }, ...(trying ? [tryCopy()] : []), ...(copy ? [testCopy(copy.folder)] : [appFiles(app, clips)]), videoList(full && listed()), learned.plugin, songPages(site, choices), askFiles(ask, import.meta.dirname, mic), mcpFiles(programs, import.meta.dirname)],
  };
});
