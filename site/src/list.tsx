// A list of songs: in one language, by one singer, or from one film.
import type { Page, View } from "./page.ts";
import { PlayAll } from "./play-all.tsx";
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
      <PlayAll page={page} rows={rows} />
      {seed && <Radio page={page} seed={seed} />}
      <ol class="lines">
        {songs.map((song, i) => (
          <li key={song.id}>
            <a class="line" {...page.link(song.page)}>
              <span class={`number wall c${song.colour}`} aria-hidden="true">{i + 1}</span>
              <SongLine facts={song.facts} />
            </a>
          </li>
        ))}
      </ol>
      {songs.length < all && <button type="button" class="more" onClick={() => page.longer()}>More songs</button>}
      {page.lib && seed && "singer" in seed && <Related page={page} lib={page.lib} singer={seed.singer} />}
    </section>
  );
}
