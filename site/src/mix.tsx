// The page of one mix, and the row of all mixes for "Your songs". A stand-in until the real one comes.
import type { Library } from "./library.ts";
import type { Own } from "./mine.ts";
import type { Page } from "./page.ts";

/** number: from 1. There may be no such mix */
export function MixPage({ number }: { page: Page; lib: Library; own: Own; number: number }) {
  return (
    <section class="list" aria-labelledby="title">
      <div class="board"><h1 id="title" tabIndex={-1}>Mix {number}</h1></div>
    </section>
  );
}

/** The mixes as a row of painted houses, with a heading of their own. Shown by "Your songs" */
export function Mixes({}: { page: Page; lib: Library; own: Own }) {
  return null;
}
