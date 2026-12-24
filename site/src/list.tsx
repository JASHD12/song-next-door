// A list of songs: in one language, by one singer, or from one film.
import type { Page, View } from "./page.ts";
import { Plate, PlayAll } from "./play-all.tsx";
import { Radio } from "./radio.tsx";
import { Related } from "./related.tsx";
import { SongLine } from "./song.tsx";

export function SongList({ page, list }: { page: Page; list: Extract<View, { at: "list" }> }) {
  const { title, songs, all, order, rows, seed } = list;
  return (
    <section class="list" aria-labelledby="title">
      <div class="board">
        <h1 id="title" tabIndex={-1}>{title}</h1>
        <p>{all === 1 ? "1 song" : `${all.toLocaleString("en-IN")} songs, ${order}`}</p>
      </div>
      <PlayAll page={page} rows={rows} from={title}>{seed && <Radio page={page} seed={seed} />}</PlayAll>
      <ol class="lines">
        {songs.map((song, i) => (
          <li key={song.id}>
            <a class="line" {...page.link(song.page)}>
              <Plate page={page} song={song} n={i + 1} />
              <SongLine facts={song.facts} />
            </a>
          </li>
        ))}
      </ol>
      {songs.length < all && <button type="button" class="more" onClick={() => page.longer()}>More songs</button>}
      {page.lib && seed && !("song" in seed) && <Related key={JSON.stringify(seed)} page={page} lib={page.lib} what={seed} />}
    </section>
  );
}
