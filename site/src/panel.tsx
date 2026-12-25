// The sheet with other apps for a full song. It never shows a cover or a clip: Apple's may not promote another service.
import { useState } from "preact/hooks";
import { AddToList } from "./add-to-list.tsx";
import { songsPage } from "./address.ts";
import { appLinks } from "./apps.ts";
import { SongArt } from "./art.tsx";
import { LikedSong } from "./liked-song.tsx";
import type { Page, Shown } from "./page.ts";
import { Radio } from "./radio.tsx";
import { SERVER } from "./settings.ts";
import { Sheet } from "./sheet.tsx";
import { sign } from "./sign.ts";
import { ROOM } from "./song.tsx";
import { Usual } from "./usual.tsx";

export function Panel({ page, song }: { page: Page; song: Shown }) {
  const { title, singers } = song.facts;
  // "Full song" opens this too if it cannot play here. Then the other apps are what the visitor wants, and stand first.
  const [here] = useState(() => Boolean(page.listening?.videoOf(song.row)));
  const lists = page.own && <AddToList page={page} own={page.own} song={song} />;
  return (
    <Sheet beside={page.listening?.open ?? false} class={`c${song.colour}`} labelledby="panel" describedby="searches" gone={() => page.open(null)}>
      {(close) => (
        <>
          <div class="wall">
            <div class="front">
              <SongArt song={song} />
              <div>
                <h2 id="panel" class={`sign ${sign(title, ROOM.small)}`}>{title}</h2>
                {singers[0] && <p>{singers[0]}</p>}
              </div>
            </div>
          </div>
          {/* Each part that belongs behind ⋯ stands here, above the other apps */}
          {/* The song in the dock may be on no card and not on screen, where the other buttons for this are */}
          {page.own && page.listening?.row === song.row && <LikedSong page={page} own={page.own} song={song} />}
          {here && lists}
          <Radio page={page} seed={{ song: song.id }} close={close} />
          {page.own && (
            <ul class="on">
              <li><a class="button" {...page.link(songsPage("blend", [song.id]))}>Mix with another song</a></li>
              <li><a class="button" {...page.link(songsPage("way", [song.id]))}>Way to another song</a></li>
            </ul>
          )}
          <ul class="apps">
            {appLinks(title, singers[0] ?? "").map(([name, address]) => <li key={name}><a class="button" href={address} target="_blank" rel="noopener" onClick={() => page.left(song)}>{name}</a></li>)}
          </ul>
          <p id="searches" class="hint">Each app opens with a search for this song.</p>
          {page.own && <Usual own={page.own} />}
          {!here && lists}
          <div class="ends">
            {SERVER && page.listening?.row === song.row && (
              <button type="button" class="close" aria-disabled={page.saidWrong(song)} onClick={() => page.wrongVideo(song)}>{page.saidWrong(song) ? "Thank you. We will check it." : "Wrong video?"}</button>
            )}
            <button type="button" class="close" onClick={close}>Close</button>
          </div>
        </>
      )}
    </Sheet>
  );
}
