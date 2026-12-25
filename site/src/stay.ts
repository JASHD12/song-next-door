// For buttons that change the list they stand in: where the reading position goes, and that the page does not jump under the finger.
import type { RefObject } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";

/** at: the id of the element that gets the reading position. top: so high in the window stood the button that was tapped, and there `at` goes */
export interface Place { at: string; top?: number }

/** Put a place into this just before the change. It counts for the next drawing, once. */
export function useStay(): RefObject<Place | null> {
  const place = useRef<Place | null>(null);
  const aim = useRef(0);
  useLayoutEffect(() => {
    const next = place.current;
    const there = next && document.getElementById(next.at);
    place.current = null;
    if (!there) return;
    there.focus({ preventScroll: true });
    if (next.top === undefined) there.scrollIntoView({ block: "nearest" });
    else {
      // A window scrolls by whole pixels only. After many taps on the same place the rests would add up, so it keeps the height of the first.
      if (Math.abs(next.top - aim.current) >= 1) aim.current = next.top;
      scrollBy(0, there.getBoundingClientRect().top - aim.current);
    }
  });
  return place;
}
