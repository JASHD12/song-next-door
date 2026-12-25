// The buttons of a song that belong to the dock: "Full song", ⋯ and the queue. They stand on the first view. The dock itself is in dock.tsx, which comes later.
import { useRef, useState } from "preact/hooks";
import { usualLink } from "./apps.ts";
import { useKept } from "./kept.ts";
import type { Listening } from "./listening.ts";
import type { Page, Shown } from "./page.ts";
import { coming } from "./queue.ts";
import { FULL } from "./settings.ts";

interface Button { page: Page; song: Shown; /** The id of the title it belongs to */ described?: string }

/**
 * "Full song": a link to the visitor's usual app if they have chosen one. If not, it plays here if the song has a video, and otherwise opens
 * the other apps. Its words say which of the two it does: "Full song" here, "Open in app" elsewhere. It is as wide with both, because the list
 * of videos comes after the page. It names no service, not even the chosen one and
 * not for a screen reader, because Apple's cover may stand beside it: the dock and the panel do.
 */
export function FullSong({ page, song, described }: Button) {
  const at = useRef<HTMLAnchorElement & HTMLButtonElement>(null);
  // The link takes the place of the button when a choice comes, perhaps from another tab. The reading position stays.
  useKept(at, () => at.current?.focus());
  const { title, singers } = song.facts;
  const usual = page.awake && usualLink(page.own?.mine.usual, title, singers[0] ?? "");
  if (usual) return <a class="full" ref={at} href={usual} target="_blank" rel="noopener" aria-describedby={described} onClick={() => page.away(song)}>Open in app<span class="unseen"> (opens in a new tab)</span></a>;
  const here = Boolean(page.listening?.videoOf(song.row));
  const says = here || FULL && !page.listening?.videos ? "Full song" : "Open in app";
  return <button type="button" class="full" ref={at} aria-haspopup={here ? undefined : "dialog"} aria-describedby={described} onClick={() => page.full(song)}>{says}</button>;
}

/** What else there is to do with a song: the visitor's own lists, and the other apps, for songs whose "Full song" plays here */
export const More = ({ page, song, described }: Button) => (
  <button type="button" class="dots" aria-haspopup="dialog" aria-label="More" aria-describedby={described} onClick={() => page.open(song)}>
    <svg viewBox="0 0 24 24" width={26} height={26} aria-hidden="true"><circle cx="5" cy="12" r="2.2" /><circle cx="12" cy="12" r="2.2" /><circle cx="19" cy="12" r="2.2" /></svg>
  </button>
);

/** While the dock is open: puts the song into the queue. In the room of clip and badge, which are gone then. */
export function Later({ listening, row, described }: { listening: Listening; row: number; described: string }) {
  const [said, say] = useState("");
  const box = useRef<HTMLDivElement>(null);
  // The buttons go when the song begins, and the words when it is over.
  useKept(box, () => box.current?.querySelector<HTMLElement>("button, p")?.focus());
  if (listening.asks || !listening.videoOf(row)) return null;
  if (row === listening.row) return <div class="now" ref={box}><p tabIndex={-1}><Sound /> {nowOf(listening)}</p></div>;
  const at = coming(listening.queue).filter((e) => e.own).findIndex((e) => e.row === row);
  // Off, but still in reach: a button that vanished would take the reading position with it.
  const button = (done: boolean, before: string, after: string, words: string, tap: () => void) => (
    <button type="button" aria-disabled={done ? "true" : undefined} aria-describedby={described} onClick={() => { if (!done) { tap(); say(words); } }}>{done ? after : before}</button>
  );
  return (
    <div class="later" ref={box}>
      {button(at === 0, "Play next", "Plays next", "It plays after this song.", () => listening.playNext(row))}
      {button(at >= 0, "Add to queue", "In the queue", "It is the last of your songs now.", () => listening.add(row))}
      <span class="unseen" role="status">{said}</span>
    </div>
  );
}

/** The mark of the song in the dock */
export const Sound = () => <svg class="sound" viewBox="0 0 24 24" width={20} height={20} aria-hidden="true"><path d="M5 10v9M12 4v15M19 8v11" /></svg>;
/** How the song in the dock stands, for the places that name it. For all other news dock.tsx has a sentence: see TROUBLE there */
export const nowOf = ({ news }: Listening): string => (!news || news === "playing" || news === "ended" ? "Playing now" : "In the player");
