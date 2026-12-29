// What comes from Apple: cover, clip and badge. They always stand together in one card, as Apple's rules want it.
// The room for them is there from the start, so that nothing moves when Apple answers, and it stays empty if Apple does not.
// While the dock is open they are gone, because nothing from Apple may stand beside YouTube's player. The queue uses their room then.
import { useState } from "preact/hooks";
import { langOf, SongArt } from "./art.tsx";
import { Later } from "./full-song.tsx";
import { placed } from "./folder.ts";
import type { Page, Shown } from "./page.ts";
import { CLIPS } from "./settings.ts";
import { Chevron } from "./shelf.tsx";

interface Props { page: Page; song: Shown }

/** Apple's word "explicit". The chart of a language does not have it, so for such a song it comes with the cover */
export const isExplicit = ({ apple }: Page, { id, facts }: Shown): boolean => facts.explicit || apple?.track(id)?.explicit === true;

const trackOf = ({ apple, listening }: Page, { id }: Shown) => (listening?.open ? undefined : apple?.track(id));

/** Sharper than the picture that Apple names. If Apple ever drops this size, that one is still there. */
const sizes = (cover: string) => (cover ? [cover.replace(/100x100bb\.jpg$/, "400x400bb.webp"), cover] : []);

/** The cover, or in its place the first letter of the title. */
export function Cover({ page, song }: Props) {
  const cover = trackOf(page, song)?.cover ?? "";
  /** Addresses that did not work */
  const [broken, setBroken] = useState<string[]>([]);
  if (!CLIPS) return null;
  const address = sizes(cover).find((a) => a && !broken.includes(a));
  return (
    <div class="cover" aria-hidden="true">
      {address ? <img src={address} width={100} height={100} alt="" decoding="async" onError={() => setBroken([...broken, address])} /> : <SongArt song={song} />}
    </div>
  );
}

/**
 * A song on the shelves of the start page: its cover, with clip, badge and credit on the same card. Without an answer from Apple, and while the dock
 * is open, our own tile stands there, and a way to its next songs in the room of the rest. So nothing moves and nothing is missing.
 */
export function CoverTile({ page, song, name }: Props & { name: string }) {
  const { facts } = song;
  const track = CLIPS && !broken.has(song.id) ? trackOf(page, song) : undefined;
  const [, again] = useState(0);
  const to = page.link(song.page);
  const on = page.player?.song === song.id;
  const [large, small] = track ? sizes(track.cover) : [];
  return (
    <li class={`tune ${on ? "heard" : ""}`}>
      <a {...to}>
        {track && large ? <span class="cover" aria-hidden="true"><img src={large} width={264} height={264} alt="" decoding="async" loading="lazy" onError={() => { broken.add(song.id); again(1); }} /></span> : <SongArt song={song} />}
        <span class="name" id={name} lang={langOf(facts.title)}>{facts.title}</span> <span class="facts">{facts.singers[0]}</span>
      </a>
      {track && large ? (
        <div class="with">
          {track.clip && <ClipButton page={page} song={song} described={name} round />}
          <a class="badge" href={track.link} target="_blank" rel="noopener" aria-describedby={name} onClick={() => page.left(song)}><img src={placed("/apple-music-badge.svg")} width={82} height={24} alt="Listen on Apple Music" /></a>
          <p class="courtesy">provided courtesy of iTunes</p>
        </div>
      ) : <a class="with next" {...to} tabIndex={-1} aria-hidden="true">Next songs<Chevron /></a>}
    </li>
  );
}
/** Covers that did not come */
const broken = new Set<number>();

/** Starts and stops a clip. round: only its sign, where there is no room for words */
function ClipButton({ page, song, described, round = false }: Props & { described: string; round?: boolean }) {
  const { player } = page;
  const on = player?.song === song.id;
  const says = on ? "Stop" : "Hear a clip";
  return (
    <button type="button" class={`clip ${on ? "on" : ""} ${on && player?.waiting ? "waiting" : ""}`} aria-describedby={described} onClick={() => page.clip(song)}>
      <span class="mark" aria-hidden="true" />{round ? <span class="unseen">{says}</span> : says}
    </button>
  );
}

/** Clip and badge, with the words that Apple wants next to them. described: the id of the title they belong to. */
export function Listen({ page, song, described }: Props & { described: string }) {
  const { listening } = page;
  if (listening?.open) return <div class="listen"><Later listening={listening} row={song.row} described={described} /></div>;
  const track = trackOf(page, song);
  if (!CLIPS) return null;
  return (
    <div class="listen">
      {track?.clip && (
        <ClipButton page={page} song={song} described={described} />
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
