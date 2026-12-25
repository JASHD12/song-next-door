// The page of a list that the visitor has made. mine.ts keeps the lists, and add-to-list.tsx puts a song into one.
// Their names are typed by somebody, or came with a link: they are only ever shown as text. No covers here: Apple's stay on the cards.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { count, listName, NameField, nameOf } from "./add-to-list.tsx";
import { myPage, songLink } from "./address.ts";
import type { Library } from "./library.ts";
import { MOST, type Own, type OwnList, rowsOf, type Saved, saved } from "./mine.ts";
import type { Page, Shown } from "./page.ts";
import { Front, Head, useSome } from "./pieces.tsx";
import { PlayAll } from "./play-all.tsx";
import { Blank } from "./saved-songs.tsx";
import { ShareList } from "./share-list.tsx";
import { sign } from "./sign.ts";
import { ROOM, Row, SongLine, SongTile } from "./song.tsx";
import { useStay } from "./stay.ts";
import { Suggestions } from "./suggest.tsx";
import { TakeAlong } from "./take-along.tsx";
import { COLOURS } from "./wall.ts";

/** The classes for a name on its wall. It may be longer than any title of ours: then it takes more lines, in the smallest letters that the style sheet has. */
export const nameSign = (name: string): string => sign(name, ROOM.song).replace(/ s([0-6](-5)?|7)$/, " s7-5");

/** id: the number of the list. It may be gone, or on another device */
export function OwnListPage({ page, lib, own, id }: { page: Page; lib: Library; own: Own; id: number }) {
  const list = own.mine.lists.find((l) => l.id === id);
  if (list) return <TheList page={page} lib={lib} own={own} list={list} />;
  return (
    <section class="list" aria-labelledby="title">
      <Head title="This list is not here" colour={5} />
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
      <div class={`mast wall c${id % COLOURS}`}>
        <Front songs={useSome(page, lib, songs)} colour={id % COLOURS} />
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
          ) : <ShareList name={name} songs={songs} />}
          <button key="edit" type="button" onClick={() => { edit(!editing); setOpen(""); }}>{editing ? "Done" : "Edit"}</button>
        </div>
      </div>
      {open && (
        <div class="aside" onKeyDown={(e) => { if (e.key === "Escape") shut(); }}>
          {open === "name" ? <NameField label="Name of the list" name={name} says="Save" done={rename} /> : <Sure name={name} yes={drop} no={shut} />}
        </div>
      )}
      {!editing && <PlayAll page={page} rows={rowsOf(lib, songs)} from={name} />}
      <Lines page={page} lib={lib} own={own} list={list} sorting={editing} say={say} />
      <p class="unseen" role="status">{said}</p>
      {!editing && <TakeAlong lib={lib} name={name} songs={songs} />}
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

/** The songs as numbered lines. sorting: with buttons that move them and take them out */
function Lines({ page, lib, own, list, sorting, say }: { page: Page; lib: Library; own: Own; list: OwnList; sorting: boolean; say: (text: string) => void }) {
  const { id, songs } = list;

  /** After "Up" and "Down" it is the same button of the same song. So five taps move one song by five places, and not two songs back and forth. */
  const place = useStay();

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
          <span class="place" aria-hidden="true">{i + 1}</span>
          {now ? <SongTile page={page} song={now} /> : <Blank title={song.title} />}
          <span id={`own-${song.id}`}>{now && now.row < lib.shop.shipped ? <SongLine facts={now.facts} /> : <Kept song={song} gone={page.indian && !now && !song.chart} explicit={now?.facts.explicit ?? false} />}</span>
        </>
      );
      const to = now?.page ?? (song.chart && songLink(song.id, song.chart));
      if (!sorting) return <li key={song.id}>{to ? <a class="line" {...page.link(to)}>{inside}</a> : <span class="line">{inside}</span>}</li>;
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
  }, [songs.map((song) => song.id).join(), sorting, page.charted, page.listening?.now]);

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
  <span class="kept"><span class="name">{song.title}</span> <span class={explicit ? "facts told" : "facts"}><Row facts={[song.singer, gone && "not on this site now"].filter(Boolean)} explicit={explicit} /></span></span>
);
