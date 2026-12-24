// "Up next": the songs to come, above the dock. Section 7.10 of HANDOVER.md.
import { useLayoutEffect, useRef } from "preact/hooks";
import type { Listening } from "./listening.ts";
import type { Page } from "./page.ts";
import type { Repeat } from "./queue.ts";
import type { Pick } from "./rank.ts";
import { Sheet } from "./sheet.tsx";
import { SongLine } from "./song.tsx";
import { reasonText } from "./words.ts";

const REPEAT: Record<Repeat, [says: string, then: Repeat]> = { off: ["Repeat: off", "all"], all: ["Repeat: all songs", "one"], one: ["Repeat: this song", "off"] };

export function UpNext({ page, listening }: { page: Page; listening: Listening }) {
  const { looking, mine, queue } = listening;
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => heading.current?.focus(), []);

  // A button that goes away with its song would take the reading position with it: then it moves to the song that is now in this place.
  const lost = useRef(-1);
  useLayoutEffect(() => {
    if (lost.current < 0) return;
    const songs = list.current?.querySelectorAll<HTMLElement>(".line");
    (songs?.[Math.min(lost.current, songs.length - 1)] ?? heading.current)?.focus();
    lost.current = -1;
  });

  const first = queue.at + 1;
  const coming = queue.songs.slice(first);
  // With "Repeat: all songs" a song may stand here twice.
  const seen = new Map<number, number>();
  const keyOf = (row: number) => {
    const times = (seen.get(row) ?? 0) + 1;
    seen.set(row, times);
    return `${row}-${times}`;
  };
  const [says, then] = REPEAT[queue.repeat];
  return (
    <Sheet beside class="queue" labelledby="queue" gone={() => page.upNext(false)}>
      {(close) => (
        <>
          <div class="head">
            <h2 id="queue" tabIndex={-1} ref={heading}>Up next</h2>
            <button type="button" class="button" onClick={close}>Close</button>
            <button type="button" class="check" role="switch" aria-checked={mine.keep} onClick={() => listening.keep(!mine.keep)}><span class="box" /> Keep playing similar songs</button>
            <div class="row">
              <button type="button" class="button" onClick={() => listening.repeat(then)}>{says}</button>
              {coming.filter((e) => e.own).length > 1 && <button type="button" class="button" onClick={() => listening.shuffle()}>Shuffle</button>}
            </div>
          </div>
          {coming.length > 0 ? (
            <ol ref={list}>
              {coming.map(({ row, pick }, i) => (
                <li key={keyOf(row)}>
                  <Line page={page} row={row} pick={pick} n={i} tap={() => { lost.current = i; listening.jump(first + i); }} />
                  {i > 0 && <button type="button" class="button" aria-describedby={`coming-${i}`} onClick={() => { lost.current = i - 1; listening.up(first + i); }}>Up</button>}
                  <button type="button" class="button" aria-describedby={`coming-${i}`} onClick={() => { lost.current = i; listening.remove(first + i); }}>Remove</button>
                </li>
              ))}
            </ol>
          ) : <p class="hint" role="status">{looking ? "Looking for songs…" : queue.repeat === "off" ? "No more songs." : ""}</p>}
        </>
      )}
    </Sheet>
  );
}

/** A song to come, with our reason if we chose it. n: its place in the list, from 0 */
function Line({ page, row, pick, n, tap }: { page: Page; row: number; pick: Pick | null; n: number; tap: () => void }) {
  const song = page.songOf(row);
  return song && (
    <button type="button" class={`line c${song.colour}`} onClick={tap}>
      <span>
        <span id={`coming-${n}`}><SongLine facts={song.facts} /></span>
        {page.lib && pick && <span class="why">{reasonText(page.lib, { ...pick, src: "engine" })}</span>}
      </span>
    </button>
  );
}
