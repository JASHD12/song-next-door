// The sheet "Full song". It never shows a cover or a clip: Apple's may not promote another service.
import { useLayoutEffect, useRef } from "preact/hooks";
import { appLinks } from "./apps.ts";
import type { Page, Shown } from "./page.ts";
import { sign } from "./sign.ts";
import { ROOM } from "./song.tsx";

export function Panel({ page, song }: { page: Page; song: Shown }) {
  const { title, singers } = song.facts;
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => dialog.current?.showModal(), []);
  // The browser gives the reading position back to the button that opened the panel, if the dialog is closed before it goes.
  const close = () => dialog.current?.close();
  return (
    <dialog class={`panel c${song.colour}`} aria-labelledby="panel" aria-describedby="searches" ref={dialog} onClose={() => page.open(null)} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div>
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
        <button type="button" class="close" onClick={close}>Close</button>
      </div>
    </dialog>
  );
}
