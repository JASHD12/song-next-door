// Placeholder until the real part arrives. Its owner replaces the whole file.
import type { Kept, Key } from "../contracts.ts";
import type { Library } from "../shared.ts";

/** One Paint for the whole run of the app. A number is a row. Artist songs: the sum of the letters of their id, modulo 6 */
export function wallsOf(songs: (number | Key | Kept)[], _lib: Library | null): number[] { return songs.map((_, i) => i % 6); }
