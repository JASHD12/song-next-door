// Under a list of the visitor's own: five songs that fit it, each with its reason and "Add". suggest.ts chooses them.
// No covers here, as in the list itself. Every line is equally high, so that a new song in a place moves none of the others.
import { useEffect, useReducer, useState } from "preact/hooks";
import type { Library } from "./library.ts";
import { MOST, type Own, type OwnList, rowsOf, saved } from "./mine.ts";
import type { Page, Shown } from "./page.ts";
import { SongLine } from "./song.tsx";
import { useStay } from "./stay.ts";
import { Suggested } from "./suggest.ts";
import { reasonText } from "./words.ts";

/** What stands under each list, by its number, until the page is closed */
const all = new WeakMap<Library, Map<number, Suggested>>();

function under(page: Page, lib: Library, own: Own, id: number): Suggested {
  const lists = all.get(lib) ?? new Map<number, Suggested>();
  all.set(lib, lists);
  let found = lists.get(id);
  if (!found) {
    found = new Suggested(lib, (rows) => page.fetched(rows), {
      likes: () => (id ? rowsOf(lib, own.mine.likes) : []),
      heard: () => [...new Set([...page.memory.visit.toReversed(), ...rowsOf(lib, own.mine.lately)])],
      skipped: () => page.memory.skipped,
      device: navigator.languages,
    });
    lists.set(id, found);
  }
  return found;
}

/** list: with the number 0 it is the liked songs, and "Add" means Like */
export function Suggestions({ page, lib, own, list }: { page: Page; lib: Library; own: Own; list: OwnList }) {
  const { id, songs } = list;
  const [, draw] = useReducer((n: number) => n + 1, 0);
  /** For the screen reader */
  const [said, say] = useState("");
  const place = useStay();

  const five = under(page, lib, own, id);
  const rows = rowsOf(lib, songs);
  five.follow(rows);
  const load = () => {
    void five.load().then(() => draw(undefined));
    draw(undefined);
  };
  useEffect(load, [five, rows.join()]);

  const { state, shown } = five;
  const painted = page.painted(shown.map(({ row }) => row));
  const most = id ? MOST.songs : MOST.likes;
  if (songs.length >= most) return <p class="notice">This list is full. It has room for {most.toLocaleString("en-IN")} songs.</p>;

  /** The new song in this place gets the reading position, so that five taps add five songs. */
  const add = (song: Shown, at: number, button: HTMLElement) => {
    place.current = { at: `add-${at}`, top: button.getBoundingClientRect().top };
    if (id) own.addTo(id, saved(song));
    else own.like(saved(song));
    say(`${song.facts.title} is in the list now.`);
  };
  const others = () => {
    five.others();
    say(five.shown.length ? "Here are other songs." : "");
    if (!five.shown.length) place.current = { at: "fits" };
    draw(undefined);
  };
  return (
    <section class="fits" aria-labelledby="fits">
      <h2 id="fits" tabIndex={-1}>{songs.length ? "Songs that fit this list" : "Songs to begin with"}</h2>
      <div class="room" aria-busy={state === "loading" || !state}>
        {state === "failed" ? (
          <div class="notice" role="alert">
            <p>Could not load songs that fit.</p>
            <button type="button" class="button strong" onClick={() => { place.current = { at: "fits" }; load(); }}>Try again</button>
          </div>
        ) : state !== "open" ? <p class="notice" role="status">Looking for songs that fit…</p> : !shown.length ? <p class="notice">That is all we know for this list.</p> : (
          <ul>
            {painted.map((song, i) => (
              <li key={song.id}>
                <a class="line" {...page.link(song.page)}>
                  <span class={`number wall c${song.colour}`} aria-hidden="true">{[...song.facts.title.replace(/[^\p{L}\p{N}]/gu, "")][0]}</span>
                  <span><span id={`fit-${i}`}><SongLine facts={song.facts} /></span><span class="why">{reasonText(lib, { ...shown[i]!, src: "engine" })}</span></span>
                </a>
                <button type="button" id={`add-${i}`} aria-describedby={`fit-${i}`} onClick={(e) => add(song, i, e.currentTarget)}>Add</button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p class="unseen" role="status">{said}</p>
      {state === "open" && shown.length > 0 && <button type="button" class="more" onClick={others}>Five others</button>}
    </section>
  );
}
