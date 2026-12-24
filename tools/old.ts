// YouTube's rule, for files on the owner's computer: what its data service told us goes after 30 days, also when nobody makes a new list.
// "npm run videos", "npm run report" and "npm run launch-check" (so every deploy too) clean up first. Rule 12 of HANDOVER.md.
import { existsSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { age, KEEP } from "../site/src/videos.ts";
import { empty, forget, type State } from "./youtube.ts";

/** `root`: the folder of the project. Says what it deleted. */
export function clean(root: string, now: number, say: (line: string) => void): void {
  const raw = path.join(root, "raw/youtube"), memory = path.join(raw, "state.json"), check = path.join(raw, "check.tsv"), list = path.join(root, "site/public/data/videos.json");
  const drop = (file: string) => { rmSync(file); say(`Deleted ${path.relative(root, file).replaceAll("\\", "/")}: YouTube lets us keep it for ${KEEP} days.`); };
  for (const file of [memory, check, list]) rmSync(`${file}.new`, { force: true }); // half files of a run that was stopped
  if (existsSync(check) && now - statSync(check).mtimeMs >= KEEP * 86_400_000) drop(check);
  if (existsSync(list)) {
    let days = NaN;
    try { days = age(JSON.parse(readFileSync(list, "utf8")), now); } catch { /* not a list */ }
    if (!(days < KEEP)) drop(list);
  }
  if (existsSync(memory)) {
    let state: State;
    try { state = { ...empty(""), ...JSON.parse(readFileSync(memory, "utf8")) }; } catch { return drop(memory); }
    const before = JSON.stringify(state), lost = forget(state, now);
    if (JSON.stringify(state) === before) return;
    writeFileSync(`${memory}.new`, JSON.stringify(state));
    renameSync(`${memory}.new`, memory);
    if (lost) say(`Deleted what YouTube told us about ${lost} songs in raw/youtube/state.json. "npm run videos" looks for them again.`);
  }
}
