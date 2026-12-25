// "Up next": the songs to come, above the dock. Section 7.10 of HANDOVER.md.
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { langOf, SongArt } from "./art.tsx";
import { nowOf, Sound } from "./full-song.tsx";
import type { Library } from "./library.ts";
import type { Listening } from "./listening.ts";
import type { Page, Shown } from "./page.ts";
import type { Entry, Repeat } from "./queue.ts";
import { useOnRoot } from "./on-root.ts";
import { Sheet } from "./sheet.tsx";
import { SleepTimer } from "./sleep.tsx";
import { SongLine } from "./song.tsx";
import { useKept } from "./kept.ts";
import { factsOf, reasonText } from "./words.ts";

const REPEAT: Record<Repeat, [says: string, then: Repeat]> = { off: ["Repeat: off", "all"], all: ["Repeat: all songs", "one"], one: ["Repeat: this song", "off"] };
/** So many songs are drawn at a time: a list has up to 200, and all of this is drawn again with every change */
const SOME = 30;

/** song: the one in the dock */
export function UpNext({ page, lib, listening, song }: { page: Page; lib: Library; listening: Listening; song: Shown }) {
  useOnRoot("queued");
  const { looking, mine, queue } = listening;
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const [most, setMost] = useState(SOME);
  /** What "Clear" has taken out */
  const [cleared, setCleared] = useState<Entry[]>([]);
  useLayoutEffect(() => heading.current?.focus(), []);

  /** For the screen reader: what a tap has done to a song */
  const [said, say] = useState("");

  // A button that goes away with its song would take the reading position with it: then it moves to the song that is now in this place.
  // After "Up", "Down" and "Remove" it goes to the same button, never to the song itself: there a second press would play it.
  const lost = useRef(-1);
  const tapped = useRef("");
  useLayoutEffect(() => {
    if (lost.current < 0) return;
    const songs = list.current?.querySelectorAll<HTMLElement>(tapped.current ? `[aria-label="${tapped.current}"]` : ".line");
    (songs?.[Math.min(lost.current, songs.length - 1)] ?? heading.current)?.focus();
    lost.current = -1;
    tapped.current = "";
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
  /** at: the place of the song now. to: its new one. off: at the ends of the list. Such a button stays in reach, as in the visitor's own lists */
  const button = (word: "Up" | "Down" | "Remove", path: string, at: number, to: number, off: boolean, change: () => void) => (
    <button type="button" aria-label={word} aria-describedby={`coming-${at}`} aria-disabled={off || undefined} onClick={() => {
      if (off) return;
      [lost.current, tapped.current] = [to, word];
      const { title } = factsOf(lib, coming[at]!.row);
      say(word === "Remove" ? `${title} is out of the queue.` : `${title} is number ${to + 1} now.`);
      change();
    }}><Icon path={path} /></button>
  );
  const [says, then] = REPEAT[queue.repeat];
  return (
    <Sheet beside stays="(min-width: 112rem)" class="queue" labelledby="queue" gone={() => page.upNext(false)}>
      {(close) => (
        <>
          <div class="head">
            <h2 id="queue" tabIndex={-1} ref={heading}>Up next</h2>
            <button type="button" onClick={close}>Close</button>
          </div>
          <p class={`line c${song.colour}`}><SongArt song={song} /><span><span class="now"><Sound /> {nowOf(listening)}</span> <span class="name" lang={langOf(song.facts.title)}>{song.facts.title}</span></span></p>
          <div class="choices" ref={choices}>
            <button type="button" class={queue.repeat === "off" ? undefined : "on"} onClick={() => listening.repeat(then)}><Icon path="M4 11V9a3 3 0 0 1 3-3h12M16 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H5M8 21l-3-3 3-3" />{says}</button>
            {own > 1 && <button type="button" onClick={() => listening.shuffle()}><Icon path="M3 7h4l9 10h4M3 17h4l3-3.300M13.500 9.700 16 7h4M18 4l3 3-3 3M18 14l3 3-3 3" />Shuffle</button>}
            {/* One button that changes, so the reading position stays */}
            {own > 1 ? <button type="button" onClick={() => { say(""); setCleared(listening.clear()); }}>Clear</button>
              : cleared.length > 0 && <button type="button" onClick={() => { listening.putBack(cleared); setCleared([]); }}>Undo</button>}
            <span class="unseen" role="status">{cleared.length > 0 && own < 2 ? "Your songs are out of the queue." : said}</span>
          </div>
          <div class="settings">
            {/* A radio goes on whatever the switch says, so the switch would promise something that it does not do */}
            {listening.radio ? <p class="on-air"><Icon path="M12 13v7M8.500 15.500a5 5 0 1 1 7 0M5.500 18a9 9 0 1 1 13 0" />Radio: {listening.radio.name}</p> : (
              <button type="button" class="check" role="switch" aria-checked={mine.keep} onClick={() => listening.keep(!mine.keep)}><span class="box" /> Keep playing similar songs</button>
            )}
            <SleepTimer listening={listening} />
          </div>
          {coming.length > 0 ? (
            <>
              {from && <h3>From: {from.name}</h3>}
              <ol ref={list}>
                {coming.slice(0, most).map((e, i) => (
                  <li key={keyOf(e.row)}>
                    <button type="button" class="line" onClick={() => { lost.current = i; listening.jump(first + i); }}><SongArt song={page.painted([e.row])[0]!} /><span><span id={`coming-${i}`}><SongLine facts={factsOf(lib, e.row)} /></span>{why(e) && <span class="why">{why(e)}</span>}</span></button>
                    {button("Up", "M12 20V5M5 12l7-7 7 7", i, i - 1, i === 0, () => listening.up(first + i))}
                    {button("Down", "M12 4v15M5 12l7 7 7-7", i, i + 1, i === coming.length - 1, () => { setMost(Math.max(most, i + 2)); listening.down(first + i); })}
                    {button("Remove", "M6 6l12 12M18 6 6 18", i, i, false, () => listening.remove(first + i))}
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
