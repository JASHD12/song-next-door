// The page of one mix. A stand-in until the real one comes.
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
