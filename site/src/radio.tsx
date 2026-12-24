// The button that starts a radio. A stand-in until the real one comes.
import type { Page } from "./page.ts";
import type { Seed } from "./radio.ts";

/** Shows nothing on a site without full songs, and until we know which songs have a video. */
export function Radio({}: { page: Page; seed: Seed }) {
  return null;
}
