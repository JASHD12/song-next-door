// What the visitor's own pages are made of: the head of a page, pictures drawn from the songs of a list, tiles, and a page that is still empty.
// Every picture is our own artwork (art.tsx), never a cover, and only to look at: what it shows is written beside it.
import type { ComponentChildren, JSX } from "preact";
import { useMemo } from "preact/hooks";
import { type My, myPage } from "./address.ts";
import { Art } from "./art.tsx";
import type { Library } from "./library.ts";
import { rowsOf, type Saved } from "./mine.ts";
import type { Page, Shown } from "./page.ts";

/** Drawn for this site, 24 by 24 */
const SIGNS = {
  play: <><path d="M5 21V11a7 7 0 0 1 14 0v10z" /><path d="M10 12.500v5l4.500-2.500z" class="full" /></>,
  clock: <><circle cx="12" cy="12" r="8.500" /><path d="M12 7v5l3.500 2" /></>,
  bars: <path d="M4 20.500h16M6.500 17v-5M12 17V4.500M17.500 17V8.500" />,
  singer: <><circle cx="12" cy="8" r="4.500" /><path d="M4 20.500a8 8 0 0 1 16 0" /></>,
  sun: <><circle cx="12" cy="12" r="4.500" /><path d="M12 1.500v3M12 19.500v3M1.500 12h3M19.500 12h3M4.600 4.600l2 2M17.400 17.400l2 2M4.600 19.400l2-2M17.400 6.600l2-2" /></>,
  find: <><circle cx="10.500" cy="10.500" r="6.500" /><path d="M15.500 15.500 21 21" /></>,
  blend: <><circle cx="8.500" cy="12" r="6" /><circle cx="15.500" cy="12" r="6" /></>,
  way: <><circle cx="5" cy="18.500" r="2.500" /><circle cx="19" cy="5.500" r="2.500" /><path d="M7.500 18.500H14a3.250 3.250 0 0 0 0-6.500h-4a3.250 3.250 0 0 1 0-6.500h6.500" /></>,
  bring: <path d="M12 3.500V15M7 10.500l5 5 5-5M4 20.500h16" />,
} satisfies Record<string, JSX.Element>;
export type Sign = keyof typeof SIGNS;

/** A sign on a small tile in one of the six colours */
export const Mark = ({ sign, colour }: { sign: Sign; colour: number }) => (
  <span class={`mark-tile c${colour}`} aria-hidden="true"><svg viewBox="0 0 24 24">{SIGNS[sign]}</svg></span>
);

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

/** A page or list as a tile: its picture, its name, and a quiet line */
export const Thing = ({ page, what, name, says, picture, kind = "" }: { page: Page; what: My; name: string; says: string; picture: ComponentChildren; kind?: string }) => (
  <a class={`thing ${kind}`} {...page.link(myPage(what))}>
    {picture}
    <span><span class="name"><bdi>{name}</bdi></span>{" "}<span class="says">{says}</span></span>
  </a>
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
