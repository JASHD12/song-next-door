// The songs that the visitor liked, and their history: newest first, each with a way to take it out.
// What the page has once shown stays where it is until the visitor leaves: a song that is taken out waits there to be put back.
import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { songLink } from "./address.ts";
import { Art, letterOf, SongArt } from "./art.tsx";
import { fold } from "./fold.ts";
import type { Library } from "./library.ts";
import { type Own, rowsOf, type Saved } from "./mine.ts";
import type { Page, Shown } from "./page.ts";
import { again, type Gone, pastOf, withoutPast, withPast } from "./past.ts";
import { usePlace } from "./place.ts";
import { Mark, Nothing } from "./pieces.tsx";
import { PlayAll } from "./play-all.tsx";
import { FULL } from "./settings.ts";
import { ShareList } from "./share-list.tsx";
import { Shelf } from "./shelf.tsx";
import { SongRow } from "./song.tsx";
import { factsOf } from "./words.ts";

export type What = "likes" | "history";
const COLOUR: Record<What, number> = { likes: 0, history: 4 };

export const NAME_OF: Record<"songs" | What, string> = { songs: "Your songs", likes: "Liked songs", history: "History" };
/** A site without full songs does not speak of playing. */
const EMPTY = {
  likes: "Nothing is here yet. Songs that you like come here, the latest one first.",
  history: `Nothing is here yet. Every song that you open${FULL ? " or play" : ""} comes here, the latest one first.`,
};

/** So many songs at a time */
const SOME = 24;
/** A list with more songs than this gets a search of its own */
const MANY = 20;
/** The longest text to search for, in letters */
const LONGEST = 100;

export const songs = (count: number): string => (count === 1 ? "1 song" : `${count.toLocaleString("en-IN")} songs`);

/** The names of one song as a search sees them: whole, and from every word on, so that "hi ho" finds "Tum Hi Ho" */
interface Names { plain: string; folded: string[] }
export const namesOf = (texts: string[]): Names => ({
  plain: texts.join("\n").toLowerCase(),
  folded: texts.flatMap((text) => text.split(" ").map((_, i, words) => fold(words.slice(i).join(" ")))).filter(Boolean),
});

/** Does a song with these names fit what is typed? All of it is the beginning of one name, or each word is the beginning of any. */
export function fits(text: string): (names: Names) => boolean {
  const whole = fold(text);
  const plain = text.trim().toLowerCase();
  if (!whole) return (names) => names.plain.includes(plain); // Tamil and other letters that fold() does not know
  const words = text.split(/\s+/).map(fold).filter(Boolean);
  return ({ folded }) => {
    const begins = (word: string) => folded.some((name) => name.startsWith(word));
    return begins(whole) || words.every(begins);
  };
}

