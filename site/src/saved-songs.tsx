// The songs that the visitor liked, or played lately. A stand-in until the real one comes.
import type { Library } from "./library.ts";
import type { Own } from "./mine.ts";
import type { Page } from "./page.ts";
import { FULL } from "./settings.ts";

/** A site without full songs does not speak of playing. */
export const NAME_OF: Record<"songs" | "likes" | "lately", string> = { songs: "Your songs", likes: "Liked songs", lately: FULL ? "Lately played" : "Lately opened" };

export function SavedSongs({ what }: { page: Page; lib: Library; own: Own; what: "likes" | "lately" }) {
  return (
    <section class="list" aria-labelledby="title">
      <div class="board"><h1 id="title" tabIndex={-1}>{NAME_OF[what]}</h1></div>
    </section>
  );
}
