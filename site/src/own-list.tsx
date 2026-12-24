// A list that the visitor has made: its page, and the part of the panel behind ⋯ that puts a song into one. mine.ts keeps the lists.
// Their names are typed by somebody, or came with a link: they are only ever shown as text. No covers here: Apple's stay on the cards.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { myPage } from "./address.ts";
import type { Library } from "./library.ts";
import { listLink } from "./list-link.ts";
import { type Own, type OwnList, rowsOf, type Saved, saved } from "./mine.ts";
import type { Page, Shown } from "./page.ts";
import { PlayAll } from "./play-all.tsx";
import { NAME } from "./settings.ts";
import { share } from "./share.ts";
import { sign } from "./sign.ts";
import { ROOM, Row, SongLine } from "./song.tsx";
import { Suggestions } from "./suggest.tsx";
import { COLOURS } from "./wall.ts";

/** So long is a name at most */
export const LONGEST = 80;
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
  // Signs that turn round the direction of the text would do so with the words beside the name.
  const plain = typed.normalize().replace(/\p{Bidi_Control}/gu, "").replace(/[\s\p{Cc}]+/gu, " ").trim();
  const name = beginning(plain, LONGEST);
  const seen = /[^\p{C}\p{Z}]/u.test(name) ? name : "My list"; // letters that nobody sees are no name
  for (let n = 1; ; n++) {
    const next = n === 1 ? seen : `${beginning(seen, LONGEST - ` ${n}`.length)} ${n}`;
    if (!others.includes(next)) return next;
  }
}

const nameOf = ({ name }: OwnList) => name;
const count = (songs: number) => (songs === 1 ? "1 song" : `${songs.toLocaleString("en-IN")} songs`);

/** The classes for a name on its wall. It may be longer than any title of ours: then it takes more lines, in the smallest letters that the style sheet has. */
export const nameSign = (name: string): string => sign(name, ROOM.song).replace(/ s([0-6](-5)?|7)$/, " s7-5");

