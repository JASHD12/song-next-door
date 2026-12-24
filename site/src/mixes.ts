// Mixes from what the visitor likes and plays. A stand-in until the real ones come.
import type { Library } from "./library.ts";
import type { Mine } from "./mine.ts";

export interface Mix {
  /** From 1. The address of its page is myPage(`mix-${number}`) */
  number: number;
  title: string;
  /** One line that says which songs it comes from */
  about: string;
  rows: number[];
}

/** day: 2026-12-24, so that a mix stays the same for a day. May be empty: then there is not enough to go by. */
export const mixes = (_lib: Library, _mine: Mine, _day: string): Mix[] => [];
