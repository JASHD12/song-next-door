// What "Mix songs" and "From song to song" have in common: a field that finds a song, the chosen songs, and what can be done with the result.
import { useEffect, useMemo, useState } from "preact/hooks";
import { count, listName, nameOf } from "./add-to-list.tsx";
import { LONGEST, myPage } from "./address.ts";
import { SongArt } from "./art.tsx";
import { fold } from "./fold.ts";
import { kindOf } from "./kind.ts";
import type { Library } from "./library.ts";
import { MOST, type Own, rowsOf, saved } from "./mine.ts";
import type { Page, Shown } from "./page.ts";
import { NAME } from "./settings.ts";
import { share } from "./share.ts";
import { SongLine, SongRow } from "./song.tsx";
import { useStay } from "./stay.ts";
import { buttonLanguages, nothingFound } from "./words.ts";

/** So many songs under the field */
const SONGS = 5;
/** So long a song of a link may be one of the chart, which comes a moment after the others. The same as in page.ts */
const PATIENCE = 3000;

/** The rows of these Apple numbers, -1 for a song that we do not have. null: it may still come with the chart. */
export function useRows(page: Page, lib: Library, ids: number[]): number[] | null {
  const [late, wait] = useState(false);
  const rows = ids.map((id) => lib.shop.rowOf.get(id) ?? -1);
  const open = !late && !page.indian && ids.some((id, i) => id && rows[i]! < 0);
  useEffect(() => {
    if (!open) return;
    const end = setTimeout(() => wait(true), PATIENCE);
    return () => clearTimeout(end);
  }, [open]);
  return open ? null : rows;
}

/** A field that finds one song. id: of the field, so that the reading position can go there. out: rows that are chosen already. begins: before anybody types, a few songs to tap */
export function ChooseSong({ page, lib, id, label, out, take, begins }: { page: Page; lib: Library; id: string; label: string; out: number[]; begins: boolean; take: (row: number) => void }) {
  const [text, type] = useState("");
  const songs = useMemo(() => page.painted(text.trim() ? lib.index.find(text, SONGS + out.length).filter((row) => !out.includes(row)).slice(0, SONGS) : []), [text, out.join(), page.charted]);
  // What this visitor likes or played, else the songs that the start page begins with
  const some = useMemo(() => {
    if (!begins) return [];
    const { likes = [], lately = [] } = page.own?.mine ?? {};
    const rows = [...rowsOf(lib, [...likes.slice(0, SONGS), ...lately.slice(0, SONGS)]), ...(page.beginning()?.songs.map(({ row }) => row) ?? [])];
    return page.painted([...new Set(rows)].filter((row) => !out.includes(row)).slice(0, SONGS));
  }, [begins, out.join()]);
  const nothing = text.trim() && !songs.length ? (kindOf(text, buttonLanguages(lib), lib.places.singers, false) ? "This field finds songs, films and singers by their names." : nothingFound(text, fold(text))) : "";
  const choose = (row: number) => { type(""); take(row); };
  return (
    <div class="pick">
      <form class="naming" role="search" aria-label={label} onSubmit={(e) => { e.preventDefault(); if (songs[0]) choose(songs[0].row); }}>
        <label>{label} <input id={id} type="search" placeholder="Song, film or singer" autocomplete="off" autocapitalize="off" spellcheck={false} enterkeyhint="done" maxLength={LONGEST} value={text} onInput={(e) => type(e.currentTarget.value)} /></label>
      </form>
      <p class={nothing ? "hint" : "unseen"} role="status">{nothing || (songs.length ? `${count(songs.length)} found` : "")}</p>
      {!text.trim() && some.length > 0 && <p id={`${id}-some`} class="hint">Or take one of these:</p>}
      {(text.trim() ? songs : some).length > 0 && (
        <ul {...(text.trim() ? { "aria-label": "Songs" } : { "aria-labelledby": `${id}-some` })}>
          {(text.trim() ? songs : some).map((song) => <li key={song.id}><button type="button" class="line" onClick={() => choose(song.row)}><SongArt song={song} /><SongLine facts={song.facts} /></button></li>)}
        </ul>
      )}
    </div>
  );
}

/** A chosen song, with the button that takes it away */
export const Picked = ({ page, song, id, says, away }: { page: Page; song: Shown; id: string; says: string; away: () => void }) => (
  <>
    <SongRow page={page} song={song} />
    <button type="button" id={id} aria-label={`${says} ${song.facts.title}`} onClick={away}>{says}</button>
  </>
);

/** "Keep as a list" and "Share". name: of the list, and what stands beside the link */
export function KeepOrShare({ page, own, name, rows }: { page: Page; own: Own; name: string; rows: number[] }) {
  /** The list that the visitor made of it. null: not yet. 0: there are too many lists */
  const [list, keep] = useState<number | null>(null);
  const [said, say] = useState("");
  const kept = own.mine.lists.find(({ id }) => id === list);
  const place = useStay();
  const make = () => {
    place.current = { at: "kept" };
    keep(own.make(listName(name, own.mine.lists.map(nameOf)), page.painted(rows).map(saved)));
  };
  return (
    <div class="do">
      {kept ? <a id="kept" class="button" {...page.link(myPage(`list-${kept.id}`))}>Kept. Open your list</a> : <button type="button" class="button" onClick={make}>Keep as a list</button>}
      <button type="button" class="button" onClick={() => void share(`${name} | ${NAME}`, location.href, name).then(say)}>Share</button>
      <span role="status">{said}</span>
      {list === 0 && <p role="alert">You have {MOST.lists} lists already. Delete one, then there is room.</p>}
    </div>
  );
}

/** "Tum Hi Ho, Kesariya and Raabta" */
export const namesOf = (songs: Shown[]): string => songs.map(({ facts }) => facts.title).join(", ").replace(/, ([^,]*)$/, " and $1");

/** Writes the choice into the address without a new step: Back leads to the page before, not through every choice. */
export const write = (address: string) => history.replaceState(history.state, "", address);
