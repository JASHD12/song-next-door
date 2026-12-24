// "Play all" and "Shuffle" above a list. A stand-in until the real one comes.
import type { Page } from "./page.ts";

/** rows: every song of the list, in order, also those that are not on the page yet. Shows nothing on a site without full songs, and until we know which songs have a video. */
export function PlayAll({}: { page: Page; rows: number[] }) {
  return null;
}
