// Says on <html> what is on the page now, for the parts of the style sheet that go by it. Never :has() on <html>, <body>, #app or <main> instead:
// with that the browser goes through the whole page again for each letter typed into the search. A unit test (look.spec.ts) looks for it.
import { useLayoutEffect } from "preact/hooks";

/** <html> has the class "has-bar" as long as the part of the page that says useOnRoot("bar") is there, and on. No other class begins like that. */
export function useOnRoot(part: string, on = true): void {
  useLayoutEffect(() => {
    if (!on) return;
    const { classList } = document.documentElement;
    const name = `has-${part}`;
    classList.add(name);
    return () => classList.remove(name);
  }, [part, on]);
}
