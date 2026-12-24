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
  /** The first line in sight, and where it began in the window */
  line?: [id: string, top: number];
}

/** The browser does not say when somebody uses Back or Forward before it is done. So the place is noted when the page has come to rest for so long */
const REST = 150;

const kept = (): Place => Object(history.state);

/** The first line that begins below the top row, where the page scrolls behind. None while the head of the list is in sight: then new songs above should be seen. */
function lineInSight(): Place["line"] {
  const under = document.querySelector(".top")?.getBoundingClientRect().bottom ?? 0;
  const lines = [...document.querySelectorAll("[data-line]")];
  const at = lines.findIndex((line) => line.getBoundingClientRect().top >= under);
  const line = lines[at];
  return line && at > 0 ? [line.id, line.getBoundingClientRect().top] : undefined;
}

/** Returns what was noted when the visitor left the page, {} on a first visit. more: what to note besides the height. Lines of a list have an id and data-line. */
export function usePlace(page: Page, more: () => Place = () => ({})): Place {
  const [before] = useState(kept);
  const now = useRef(more);
  now.current = more;

  useLayoutEffect(() => {
    const [id = "", top = 0] = before.line ?? [];
    const line = document.getElementById(id);
    const height = line ? line.getBoundingClientRect().top + scrollY - top : (before.height ?? 0);
    page.look.at = height; // app.tsx goes there after a tap, after Back and after Forward
    scrollTo(0, height); // and nobody else after a reload
  }, []);

  useEffect(() => {
    let rest: ReturnType<typeof setTimeout>;
    const note = () => history.replaceState({ ...kept(), ...now.current(), line: lineInSight(), height: scrollY }, "");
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
  }, []);
  return before;
}
