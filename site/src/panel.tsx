// The panel "More" of a song: its links to other apps. It never shows a cover or a clip: Apple's may not promote another service.
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import { appLinks } from "./apps.ts";
import type { Library } from "./library.ts";
import type { Page } from "./page.ts";
import { posterSize } from "./song.tsx";
import { factsOf } from "./words.ts";

export function Panel({ page, lib, row }: { page: Page; lib: Library; row: number }) {
  const { title, singers } = factsOf(lib, row);
  const dialog = useRef<HTMLDialogElement>(null);
  // Nothing may lie over YouTube's player. While it is open the panel stands above the dock, and the rest of the page stays in use.
  const beside = page.listening?.open ?? false;
  useLayoutEffect(() => (beside ? dialog.current?.show() : dialog.current?.showModal()), []);
  // The browser gives the reading position back to the button that opened the panel, if the dialog is closed before it goes.
  const close = () => dialog.current?.close();

  // What the browser does by itself for a panel that locks the page: Escape and a tap beside it close it.
  useEffect(() => {
    if (!beside) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    const tap = (e: Event) => { if (!dialog.current?.contains(e.target as Node)) close(); };
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", tap);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", tap);
    };
  }, []);

  return (
    <dialog class={`panel ${beside ? "beside" : ""}`} aria-labelledby="panel" aria-describedby="searches" ref={dialog} onClose={() => page.open(null)} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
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
