// Songs that fit an own list. A stand-in until the real one comes.
import type { Library } from "./library.ts";
import type { Pick } from "./rank.ts";

/** rows: the songs of the list. most: so many at the most. Their lists of next songs must be there: see page.fetched */
export const suggest = (_lib: Library, _rows: number[], _most: number): Pick[] => [];
