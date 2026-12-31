// Written by tools/data.mjs. Do not change it by hand.
import type { SongFile } from "./shared.ts";

export const BUILT_IN = "9cd1361648";
export const MADE = "2026-12-31";
/** Languages with a button of their own, most songs first. Welcome and Search show them before the songs are open. */
export const LANGUAGES: [code: string, name: string][] = [["hi","Hindi"],["ta","Tamil"],["pa","Punjabi"],["te","Telugu"],["ml","Malayalam"],["ur","Urdu"],["bn","Bengali"],["kn","Kannada"],["hr","Haryanvi"],["mr","Marathi"],["en","English"],["wo","International"]];
export const builtIn = (): SongFile => require("../../site/public/data/9cd1361648/songs.json") as SongFile;
