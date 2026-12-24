// A list of songs: in one language, of one decade, by one singer, from one film, or lately on Apple's chart.
import { Arrow } from "./cards.tsx";
import type { Near } from "./lists.ts";
import type { Page, View } from "./page.ts";
import { PlayAll } from "./play-all.tsx";
import { Radio } from "./radio.tsx";
import { Related } from "./related.tsx";
import { SongLine } from "./song.tsx";

export function SongList({ page, list }: { page: Page; list: Extract<View, { at: "list" }> }) {
  const { title, songs, all, order, about, near, rows, seed } = list;
  return (
    <section class="list" aria-labelledby="title">
      <div class="board">
        <h1 id="title" tabIndex={-1}>{title}</h1>
        <p>{all === 1 ? "1 song" : `${all.toLocaleString("en-IN")} songs, ${order}`}</p>
        {about && <p>{about}</p>}
      </div>
      {near.length > 0 && <Decades page={page} near={near} />}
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

/** From a language to its decades, and from a decade to those beside it and back to the language */
const Decades = ({ page, near }: { page: Page; near: Near[] }) => (
  <nav class="near" aria-label="Decades">
    <ul>{near.map(({ text, to, turn }) => <li key={to}><a class={turn} {...page.link(to)}>{turn && <Arrow />}{text}</a></li>)}</ul>
  </nav>
);
