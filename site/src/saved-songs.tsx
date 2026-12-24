// The songs that the visitor liked, or that they opened or played lately: newest first, each with a way to take it out.
// What the page has once shown stays where it is until the visitor leaves: a song that is taken out waits there to be put back.
import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { songLink } from "./address.ts";
import { fold } from "./fold.ts";
import type { Library } from "./library.ts";
import { type Own, rowsOf, type Saved } from "./mine.ts";
import type { Page, Shown } from "./page.ts";
import { usePlace } from "./place.ts";
import { Plate, PlayAll } from "./play-all.tsx";
import { FULL } from "./settings.ts";
import { ShareList } from "./share-list.tsx";
import { SongLine } from "./song.tsx";
import { Letter, Start } from "./start.tsx";
import { factsOf } from "./words.ts";

/** A site without full songs does not speak of playing. */
export const NAME_OF: Record<"songs" | "likes" | "lately", string> = { songs: "Your songs", likes: "Liked songs", lately: FULL ? "Lately played" : "Lately opened" };
const EMPTY = {
  likes: "No song lives here yet. Tap Like on one, and it moves in.",
  lately: `Nothing is here yet. Songs that you ${FULL ? "open or play" : "open"} come here, the latest one first.`,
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

export function SavedSongs({ page, lib, own, what }: { page: Page; lib: Library; own: Own; what: "likes" | "lately" }) {
  const before = usePlace(page, () => ({ songs: some, text }));
  const [there] = useState(() => own.mine[what]);
  /** Taken out on this visit to the page */
  const [out] = useState(() => new Set<number>());
  const [text, type] = useState(() => String(before.text ?? "").slice(0, LONGEST));

  const now = useMemo(() => new Set(own.mine[what].map(({ id }) => id)), [own.mine[what]]);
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
  const kept = all.filter(({ id }) => now.has(id));
  const left = kept.length;
  const toggle = (song: Saved) => {
    if (now.has(song.id)) {
      out.add(song.id);
      if (what === "likes") own.unlike(song.id);
      else own.unheard(song.id);
    } else if (what === "likes") own.like(song); // back to where it stood
    else own.heard(song);
  };
  return (
    <section class="list" aria-labelledby="title">
      <div class="board">
        <h1 id="title" tabIndex={-1}>{NAME_OF[what]}</h1>
        <p role="status">{!left ? "No song is left here" : text.trim() ? `${found.length.toLocaleString("en-IN")} of ${songs(all.length)}` : left === 1 ? "1 song" : `${songs(left)}, newest first`}</p>
        {there.length > MANY && (
          <label class="within">
            <span class="unseen">Search in this list</span>
            <input type="search" placeholder="Search in this list" autocomplete="off" maxLength={LONGEST} value={text} onInput={(e) => { type(e.currentTarget.value); show(SOME); }} />
          </label>
        )}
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
                <a class="line" {...page.link(known.page)}>{page.listening?.now === known.row ? <Plate page={page} song={known} n={0} /> : <Letter title={title} colour={known.colour} />}<SongLine facts={known.facts} /></a>
              ) : song.chart ? (
                <a class="line" {...page.link(songLink(song.id, song.chart))}><Letter title={title} /><span><span class="name">{title}</span> <span class="facts"><span>{song.singer}</span></span></span></a>
              ) : (
                <span class="line">
                  <Letter title={title} />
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
      {what === "likes" && <div class="wall c0 send"><div class="choices"><ShareList name="Songs I like" songs={kept} /></div></div>}
    </section>
  );
}

/** The mark of a line, by which place.ts finds it again */
const markOf = (id: number) => `kept-${id}`;

/** What to begin with, instead of an empty page. */
function NoSongsYet({ page, what }: { page: Page; what: "likes" | "lately" }) {
  const view = useMemo(() => page.beginning(), []);
  return (
    <>
      <section class="list" aria-labelledby="title">
        <div class="board">
          <h1 id="title" tabIndex={-1}>{NAME_OF[what]}</h1>
          <p>{EMPTY[what]}</p>
        </div>
      </section>
      {view && <Start page={page} view={view} />}
    </>
  );
}