/** A field for the name of a list. The reading position goes there. */
function NameField({ label, name = "", says, done }: { label: string; name?: string; says: string; done: (typed: string) => void }) {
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
    tell({ list, word: "Added", text: `Added to the new list ${name}.` });
  };

  const tap = ({ id, name }: OwnList, there: boolean) => {
    if (there) own.takeOut(id, song.id);
    else own.addTo(id, saved(song));
    tell({ list: id, word: there ? "Taken out" : "Added", text: there ? `Taken out of ${name}.` : `Added to ${name}.` });
  };

  return (
    <section class="into" aria-labelledby="into">
      <h3 id="into">Add to a list</h3>
      {naming ? <NameField label="Name of the new list" says="Make list" done={make} /> : (
        <button type="button" class="check" onClick={() => setNaming(true)}><span class="box" aria-hidden="true">+</span> New list</button>
      )}
      <div class="all" role="group" aria-labelledby="into">
        {[...lists].sort((a, b) => time(b) - time(a) || b.id - a.id).map((list) => {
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

/** id: the number of the list. It may be gone, or on another device */
export function OwnListPage({ page, lib, own, id }: { page: Page; lib: Library; own: Own; id: number }) {
  const list = own.mine.lists.find((l) => l.id === id);
  if (list) return <TheList page={page} lib={lib} own={own} list={list} />;
  return (
    <section class="list" aria-labelledby="title">
      <div class="board"><h1 id="title" tabIndex={-1}>This list is not here</h1></div>
      <div class="notice">
        <p>A list stays on the device where it was made. To give it to somebody, open it there and tap "Share this list".</p>
        <a class="button strong" {...page.link(myPage("songs"))}>Your songs</a>
      </div>
    </section>
  );
}

function TheList({ page, lib, own, list }: { page: Page; lib: Library; own: Own; list: OwnList }) {
  const { id, name, songs } = list;
  const [editing, edit] = useState(false);
  /** What stands open under the wall: the field for another name, or the question before the list goes */
  const [open, setOpen] = useState<"" | "name" | "end">("");
  /** For the screen reader */
  const [said, say] = useState("");
  const opener = useRef<HTMLElement | null>(null);
  const toggle = (what: "name" | "end") => (e: { currentTarget: HTMLElement }) => {
    opener.current = e.currentTarget;
    setOpen(open === what ? "" : what);
  };
  /** Back to the button that opened it */
  const shut = () => {
    setOpen("");
    opener.current?.focus();
  };
  const rename = (typed: string) => {
    const now = listName(typed, own.mine.lists.filter((l) => l.id !== id).map(nameOf));
    own.rename(id, now);
    say(`The list is called ${now} now.`);
    shut();
  };
  const drop = () => {
    own.drop(id);
    page.instead(myPage("songs"));
  };

  return (
    <section class="list own" aria-labelledby="title">
      <div class={`wall c${id % COLOURS}`}>
        <div class="front">
          <h1 id="title" class={`sign ${nameSign(name)}`} tabIndex={-1}><bdi>{name}</bdi></h1>
          <p>{songs.length ? count(songs.length) : "No songs yet"}</p>
        </div>
        <div class="choices">
          {editing ? (
            <>
              <button type="button" aria-expanded={open === "name"} onClick={toggle("name")}>Rename</button>
              <button type="button" aria-expanded={open === "end"} onClick={toggle("end")}>Delete this list</button>
            </>
          ) : songs.length > 0 && <ShareList list={list} />}
          <button key="edit" type="button" onClick={() => { edit(!editing); setOpen(""); }}>{editing ? "Done" : "Edit"}</button>
        </div>
      </div>
      {open && (
        <div class="aside" onKeyDown={(e) => { if (e.key === "Escape") shut(); }}>
          {open === "name" ? <NameField label="Name of the list" name={name} says="Save" done={rename} /> : <Sure name={name} yes={drop} no={shut} />}
        </div>
      )}
      {!editing && <PlayAll page={page} rows={rowsOf(lib, songs)} />}
      <Lines page={page} lib={lib} own={own} list={list} sorting={editing} say={say} />
      <p class="unseen" role="status">{said}</p>
      <Suggestions page={page} lib={lib} own={own} list={list} />
    </section>
  );
}

/** The second question before a list goes */
function Sure({ name, yes, no }: { name: string; yes: () => void; no: () => void }) {
  const question = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => question.current?.focus(), []);
  return (
    <div role="group" aria-labelledby="sure">
      <p id="sure" tabIndex={-1} ref={question}>Delete <b><bdi>{name}</bdi></b> from this device? There is no way back.</p>
      <div class="answers">
        <button type="button" class="button strong" onClick={yes}>Delete</button>
        <button type="button" class="button" onClick={no}>Keep it</button>
      </div>
    </div>
  );
}

function ShareList({ list }: { list: OwnList }) {
  const [said, say] = useState("");
  const tap = async () => say(await share(`${list.name} | ${NAME}`, location.origin + listLink(list)));
  const long = said.startsWith("Copy");
  return (
    <>
      <button type="button" onClick={() => void tap()}>{said && !long ? said : "Share this list"}</button>
      <span class={long ? "said" : "unseen"} role="status">{said}</span>
    </>
  );
}

/** The songs as numbered lines. sorting: with buttons that move them and take them out */
function Lines({ page, lib, own, list, sorting, say }: { page: Page; lib: Library; own: Own; list: OwnList; sorting: boolean; say: (text: string) => void }) {
  const { id, songs } = list;

  /**
   * Where the reading position goes after the next change. top: so high in the window stood the button that was tapped, and there it
   * stays. So five taps on "Up" move one song by five places, and not two songs back and forth.
   */
  const place = useRef<{ at: string; top?: number } | null>(null);
  useLayoutEffect(() => {
    const next = place.current;
    const there = next && document.getElementById(next.at);
    place.current = null;
    if (!there) return;
    there.focus({ preventScroll: true });
    if (next.top === undefined) there.scrollIntoView({ block: "nearest" });
    else scrollBy(0, there.getBoundingClientRect().top - next.top);
  });

  // The page is drawn anew at every occasion, and a list may be long: its lines only when they change.
  const lines = useMemo(() => {
    const here = new Map(page.painted(rowsOf(lib, songs)).map((song) => [song.id, song]));
    const move = (song: Saved, from: number, to: number, button: HTMLElement) => {
      place.current = { at: button.id, top: button.getBoundingClientRect().top };
      own.move(id, from, to);
      say(`${song.title} is number ${to + 1} now.`);
    };
    const remove = (song: Saved, at: number) => {
      const next = songs[at + 1] ?? songs[at - 1];
      place.current = { at: next ? `Remove-${next.id}` : "empty" };
      own.takeOut(id, song.id);
      say(`${song.title} is out of this list.`);
    };
    return songs.map((song, i) => {
      const now = here.get(song.id);
      const inside = (
        <>
          <span class={now ? `number wall c${now.colour}` : "number"} aria-hidden="true">{i + 1}</span>
          <span id={`own-${song.id}`}>{now && now.row < lib.shop.shipped ? <SongLine facts={now.facts} /> : <Kept song={song} gone={page.charted && !now} explicit={now?.facts.explicit ?? false} />}</span>
        </>
      );
      if (!sorting) return <li key={song.id}>{now ? <a class="line" {...page.link(now.page)}>{inside}</a> : <span class="line">{inside}</span>}</li>;
      // Off, but still in reach at the ends of the list: a button that vanished would take the reading position with it.
      const button = (word: "Up" | "Down" | "Remove", off: boolean, tap: (button: HTMLElement) => void) => (
        <button type="button" id={`${word}-${song.id}`} aria-describedby={`own-${song.id}`} aria-disabled={off ? "true" : undefined} onClick={(e) => { if (!off) tap(e.currentTarget); }}>{word}</button>
      );
      return (
        <li key={song.id}>
          <span class="line">{inside}</span>
          <span class="moves">
            {button("Up", i === 0, (tapped) => move(song, i, i - 1, tapped))}
            {button("Down", i === songs.length - 1, (tapped) => move(song, i, i + 1, tapped))}
            {button("Remove", false, () => remove(song, i))}
          </span>
        </li>
      );
    });
  }, [songs.map((song) => song.id).join(), sorting, page.charted]);

  if (songs.length) return <ol class={sorting ? "lines sorting" : "lines"}>{lines}</ol>;
  return (
    <div class="notice">
      <p id="empty" tabIndex={-1}>This list is empty. Find a song, tap <span role="img" aria-label="More">⋯</span> and choose this list.</p>
      <button type="button" class="button strong" onClick={() => document.getElementById("q")?.focus()}>Find a song</button>
    </div>
  );
}

/**
 * A song that songs.json does not have, as it was when it was kept. It may be one of the chart, which comes a moment after the others.
 * So this always takes one line, and nothing moves when we know. gone: we know that we do not have it
 */
const Kept = ({ song, gone, explicit }: { song: Saved; gone: boolean; explicit: boolean }) => (
  <span class="kept"><span class="name">{song.title}</span> <span class="facts"><Row facts={[song.singer, gone && "not on this site now"].filter(Boolean)} explicit={explicit} /></span></span>
);
