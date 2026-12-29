// What the visitor's own pages are made of: the head of a page, pictures drawn from the songs of a list, and a page that is still empty. Its tiles are in thing.tsx.
// Every picture is our own artwork (art.tsx), never a cover, and only to look at: what it shows is written beside it.
import type { ComponentChildren } from "preact";
import { useMemo } from "preact/hooks";
import { Art } from "./art.tsx";
import type { Library } from "./library.ts";
import { rowsOf, type Saved } from "./mine.ts";
import type { Page, Shown } from "./page.ts";

export { BRING, Mark, type Sign, Thing } from "./thing.tsx";

/** The first songs of a list with their colours. Only a few, because a list may be long and a picture is small */
export const useSome = (page: Page, lib: Library, songs: Saved[]): Shown[] => useMemo(() => page.painted(rowsOf(lib, songs.slice(0, 12))), [songs, page.charted]);

/** Songs of different colours first */
const mixed = (songs: Shown[], most: number): Shown[] => {
  const first = songs.filter(({ colour }, i) => songs.findIndex((other) => other.colour === colour) === i);
  return [...first, ...songs.filter((song) => !first.includes(song))].slice(0, most);
};
const Tile = ({ song, form = "" }: { song: Shown; form?: "arch" | "" }) => <Art colour={song.colour} year={song.facts.year} id={song.id} form={form} />;

/** The picture of a list: a house front with up to four windows, each in the colour and the pattern of one of its songs. colour: for a list without songs */
export function Front({ songs, colour }: { songs: Shown[]; colour: number }) {
  const some = mixed(songs, 4);
  return <span class={`windows n${some.length}`}>{some.length ? some.map((song) => <Tile key={song.id} song={song} />) : <Art colour={colour} />}</span>;
}

/** The picture of a mix: three doors, one before the other, each of a song that it is made from */
export const Doors = ({ songs, colour }: { songs: Shown[]; colour: number }) => (
  <span class="doorway">{Array.from({ length: 3 }, (_, i) => mixed(songs, 3)[i]).map((song, i) => (song ? <Tile key={i} song={song} form="arch" /> : <Art key={i} colour={(colour + i) % 6} form="arch" />))}</span>
);

/** The head of a page: its colour fades into the page. picture: beside the title */
export const Head = ({ title, colour, picture, children }: { title: string; colour: number; picture?: ComponentChildren; children?: ComponentChildren }) => (
  <div class={`board mast wall c${colour}`}>
    {picture}
    <div class="front"><h1 id="title" tabIndex={-1}>{title}</h1>{children}</div>
  </div>
);

/** The street of a page that is still empty: five doors. lit: so many of them have light behind them */
const Street = ({ lit }: { lit: number }) => (
  <div class="row-of-doors" aria-hidden="true">
    {[1990, 1950, 0, 1970, 2010].map((year, i) => <span key={i} class={i < lit ? undefined : "dark"}><Art colour={[4, 0, 5, 1, 3][i]!} year={year} form="arch" /></span>)}
  </div>
);

/** An empty page: what will be here, and one way to begin. what: the name of the page. children: one or two sentences. to: the way */
export const Nothing = ({ title, lit = 5, children, action }: { title: string; lit?: number; children: ComponentChildren; action?: ComponentChildren }) => (
  <div class="board nothing">
    <Street lit={lit} />
    <h1 id="title" tabIndex={-1}>{title}</h1>
    {children}
    {action && <div class="act">{action}</div>}
  </div>
);
