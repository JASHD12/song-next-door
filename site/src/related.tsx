// "Singers next door", under the songs of a singer. A stand-in until the real one comes.
import type { Library } from "./library.ts";
import type { Page } from "./page.ts";

/** singer: the name, as in an address. Shows nothing if there are none */
export function Related({}: { page: Page; lib: Library; singer: string }) {
  return null;
}
