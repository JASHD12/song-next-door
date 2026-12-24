// Written by tools/data.mjs. Do not change it by hand.
import type { SongFile } from "./shared.ts";

export const BUILT_IN = "bd153cd3b3";
export const MADE = "2026-12-23";
/** Languages with a button of their own, most songs first. Welcome and Search show them before the songs are open. */
export const LANGUAGES: [code: string, name: string][] = [["hi","Hindi"],["ta","Tamil"],["pa","Punjabi"],["te","Telugu"],["ml","Malayalam"],["ur","Urdu"],["bn","Bengali"],["en","English"],["hr","Haryanvi"],["kn","Kannada"],["mr","Marathi"]];
export const builtIn = (): SongFile => require("../../site/public/data/bd153cd3b3/songs.json") as SongFile;
