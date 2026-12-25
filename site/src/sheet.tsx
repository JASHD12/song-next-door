// A panel. While YouTube's player is open it stands above the dock, never over the player, and the rest of the page stays in use.
// Otherwise it locks the page, and the area behind it is filled completely: no cover of Apple's may show beside another service.
import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";

/** Browsers that have it tell a panel here of the phone's Back: https://developer.mozilla.org/en-US/docs/Web/API/CloseWatcher */
declare const CloseWatcher: (new () => { onclose: (() => void) | null; destroy(): void }) | undefined;

interface Props { /** Is the dock open? */ beside: boolean; /** On windows for which this is true the panel has a place of its own beside the page. There a tap on the page leaves it open */ stays?: string; class?: string; labelledby: string; describedby?: string; gone: () => void; children: (close: () => void) => ComponentChildren }

export function Sheet({ beside, stays, class: more = "", labelledby, describedby, gone, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  // The browser tells us a moment later that the dialog has closed. By then the visitor may have opened the next one: so end once, at once.
  const ended = useRef(false);
  const end = () => {
    if (ended.current) return;
    ended.current = true;
    // The browser gives the reading position back to the button that opened the panel. That button may be gone by then: "Full song" has become
    // a link in the same place, or the dock has its small form, which has fewer buttons.
    if (!from.current?.isConnected) (row.current?.querySelector<HTMLElement>(".full") ?? document.querySelector<HTMLElement>(".dock .line") ?? document.getElementById("title"))?.focus({ preventScroll: true });
    gone();
  };
  const from = useRef(document.activeElement);
  const row = useRef(from.current?.closest(".choices"));
  const close = () => {
    dialog.current?.close(); // before it goes, so that the browser can give the reading position back
    end();
  };

  useLayoutEffect(() => {
    if (!beside) return dialog.current?.showModal();
    dialog.current?.show();
    // What the browser does by itself for a panel that locks the page: Escape and a tap beside it close it. From the first moment on,
    // so not in useEffect, which waits until the panel has been drawn: a quick tap would be lost.
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    // The buttons of the dock look after the panel themselves.
    const tap = (e: Event) => { if (!(stays && matchMedia(stays).matches) && ![dialog.current, document.querySelector(".dock")].some((part) => part?.contains(e.target as Node))) close(); };
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", tap);
    // Without it, Back would leave the page behind the panel, and perhaps end the song and its queue.
    const back = typeof CloseWatcher === "function" ? new CloseWatcher() : undefined;
    if (back) back.onclose = close;
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", tap);
      back?.destroy();
    };
  }, []);

  return (
    <dialog class={`panel ${beside ? "beside" : ""} ${more}`} aria-labelledby={labelledby} aria-describedby={describedby} ref={dialog} onClose={end} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div>{children(close)}</div>
    </dialog>
  );
}
