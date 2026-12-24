import { readFileSync } from "node:fs";
import path from "node:path";
import preact from "@preact/preset-vite";
import { defineConfig, loadEnv } from "vite";
import { fill } from "./tools/pages.ts";
import { setting } from "./tools/ready.ts";
import { songPages } from "./tools/song-pages.ts";

const site = path.join(import.meta.dirname, "site");
const settings = readFileSync(path.join(site, "src/settings.ts"), "utf8");

export default defineConfig(({ mode }) => {
  const clips = (process.env["VITE_CLIPS"] ?? loadEnv(mode, site)["VITE_CLIPS"]) !== "off";
  const choices = { contact: setting(settings, "CONTACT"), address: setting(settings, "ADDRESS"), clips };
  return {
    root: "site",
    build: {
      outDir: path.join(import.meta.dirname, "dist"),
      emptyOutDir: true,
      rolldownOptions: { input: ["index", "about", "privacy", "404"].map((page) => path.join(site, `${page}.html`)) },
    },
    plugins: [preact(), { name: "owner's choices", transformIndexHtml: (html: string) => fill(html, choices) }, songPages(site, choices.address)],
  };
});
