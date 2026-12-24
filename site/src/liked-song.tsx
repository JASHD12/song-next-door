// Behind "More" in the dock: a like for the song that plays. It says whose list it is, because "Like" beside YouTube's player could be taken
// for YouTube's own.
import { type Own, saved } from "./mine.ts";
import type { Page, Shown } from "./page.ts";

export function LikedSong({ page, own, song }: { page: Page; own: Own; song: Shown }) {
  const on = page.likes(song.id);
  return (
    <div class="into">
      <button type="button" class="check" role="checkbox" aria-checked={on} onClick={() => (on ? own.unlike(song.id) : own.like(saved(song)))}><span class="box" /> In your liked songs</button>
    </div>
  );
}
