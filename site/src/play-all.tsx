// "Play all" and "Shuffle" above a list, and the mark of the song that plays. Section 7.10 of HANDOVER.md.
import type { ComponentChildren } from "preact";
import { useRef } from "preact/hooks";
import type { Page, Shown } from "./page.ts";
import { MOST } from "./queue.ts";
import { FULL } from "./settings.ts";

/**
 * rows: every song of the list, in order, also those that are not on the page yet. from: what "Up next" calls the list.
 * children: a button that stands in the same row. Shows nothing on a site without full songs, nor for a list without any video.
 */
export function PlayAll({ page, rows, from, children }: { page: Page; rows: number[]; from?: string; children?: ComponentChildren }) {
  const { listening } = page;
  // Which songs have a video we only learn after the list is there. Then the room stays free from the start, so that nothing moves.
  const early = useRef(!listening?.videos).current;
  if (!FULL || !listening) return null;
  const count = Math.min(listening.able(rows).length, MOST);
  if (!count && !early) return null;
  return (
    <div class={`play-all ${early ? "early" : ""}`}>
      {count > 0 && (
        <>
          <div class="choices">
            <button type="button" class="strong" onClick={() => page.playAll(rows, false, from)}><span class="mark" aria-hidden="true" />Play all</button>
            <button type="button" onClick={() => page.playAll(rows, true, from)}>Shuffle</button>
            {children}
          </div>
          {count < rows.length && <p>Plays {count} of the {rows.length.toLocaleString("en-IN")} songs</p>}
        </>
      )}
    </div>
  );
}

/** The small wall with a song's place in a list. While the song plays it says so instead, in the same size, so that nothing moves. */
export function Plate({ page, song, n }: { page: Page; song: Shown; n: number }) {
  const now = page.listening?.now === song.row;
  return <span class={`number wall c${song.colour} ${now ? "now" : ""}`} aria-hidden={now ? undefined : "true"}>{now ? "Playing now" : n}</span>;
}
