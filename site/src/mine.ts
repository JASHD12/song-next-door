// What the visitor keeps on their own device, in one record. It never reaches us. Rule 6 of HANDOVER.md.
// Nothing is written before the visitor has answered, liked or listed something.

const KEY = "song-next-door";
/** Goes up when the notice about YouTube's player says something new. Then every visitor sees it again. */
export const NOTICE = 1;

export interface Mine {
  /** The notice that the visitor agreed to, 0 for none */
  agreed: number;
  /** Our picks go on by themselves when the visitor's own songs are over */
  keep: boolean;
  /** The small form of the player, on phones */
  small: boolean;
}

/** The record as it was written. What is missing or makes no sense is as on the first visit. */
export function readMine(text: string | null): Mine {
  let x: Partial<Record<keyof Mine, unknown>> = {};
  try {
    x = Object(JSON.parse(text ?? "{}"));
  } catch { /* not ours, or broken: begin anew */ }
  return { agreed: typeof x.agreed === "number" ? x.agreed : 0, keep: x.keep === true, small: x.small === true };
}

export function loadMine(): Mine {
  try {
    return readMine(localStorage.getItem(KEY));
  } catch {
    return readMine(null); // the browser does not let us: it all works until the page is closed
  }
}

export function saveMine(mine: Mine): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(mine));
  } catch { /* see above */ }
}
