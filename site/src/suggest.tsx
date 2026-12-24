// Under an own list: songs that fit it, each with "Add". A stand-in until the real one comes.
import type { Library } from "./library.ts";
import type { Own, OwnList } from "./mine.ts";
import type { Page } from "./page.ts";

export function Suggestions({}: { page: Page; lib: Library; own: Own; list: OwnList }) {
  return null;
}
