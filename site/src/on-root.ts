// Says on <html> what is on the page now, for the parts of the style sheet that go by it. Never :has() on <html>, <body>, #app or <main> instead:
// with that the browser goes through the whole page again for each letter typed into the search. A unit test (look.spec.ts) looks for it.
import { useLayoutEffect } from "preact/hooks";

/** The class is there as long as this part of the page is, and on. */
export function useOnRoot(name: string, on = true): void {
  useLayoutEffect(() => {
    if (!on) return;
    const { classList } = document.documentElement;
    classList.add(name);
    return () => classList.remove(name);
  }, [name, on]);
}
