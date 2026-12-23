// The panel "Open in another app". It never shows a cover or a clip: Apple's may not promote another service.
import { useLayoutEffect, useRef } from "preact/hooks";
import { appLinks } from "./apps.ts";
import type { Library } from "./library.ts";
import type { Page } from "./page.ts";
import { posterSize } from "./song.tsx";
import { factsOf } from "./words.ts";

export function Panel({ page, lib, row }: { page: Page; lib: Library; row: number }) {
  const { title, singers } = factsOf(lib, row);
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => dialog.current?.showModal(), []);
  // The browser gives the reading position back to the button that opened the panel, if the dialog is closed before it goes.
  const close = () => dialog.current?.close();
  return (
    <dialog class="panel" aria-labelledby="panel" aria-describedby="searches" ref={dialog} onClose={() => page.open(null)} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div>
        <h2 id="panel" class={posterSize(title)}>{title}</h2>
        {singers[0] && <p>{singers[0]}</p>}
        <ul>
          {appLinks(title, singers[0] ?? "").map(([name, address]) => <li key={name}><a class="button" href={address} target="_blank" rel="noopener" onClick={() => page.left(row)}>{name}</a></li>)}
        </ul>
        <p id="searches" class="hint">Each app opens with a search for this song.</p>
        <button type="button" class="button" onClick={close}>Close</button>
      </div>
    </dialog>
  );
}
