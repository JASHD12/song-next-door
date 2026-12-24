// What the visitor likes, at /?my=taste. A stand-in until the real one comes.
import type { Library } from "./library.ts";
import type { Own } from "./mine.ts";
import type { Page } from "./page.ts";

export function Taste({}: { page: Page; lib: Library; own: Own }) {
  return (
    <section class="list" aria-labelledby="title">
      <div class="board"><h1 id="title" tabIndex={-1}>Your taste</h1></div>
    </section>
  );
}
