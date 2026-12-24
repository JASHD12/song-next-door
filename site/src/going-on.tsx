// On the start view: going on where the visitor was the last time. A stand-in until the real one comes.
import type { Library } from "./library.ts";
import type { Own } from "./mine.ts";
import type { Page } from "./page.ts";

/** Shows nothing if there is nothing to go on with. It comes after the first render, so it stands below what is there. */
export function GoingOn({}: { page: Page; lib: Library; own: Own }) {
  return null;
}
