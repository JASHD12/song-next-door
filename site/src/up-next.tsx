// "Up next": the songs to come, above the dock. Section 7.10 of HANDOVER.md.
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import type { Library } from "./library.ts";
import type { Listening } from "./listening.ts";
import type { Page } from "./page.ts";
import type { Entry, Repeat } from "./queue.ts";
import { Sheet } from "./sheet.tsx";
import { SleepTimer } from "./sleep.tsx";
import { SongLine } from "./song.tsx";
import { useKept } from "./kept.ts";
import { factsOf, reasonText } from "./words.ts";

const REPEAT: Record<Repeat, [says: string, then: Repeat]> = { off: ["Repeat: off", "all"], all: ["Repeat: all songs", "one"], one: ["Repeat: this song", "off"] };
/** So many songs are drawn at a time: a list has up to 200, and all of this is drawn again with every change */
const SOME = 30;

export function UpNext({ page, lib, listening }: { page: Page; lib: Library; listening: Listening }) {
  const { looking, mine, queue } = listening;
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const [most, setMost] = useState(SOME);
  /** What "Clear" has taken out */
  const [cleared, setCleared] = useState<Entry[]>([]);
  useLayoutEffect(() => heading.current?.focus(), []);

  // A button that goes away with its song would take the reading position with it: then it moves to the song that is now in this place.
  const lost = useRef(-1);
  useLayoutEffect(() => {
    if (lost.current < 0) return;
    const songs = list.current?.querySelectorAll<HTMLElement>(".line");
    (songs?.[Math.min(lost.current, songs.length - 1)] ?? heading.current)?.focus();
    lost.current = -1;
  });
  // The same when the next song begins by itself: it goes from the list, and then perhaps "Shuffle" goes too.
  const choices = useRef<HTMLDivElement>(null);
  useKept(list, () => (list.current?.querySelector<HTMLElement>(".line") ?? heading.current)?.focus());
  useKept(choices, () => heading.current?.focus());

  const first = queue.at + 1;
  const coming = queue.songs.slice(first);
  const own = coming.filter((e) => e.own).length;
  // With "Repeat: all songs" a song may stand here twice.
  const seen = new Map<number, number>();
  const keyOf = (row: number) => {
    const times = (seen.get(row) ?? 0) + 1;
    seen.set(row, times);
    return `${row}-${times}`;
  };
  /** The list that plays. Whatever is not from there says so itself */
  const from = coming.find((e) => e.from?.name)?.from;
  const why = (e: Entry) => (e.pick ? reasonText(lib, { ...e.pick, src: "engine" }) : !from || e.from === from ? "" : e.from?.name ? `From: ${e.from.name}` : "Added by you");
  const [says, then] = REPEAT[queue.repeat];
  return (
    <Sheet beside class="queue" labelledby="queue" gone={() => page.upNext(false)}>
      {(close) => (
        <>
          <div class="head">
            <h2 id="queue" tabIndex={-1} ref={heading}>Up next</h2>
            <button type="button" onClick={close}>Close</button>
          </div>
          {/* A radio goes on whatever the switch says, so the switch would promise something that it does not do */}
          {listening.radio ? <p class="on-air">Radio: {listening.radio.name}</p> : (
            <button type="button" class="check" role="switch" aria-checked={mine.keep} onClick={() => listening.keep(!mine.keep)}><span class="box" /> Keep playing similar songs</button>
          )}
          <SleepTimer listening={listening} />
          <div class="choices" ref={choices}>
            <button type="button" onClick={() => listening.repeat(then)}>{says}</button>
            {own > 1 && <button type="button" onClick={() => listening.shuffle()}>Shuffle</button>}
            {/* One button that changes, so the reading position stays */}
            {own > 1 ? <button type="button" onClick={() => setCleared(listening.clear())}>Clear</button>
              : cleared.length > 0 && <button type="button" onClick={() => { listening.putBack(cleared); setCleared([]); }}>Undo</button>}
            <span class="unseen" role="status">{cleared.length > 0 && own < 2 ? "Your songs are out of the queue." : ""}</span>
          </div>
          {coming.length > 0 ? (
            <>
              {from && <h3>From: {from.name}</h3>}
              <ol ref={list}>
                {coming.slice(0, most).map((e, i) => (
                  <li key={keyOf(e.row)}>
                    <button type="button" class="line" onClick={() => { lost.current = i; listening.jump(first + i); }}><span><span id={`coming-${i}`}><SongLine facts={factsOf(lib, e.row)} /></span>{why(e) && <span class="why">{why(e)}</span>}</span></button>
                    {i > 0 && <button type="button" aria-label="Up" aria-describedby={`coming-${i}`} onClick={() => { lost.current = i - 1; listening.up(first + i); }}><Icon path="M12 20V5M5 12l7-7 7 7" /></button>}
                    {i < coming.length - 1 && <button type="button" aria-label="Down" aria-describedby={`coming-${i}`} onClick={() => { lost.current = i + 1; setMost(Math.max(most, i + 2)); listening.down(first + i); }}><Icon path="M12 4v15M5 12l7 7 7-7" /></button>}
                    <button type="button" aria-label="Remove" aria-describedby={`coming-${i}`} onClick={() => { lost.current = i; listening.remove(first + i); }}><Icon path="M6 6l12 12M18 6 6 18" /></button>
                  </li>
                ))}
              </ol>
              {coming.length > most && <button type="button" class="further" onClick={() => { lost.current = most; setMost(most + SOME); }}>Show more</button>}
            </>
          ) : <p class="hint" role="status">{looking ? "Looking for songs…" : queue.repeat === "off" ? "No more songs." : ""}</p>}
        </>
      )}
    </Sheet>
  );
}

const Icon = ({ path }: { path: string }) => <svg viewBox="0 0 24 24" width={24} height={24} aria-hidden="true"><path d={path} /></svg>;