export function SavedSongs({ page, lib, own, what }: { page: Page; lib: Library; own: Own; what: What }) {
  const before = usePlace(page, () => ({ songs: some, text }));
  const { mine } = own;
  const kept = useMemo(() => (what === "likes" ? mine.likes : pastOf(mine)), [mine.likes, mine.lately, mine.seen]);
  const [there] = useState(kept);
  /** Taken out on this visit to the page */
  const [out] = useState(() => new Set<number>());
  /** What the history held of them */
  const [gone] = useState<Gone>(() => new Map());
  /** Where the visitor was. The last songs of a visit are a part of the history too: "Where you stopped" names them, and our picks follow them */
  const [was] = useState(() => ({ stopped: page.stopped, visit: page.memory.visit }));
  const [text, type] = useState(() => String(before.text ?? "").slice(0, LONGEST));

  const now = useMemo(() => new Set(kept.map(({ id }) => id)), [kept]);
  // A song that went in another tab, with everything else perhaps, goes here too.
  const all = there.filter(({ id }) => now.has(id) || out.has(id));
  const names = useRef(new Map<number, Names>()).current;
  const found = useMemo(() => {
    if (!text.trim()) return all;
    const fit = fits(text);
    return all.filter(({ id, title, singer }) => {
      let known = names.get(id);
      if (!known) {
        const row = lib.shop.rowOf.get(id);
        const facts = row === undefined ? null : factsOf(lib, row);
        names.set(id, (known = namesOf(facts ? [facts.title, facts.film, ...facts.singers] : [title, singer])));
      }
      return fit(known);
    });
  }, [text, all.length]);
  const [some, show] = useState(() => {
    const marks = (before.lines ?? []).map(([id]) => found.findIndex((song) => markOf(song.id) === id) + 1);
    return Math.max(SOME, Number(before.songs) || 0, ...marks);
  });

  // After "More songs" the reading position goes to the first of them, because the button moves down or goes.
  const list = useRef<HTMLOListElement>(null);
  const next = useRef(0);
  useLayoutEffect(() => {
    if (next.current) list.current?.children[next.current]?.querySelector<HTMLElement>("a, button")?.focus({ preventScroll: true });
    next.current = 0;
  }, [some]);

  // Each song is painted once, so that no colour changes while the visitor searches.
  const painted = useRef(new Map<number, Shown>()).current;
  const onPage = found.slice(0, some);
  for (const song of page.painted(rowsOf(lib, onPage.filter(({ id }) => !painted.has(id))))) painted.set(song.id, song);

  if (!all.length) return <NoSongsYet page={page} what={what} />;
  const shared = all.filter(({ id }) => now.has(id));
  const left = shared.length;
  const toggle = (song: Saved) => {
    if (now.has(song.id)) {
      out.add(song.id);
      if (what === "likes") own.unlike(song.id);
      else forget([song.id]);
    } else if (what === "likes") own.like(song); // back to where it stood
    else back([song.id]);
  };
  const idOf = (row: number) => lib.shop.song(row).id;
  const forget = (ids: number[]) => {
    const those = new Set(ids);
    page.memory = { ...page.memory, visit: page.memory.visit.filter((row) => !those.has(idOf(row))) };
    const visit = page.stopped?.visit;
    if (page.stopped && visit) page.stopped = { ...page.stopped, visit: { ...visit, songs: visit.songs.filter(({ id }) => !those.has(id)) } };
    own.change((mine) => withoutPast(mine, those, gone));
  };
  const back = (ids: number[]) => {
    page.memory = { ...page.memory, visit: again(was.visit, page.memory.visit, ids, idOf) };
    const visit = was.stopped?.visit;
    if (page.stopped && visit) page.stopped = { ...page.stopped, visit: { ...visit, songs: again(visit.songs, page.stopped.visit?.songs ?? [], ids, ({ id }) => id) } };
    own.change((mine) => withPast(mine, ids, gone));
  };
  /** The whole history, and back again as long as the visitor stays here */
  const clear = () => {
    const ids = all.map(({ id }) => id);
    if (!left) return back(ids);
    for (const id of ids) out.add(id);
    forget(ids);
  };
  return (
    <section class="list" aria-labelledby="title">
      <div class={`board mast wall c${COLOUR[what]}`}>
        <Picture what={what} />
        <div class="front">
        <h1 id="title" tabIndex={-1}>{NAME_OF[what]}</h1>
        <p role="status">{!left ? "No song is left here" : text.trim() ? `${found.length.toLocaleString("en-IN")} of ${songs(all.length)}` : left === 1 ? "1 song" : `${songs(left)}, newest first`}</p>
        {there.length > MANY && (
          <label class="within">
            <span class="unseen">Search in this list</span>
            <input type="search" placeholder="Search in this list" autocomplete="off" maxLength={LONGEST} value={text} onInput={(e) => { type(e.currentTarget.value); show(SOME); }} />
          </label>
        )}
        </div>
        <div class="choices">
          {what === "likes" ? <ShareList name="Songs I like" songs={shared} /> : <button type="button" onClick={clear}>{left ? "Clear history" : "Put everything back"}</button>}
        </div>
      </div>
      <PlayAll page={page} rows={rowsOf(lib, found.filter(({ id }) => now.has(id)))} from={NAME_OF[what]} />
      {!found.length && <p class="notice">No song here fits. Try another word.</p>}
      <ol class="lines mine" ref={list}>
        {onPage.map((song) => {
          const known = painted.get(song.id);
          const here = now.has(song.id);
          const title = known?.facts.title ?? song.title;
          return (
            <li key={song.id} id={markOf(song.id)} data-line class={here ? "" : "gone"}>
              {known ? (
                <SongRow page={page} song={known} />
              ) : song.chart ? (
                <a class="line" {...page.link(songLink(song.id, song.chart))}><Blank title={title} /><span><span class="name">{title}</span> <span class="facts"><span>{song.singer}</span></span></span></a>
              ) : (
                <span class="line">
                  <Blank title={title} />
                  {/* The songs of the chart come a little later than the others. Until then we do not know if it is one of them */}
                  <span><span class="name">{title}</span> <span class="facts"><span>{song.singer}</span> <span class={page.indian ? "" : "early"}>Not in our list any more</span></span></span>
                </span>
              )}
              <button type="button" aria-label={`${here ? "Remove" : "Put back"} ${title}`} onClick={() => toggle(song)}>{here ? "Remove" : "Put back"}</button>
            </li>
          );
        })}
      </ol>
      {some < found.length && <button type="button" class="more" onClick={() => { next.current = some; show(some + SOME); }}>More songs</button>}
    </section>
  );
}

/** The mark of a line, by which place.ts finds it again */
const markOf = (id: number) => `kept-${id}`;

/** The tile of a song that we do not have (yet): without a colour */
export const Blank = ({ title }: { title: string }) => <Art colour={-1}>{letterOf(title)}</Art>;

/** A heart within a heart, as the door within a door in public/art.svg */
export const Heart = () => (
  <svg class="heart" viewBox="0 0 24 24" aria-hidden="true">{[1, 0.72, 0.44].map((size) => <path key={size} transform={`translate(12 12.500) scale(${size}) translate(-12 -12.500)`} d="M12 20.500S3.500 15.500 3.500 9.500a4.500 4.500 0 0 1 8.500-2 4.500 4.500 0 0 1 8.500 2c0 6-8.500 11-8.500 11z" />)}</svg>
);
const Picture = ({ what }: { what: What }) => (what === "likes" ? <span class="picture"><Heart /></span> : <Mark sign="clock" colour={COLOUR[what]} />);

/** The first page of a list that is still empty, and songs to begin with. */
function NoSongsYet({ page, what }: { page: Page; what: What }) {
  return (
    <>
      <section class="list" aria-labelledby="title">
        <Nothing title={NAME_OF[what]} action={<a class="button strong" {...page.link("/")}>Find songs</a>}><p>{EMPTY[what]}</p></Nothing>
      </section>
      <Beginning page={page} />
    </>
  );
}

/** Six songs to begin with, instead of an empty page */
export function Beginning({ page }: { page: Page }) {
  const view = useMemo(() => page.beginning(), []);
  return view && (
    <Shelf id="examples" title="Or begin with one of these" kind="beginnings">
      {view.songs.map((song) => (
        <li key={song.id}><a class="thing" {...page.link(song.page)}><SongArt song={song} /><span><span class="name">{song.facts.title}</span> <span class="says">{song.facts.singers[0]}</span></span></a></li>
      ))}
    </Shelf>
  );
}
