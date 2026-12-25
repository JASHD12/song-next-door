// Loads parts.tsx: the panel, "Up next", the dock and the help for the keys. It is asked for as soon as the page is awake, so it does not hold up
// the first picture, and is there before anybody needs it. If it is not, because the connection is slow or gone, the page says so. No button
// stays silent.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { anew } from "./later.tsx";
import { useOnRoot } from "./on-root.ts";
import type { Page } from "./page.ts";

let here: typeof import("./parts.tsx") | null = null;
let coming: Promise<void> | null = null;

/** A wait shorter than this needs no words: they would only flash up */
const SHORT = 400;
export const SLOW = "One moment…";
export const FAILED = "Could not load this. Check your connection.";

/** Loads the file once, unless loading failed. */
function load(page: Page): Promise<void> {
  coming ??= import("./parts.tsx").then((file) => {
    here = file;
    page.arrived(false);
  });
  coming.catch(() => { coming = null; });
  return coming;
}
const early = (page: Page) => load(page).catch(() => { /* whoever needs it asks again, and hears of it */ });

export function useLate(page: Page): void {
  useEffect(() => {
    void early(page);
    // If that did not work, every tap and key tries again. A finger goes down a tenth of a second before the tap counts.
    const sign = () => void early(page);
    for (const kind of ["pointerdown", "keydown"]) addEventListener(kind, sign, { passive: true });
    return () => { for (const kind of ["pointerdown", "keydown"]) removeEventListener(kind, sign); };
  }, []);
}

export function Late({ page }: { page: Page }) {
  if (here) return <here.Parts page={page} />;
  return page.panel || page.helps || page.playing ? <Wait page={page} /> : null;
}

/** The visitor wants something that is still on its way. It stands where the question about keeping does, and looks the same. */
function Wait({ page }: { page: Page }) {
  const [says, say] = useState<"" | typeof SLOW | typeof FAILED>("");
  const from = useRef(document.activeElement as HTMLElement | null);
  const first = useRef<HTMLButtonElement>(null);
  const failed = says === FAILED;
  useOnRoot("wait", says !== "");
  const ask = (tapped: boolean) => {
    say("");
    const slow = setTimeout(() => say((now) => now || SLOW), SHORT);
    load(page).catch(async () => {
      if (!tapped || !(await anew(true, true))) say(FAILED); // anew: some browsers remember that a file was not there
    }).finally(() => clearTimeout(slow));
  };
  useEffect(() => ask(false), []);
  // The visitor has asked for it, so the reading position goes to the way on, and back again.
  useLayoutEffect(() => { if (failed) first.current?.focus({ preventScroll: true }); }, [failed]);
  const back = () => from.current?.focus({ preventScroll: true });

  if (!says) return null;
  return (
    <section class="keep" aria-label="Loading">
      <p role={failed ? "alert" : "status"}>{says}</p>
      <div class="answers">
        {failed && <button type="button" class="button strong" ref={first} onClick={() => { back(); ask(true); }}>Try again</button>}
        <button type="button" class="button" onClick={() => {
          back();
          page.help(false);
          if (page.playing) page.closeDock();
          else page.open(null);
        }}>Close</button>
      </div>
    </section>
  );
}

/** What stands under a list. null: not here yet. false: it did not come, so the list goes without */
export function useNearby(page: Page): typeof import("./related.tsx").Related | null | false {
  const [failed, fail] = useState(false);
  useEffect(() => { load(page).catch(() => fail(true)); }, []);
  return here?.Related ?? (failed ? false : null);
}
