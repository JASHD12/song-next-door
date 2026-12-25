// Where the visitor was in one of their own pages. It stands in the page's step of the browser's history, so Back, Forward and a reload
// find the page as it was left. For the lists of the site page.ts does this. The visitor's pages draw themselves, and their songs may
// stand higher or lower by now, because a song that was opened from "Lately played" is the first one there afterwards.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { Page } from "./page.ts";

export interface Place {
  height?: number;
  /** So many songs were on the page */
  songs?: number;
  /** What stood in its search box */
  text?: string;
  /** The first two lines in sight, and where they began in the window. Two, because one may be the song that was opened: "Lately played" then begins with it */
  lines?: [id: string, top: number][];
}

/** The browser does not say when somebody uses Back or Forward before it is done. So the place is noted when the page has come to rest for so long */
const REST = 150;

const kept = (): Place => Object(history.state);

/** The first lines that begin below the top row, where the page scrolls behind. None while the head of the list is in sight: then new songs above should be seen. */
function linesInSight(): Place["lines"] {
  const under = document.querySelector(".top")?.getBoundingClientRect().bottom ?? 0;
  const lines = [...document.querySelectorAll("[data-line]")];
  const at = lines.findIndex((line) => line.getBoundingClientRect().top >= under);
  return at > 0 ? lines.slice(at, at + 2).map((line) => [line.id, line.getBoundingClientRect().top]) : [];
}

/** Returns what was noted when the visitor left the page, {} on a first visit. more: what to note besides the height. Lines of a list have an id and data-line. */
export function usePlace(page: Page, more: () => Place = () => ({})): Place {
  const [before] = useState(kept);
  const now = useRef(more);
  now.current = more;

  useLayoutEffect(() => {
    const was = before.height ?? 0;
    const heights = (before.lines ?? []).flatMap(([id, top]) => {
      const line = document.getElementById(id);
      return line ? [line.getBoundingClientRect().top + scrollY - top] : [];
    });
    const height = heights.sort((a, b) => Math.abs(a - was) - Math.abs(b - was))[0] ?? was;
    page.look.at = height; // app.tsx goes there after a tap, after Back and after Forward
    scrollTo(0, height); // and nobody else after a reload
  }, []);

  useEffect(() => {
    let rest: ReturnType<typeof setTimeout>;
    const { href } = location;
    const note = () => {
      if (location.href !== href) return; // the browser has gone on to another step, and this page is about to leave
      history.replaceState({ ...kept(), ...now.current(), lines: linesInSight(), height: scrollY }, "");
    };
    const soon = () => {
      clearTimeout(rest);
      rest = setTimeout(note, REST);
    };
    const tap = () => {
      note(); // it may lead away
      soon(); // or change the page
    };
    addEventListener("scroll", soon, { passive: true });
    document.addEventListener("input", soon);
    document.addEventListener("click", tap, true);
    return () => {
      clearTimeout(rest);
      removeEventListener("scroll", soon);
      document.removeEventListener("input", soon);
      document.removeEventListener("click", tap, true);
    };
  }, [location.href]); // the song finder writes each choice into the address of its page
  return before;
}
