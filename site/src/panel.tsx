// The sheet of other apps: behind "Full song" for a song without a video, and behind "More" in the dock. It never shows a cover or
// a clip: Apple's may not promote another service.
import { appLinks } from "./apps.ts";
import type { Page, Shown } from "./page.ts";
import { Sheet } from "./sheet.tsx";
import { sign } from "./sign.ts";
import { ROOM } from "./song.tsx";

export function Panel({ page, song }: { page: Page; song: Shown }) {
  const { title, singers } = song.facts;
  return (
    <Sheet beside={page.listening?.open ?? false} class={`c${song.colour}`} labelledby="panel" describedby="searches" gone={() => page.open(null)}>
      {(close) => (
        <>
          <div class="wall">
            <div class="front">
              <h2 id="panel" class={`sign ${sign(title, ROOM.song)}`}>{title}</h2>
              {singers[0] && <p>{singers[0]}</p>}
            </div>
          </div>
          <ul>
            {appLinks(title, singers[0] ?? "").map(([name, address]) => <li key={name}><a class="button" href={address} target="_blank" rel="noopener" onClick={() => page.left(song)}>{name}</a></li>)}
          </ul>
          <p id="searches" class="hint">Each app opens with a search for this song.</p>
          {page.listening?.row === song.row && (
            <button type="button" class="close" aria-disabled={page.saidWrong(song)} onClick={() => page.wrongVideo(song)}>{page.saidWrong(song) ? "Thank you. We will check this video." : "Wrong video?"}</button>
          )}
          <button type="button" class="close" onClick={close}>Close</button>
        </>
      )}
    </Sheet>
  );
}
