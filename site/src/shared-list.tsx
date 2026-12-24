// A list that somebody shares by a link. A stand-in until the real one comes.
import type { Library } from "./library.ts";
import type { Own } from "./mine.ts";
import type { Page } from "./page.ts";

/** What it shows stands in location.hash: see list-link.ts */
export function SharedList({}: { page: Page; lib: Library; own: Own }) {
  return (
    <section class="list" aria-labelledby="title">
      <div class="board"><h1 id="title" tabIndex={-1}>A shared list</h1></div>
    </section>
  );
}
