// What comes from Apple: cover, clip and badge. They always stand together in one card, as Apple's rules want it.
// The room for them is there from the start, so that nothing moves when Apple answers, and it stays empty if Apple does not.
// While the dock is open nothing from Apple is on the page, because nothing may stand beside YouTube's player. Then our own
// buttons for the queue stand in the room of the clip.
import { useState } from "preact/hooks";
import type { Listening } from "./listening.ts";
import type { Page, Shown } from "./page.ts";
import { CLIPS } from "./settings.ts";

interface Props { page: Page; song: Shown }

const trackOf = ({ apple, listening }: Page, song: Shown) => (listening?.open ? undefined : apple?.track(song.id));

/** The cover, or in its place the first letter of the title. */
export function Cover({ page, song }: Props) {
  const cover = trackOf(page, song)?.cover ?? "";
  /** Addresses that did not work */
  const [broken, setBroken] = useState<string[]>([]);
  if (!CLIPS) return null;
  // Sharper than the picture that Apple names. If Apple ever drops this size, that one is still there.
  const address = [cover.replace(/100x100bb\.jpg$/, "264x264bb.webp"), cover].find((a) => a && !broken.includes(a));
  return (
    <div class="cover" aria-hidden="true">
      {address ? <img src={address} width={100} height={100} alt="" decoding="async" onError={() => setBroken([...broken, address])} /> : [...song.facts.title.replace(/[^\p{L}\p{N}]/gu, "")][0]}
    </div>
  );
}

/** Clip and badge, with the words that Apple wants next to them. described: the id of the title they belong to. */
export function Listen({ page, song, described }: Props & { described: string }) {
  const { listening, player } = page;
  if (listening?.takes(song.row)) return <LineUp listening={listening} row={song.row} described={described} />;
  const track = trackOf(page, song);
  if (!CLIPS) return null;
  const on = player?.song === song.id;
  return (
    <div class="listen">
      {track?.clip && (
        <button type="button" class={`clip ${on ? "on" : ""} ${on && player?.waiting ? "waiting" : ""}`} aria-describedby={described} onClick={() => page.clip(song)}>
          <span class="mark" aria-hidden="true" />{on ? "Stop" : "Hear a clip"}
        </button>
      )}
      {track && (
        <>
          <a class="badge" href={track.link} target="_blank" rel="noopener" aria-describedby={described} onClick={() => page.left(song)}><img src="/apple-music-badge.svg" width={117} height={34} alt="Listen on Apple Music" /></a>
          <p class="courtesy">provided courtesy of iTunes</p>
        </>
      )}
    </div>
  );
}

/** While a full song plays: this one next, or after the visitor's other songs. */
function LineUp({ listening, row, described }: { listening: Listening; row: number; described: string }) {
  const place = listening.placeOf(row);
  const button = (says: string, done: boolean, tap: () => void) => (
    <button type="button" aria-disabled={done ? "true" : undefined} aria-describedby={described} onClick={() => { if (!done) tap(); }}>{says}</button>
  );
  return (
    <div class="listen lineup">
      <div>
        {button(place === 1 ? "Plays next" : "Play next", place === 1, () => listening.playNext(row))}
        {button(place ? "In your queue" : "Add to queue", place > 0, () => listening.add(row))}
      </div>
      <span class="unseen" role="status">{place === 1 ? "It plays after this song." : place ? "It is in your queue." : ""}</span>
    </div>
  );
}
