// The reading position of people who use the keyboard or a screen reader, where a part of the page goes by itself, for example because the
// next song begins. The browser would drop it to the very beginning of the page. For what goes by a tap: stay.ts.
import type { RefObject } from "preact";
import { useLayoutEffect } from "preact/hooks";

/** If the reading position was in this box, and has gone with what stood there, `back` gives it a new place. */
export function useKept(box: RefObject<HTMLElement | null>, back: () => void): void {
  const inside = Boolean(box.current?.contains(document.activeElement)); // before this drawing
  useLayoutEffect(() => {
    if (inside && document.activeElement === document.body) back();
  });
}
