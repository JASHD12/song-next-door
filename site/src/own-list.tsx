// A list that the visitor has made, and the part of the panel that puts a song into one. A stand-in until the real one comes.
import type { Library } from "./library.ts";
import type { Own } from "./mine.ts";
import type { Page, Shown } from "./page.ts";

/** id: the number of the list. It may be gone */
export function OwnListPage({ own, id }: { page: Page; lib: Library; own: Own; id: number }) {
  return (
    <section class="list" aria-labelledby="title">
      <div class="board"><h1 id="title" tabIndex={-1}>{own.mine.lists.find((list) => list.id === id)?.name ?? "This list is gone"}</h1></div>
    </section>
  );
}

/** In the panel behind ⋯ */
export function AddToList({}: { page: Page; own: Own; song: Shown }) {
  return null;
}
