// What comes from Apple: cover, clip and badge. They always stand together in one card, as Apple's rules want it.
// The room for them is there from the start, so that nothing moves when Apple answers, and it stays empty if Apple does not.
// It is also empty while the dock is open: nothing from Apple may stand beside YouTube's player.
import { useState } from "preact/hooks";
import type { Library } from "./library.ts";
import type { Page } from "./page.ts";

interface Props { page: Page; lib: Library; row: number }

const trackOf = ({ apple, listening }: Page, id: number) => (listening?.open ? undefined : apple?.track(id));

/** The cover, or in its place the first letter of the title. */
export function Cover({ page, lib, row }: Props) {
  const song = lib.shop.song(row);
  const address = trackOf(page, song.id)?.cover ?? "";
  const [broken, setBroken] = useState("");
  if (!page.apple) return null;
  return (
    <div class="cover" aria-hidden="true">
      {address && address !== broken ? <img src={address} width={100} height={100} alt="" decoding="async" onError={() => setBroken(address)} /> : [...song.title.replace(/[^\p{L}\p{N}]/gu, "")][0]}
    </div>
  );
}

/** Clip and badge, with the words that Apple wants next to them. described: the id of the title they belong to. */
export function Listen({ page, lib, row, described }: Props & { described: string }) {
  const { apple, player } = page;
  const { id } = lib.shop.song(row);
  const track = trackOf(page, id);
  if (!apple || !player) return null;
  const on = player.song === id;
  return (
    <div class="listen">
      {track?.clip && (
        <button type="button" class={`button clip ${on ? "on" : ""} ${on && player.waiting ? "waiting" : ""}`} aria-describedby={described} onClick={() => page.clip(row)}>
          <span class="sign" aria-hidden="true" />{on ? "Stop" : "Hear a clip"}
        </button>
      )}
      {track && (
        <>
          <a class="badge" href={track.link} target="_blank" rel="noopener" aria-describedby={described} onClick={() => page.left(row)}><img src="/apple-music-badge.svg" width={117} height={34} alt="Listen on Apple Music" /></a>
          <p class="courtesy">provided courtesy of iTunes</p>
        </>
      )}
    </div>
  );
}
