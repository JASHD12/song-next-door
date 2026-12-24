// The part of the panel behind ⋯ that puts a song into one of the visitor's own lists, and what a list may be called.
// It stands apart from the page of a list (own-list.tsx), which only comes when somebody opens one: see later.tsx.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { MOST, type Own, type OwnList, saved } from "./mine.ts";
import type { Page, Shown } from "./page.ts";

/** So long is a name at most. mine.ts counts its signs, and here every half of a sign counts, so it never cuts what comes from here */
export const LONGEST = MOST.name;
/** So long a line of the panel says "Added" */
const MOMENT = 3000;

/** The beginning of a name. It ends between two letters, never inside one: a Tamil letter or a small picture may be made of several signs. */
function beginning(text: string, most: number): string {
  let end = 0;
  for (const { index, segment } of new Intl.Segmenter().segment(text)) {
    if (index + segment.length > most) break;
    end = index + segment.length;
  }
  return text.slice(0, end).trim();
}

/** What a list is called after somebody has typed this. others: the names of the visitor's other lists, because no two may look the same. */
export function listName(typed: string, others: string[]): string {
  // Signs that turn round the direction of the text would do so with the words beside the name. \p{Cs}: halves of a sign.
  const plain = typed.normalize().replace(/[\p{Bidi_Control}\p{Cs}]/gu, "").replace(/[\s\p{Cc}]+/gu, " ").trim();
  const name = beginning(plain, LONGEST);
  const seen = /[^\p{C}\p{Z}]/u.test(name) ? name : "My list"; // letters that nobody sees are no name
  for (let n = 1; ; n++) {
    const next = n === 1 ? seen : `${beginning(seen, LONGEST - ` ${n}`.length)} ${n}`;
    if (!others.includes(next)) return next;
  }
}

export const nameOf = ({ name }: OwnList) => name;
export const count = (songs: number) => (songs === 1 ? "1 song" : `${songs.toLocaleString("en-IN")} songs`);

/** A field for the name of a list. The reading position goes there. */
export function NameField({ label, name = "", says, done }: { label: string; name?: string; says: string; done: (typed: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);
  return (
    <form class="naming" onSubmit={(e) => { e.preventDefault(); done(input.current?.value ?? ""); }}>
      <label>{label} <input type="text" defaultValue={name} maxLength={LONGEST} autocomplete="off" enterkeyhint="done" ref={input} /></label>
      <button type="submit" class="button strong">{says}</button>
    </form>
  );
}

/** When a song was added last */
const newest = ({ made, songs }: OwnList) => songs.reduce((last, { at }) => Math.max(last, at), made);

/** In the panel of a song: the visitor's lists, ticked where the song already is. A tap adds it or takes it out. */
export function AddToList({ own, song }: { page: Page; own: Own; song: Shown }) {
  const { lists } = own.mine;
  const [naming, setNaming] = useState(false);
  /** What has just happened: a word in the line of its list, and a sentence for the screen reader */
  const [news, tell] = useState<{ list: number; word: string; text: string } | null>(null);
  useEffect(() => {
    if (!news) return;
    const end = setTimeout(() => tell(null), MOMENT);
    return () => clearTimeout(end);
  }, [news]);

  // The list that got a song last stands first: mostly it is the one for the next song too. The order stays as long as the panel is open.
  const [order] = useState(() => new Map(lists.map((list) => [list.id, newest(list)])));
  const time = ({ id }: OwnList) => order.get(id) ?? Infinity; // made since then

  // The field goes when the list is made. Then the reading position is at the new list.
  const made = useRef(0);
  useLayoutEffect(() => {
    if (made.current) document.getElementById(`into-${made.current}`)?.focus();
    made.current = 0;
  });
  const make = (typed: string) => {
    const name = listName(typed, lists.map(nameOf));
    const list = own.make(name, [saved(song)]);
    made.current = list;
    setNaming(false);
    if (list) tell({ list, word: "Added", text: `Added to the new list ${name}.` });
  };

  const tap = ({ id, name, songs }: OwnList, there: boolean) => {
    if (!there && songs.length >= MOST.songs) return tell({ list: id, word: "Full", text: `${name} is full. A list has room for ${MOST.songs} songs.` });
    if (there) own.takeOut(id, song.id);
    else own.addTo(id, saved(song));
    tell({ list: id, word: there ? "Taken out" : "Added", text: there ? `Taken out of ${name}.` : `Added to ${name}.` });
  };

  return (
    <section class="into" aria-labelledby="into">
      <h3 id="into">Add to a list</h3>
      {lists.length >= MOST.lists ? <p class="hint">You have {MOST.lists} lists. That is all there is room for.</p> : naming ? <NameField label="Name of the new list" says="Make list" done={make} /> : (
        <button type="button" class="check" onClick={() => setNaming(true)}><span class="box" aria-hidden="true">+</span> New list</button>
      )}
      <div class="all" role="group" aria-labelledby="into">
        {[...lists].sort((a, b) => time(b) - time(a) || b.made - a.made).map((list) => {
          const there = list.songs.some(({ id }) => id === song.id);
          return (
            <button key={list.id} id={`into-${list.id}`} type="button" class="check" role="checkbox" aria-checked={there} onClick={() => tap(list, there)}>
              <span class="box" /> <bdi>{list.name}</bdi> <span class="count">{news?.list === list.id ? news.word : count(list.songs.length)}</span>
            </button>
          );
        })}
      </div>
      <p class="unseen" role="status">{news?.text}</p>
    </section>
  );
}
