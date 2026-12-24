// The button that starts a radio: among the buttons above the songs of a singer or a film, and in the sheet behind ⋯ of a song.
import { useMemo } from "preact/hooks";
import type { Page } from "./page.ts";
import { radioOf, type Seed } from "./radio.ts";

/**
 * Shows nothing on a site without full songs, until we know which songs have a video, and if none of the seed has one.
 * close: closes the sheet that the button stands in, so that the reading position goes back to where it was.
 */
export function Radio({ page, seed, close }: { page: Page; seed: Seed; close?: () => void }) {
  const { lib, listening } = page;
  const videos = listening?.videos;
  // Looks through all songs, but this is drawn again with every change of the page.
  const plays = useMemo(() => Boolean(lib && videos && radioOf(lib, seed)?.songs.some((row) => videos[row])), [lib, videos, JSON.stringify(seed)]);
  if (!plays) return null;
  if (!close) return <button type="button" onClick={() => page.radio(seed)}>Radio</button>;
  return (
    <div class="radio">
      <button type="button" class="button" aria-describedby="radio" onClick={() => { close(); page.radio(seed); }}><span class="mark" aria-hidden="true" />Radio</button>
      <p id="radio">Songs without end that stay near this one</p>
    </div>
  );
}
