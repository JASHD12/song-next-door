// What comes from Apple: cover, clip and badge. They always stand together in one card, as Apple's rules want it.
// The room for them is there from the start, so that nothing moves when Apple answers, and it stays empty if Apple does not.
// While the dock is open they are gone, because nothing from Apple may stand beside YouTube's player. The queue uses their room then.
import { useState } from "preact/hooks";
import { Later } from "./dock.tsx";
import { placed } from "./folder.ts";
import type { Page, Shown } from "./page.ts";
import { CLIPS } from "./settings.ts";

interface Props { page: Page; song: Shown }

const trackOf = ({ apple, listening }: Page, { id }: Shown) => (listening?.open ? undefined : apple?.track(id));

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
  if (listening?.open) return <div class="listen"><Later listening={listening} row={song.row} described={described} /></div>;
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
          <a class="badge" href={track.link} target="_blank" rel="noopener" aria-describedby={described} onClick={() => page.left(song)}><img src={placed("/apple-music-badge.svg")} width={117} height={34} alt="Listen on Apple Music" /></a>
          <p class="courtesy">provided courtesy of iTunes</p>
        </>
      )}
    </div>
  );
}
