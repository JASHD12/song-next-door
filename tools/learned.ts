// Puts the learned order of songs on the site, if the switch LEARN is on and there is one: site/learned.json, from "python -m learn step". docs/ML-PLAN.md, section 9.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";

/** file: another one only for tests. address: "" if nothing learned goes on the site. Its name has the version of the songs and the step, so a browser never shows an old one */
export function learnedFile(on: boolean, site: string, file = path.join(site, "learned.json")): { address: string; plugin: Plugin } {
  const text = on && existsSync(file) ? readFileSync(file, "utf8") : "";
  const { version, step } = text ? (JSON.parse(text) as { version: string; step: number }) : { version: "", step: 0 };
  const songs = text ? (JSON.parse(readFileSync(path.join(site, "public/data/version.json"), "utf8")) as { version: string }).version : "";
  const name = text && version === songs ? `learned/${version}-${step}.json` : "";
  return {
    address: name && `/${name}`,
    plugin: { name: "learned order", generateBundle() { if (name) this.emitFile({ type: "asset", fileName: name, source: text }); } },
  };
}
