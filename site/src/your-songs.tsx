// "Your songs": the overview of what the visitor keeps on this device. A stand-in until the real one comes.
import type { Library } from "./library.ts";
import type { Own } from "./mine.ts";
import type { Page } from "./page.ts";

export function YourSongs({}: { page: Page; lib: Library; own: Own }) {
  return (
    <section class="list" aria-labelledby="title">
      <div class="board"><h1 id="title" tabIndex={-1}>Your songs</h1></div>
    </section>
  );
}
