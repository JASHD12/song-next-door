// "Your songs": the overview of what the visitor keeps on this device, and what they can do with all of it: take it along, bring it back, delete it.
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { type My, myPage } from "./address.ts";
import { SongArt } from "./art.tsx";
import { Chosen } from "./chosen.tsx";
import type { Library } from "./library.ts";
import { MOST, type Own, type OwnList, type Saved } from "./mine.ts";
import { fileOf, restore } from "./copy.ts";
import { Mixes } from "./mix.tsx";
import { listName } from "./add-to-list.tsx";
import type { Page } from "./page.ts";
import { usePlace } from "./place.ts";
import { Front, Head, Mark, Nothing, type Sign, Thing, useSome } from "./pieces.tsx";
import { Beginning, Heart, NAME_OF, songs } from "./saved-songs.tsx";
import { useStay } from "./stay.ts";
import { COLOURS } from "./wall.ts";

/** The other pages about the visitor's songs. The first one needs songs */
const WAYS: [what: My, name: string, says: string, sign: Sign, colour: number][] = [
  ["numbers", "Your songs in numbers", "Your singers, films and years", "bars", 4],
  ["taste", "Start with singers you like", "Choose a few, and get a mix", "singer", 1],
  ["bring", "Bring your songs", "A list from another app, as text", "bring", 2],
];

export function YourSongs({ page, lib, own }: { page: Page; lib: Library; own: Own }) {
  usePlace(page);
  /** What a tap has done, when the page is another one afterwards */
  const [says, say] = useState("");
  const place = useStay();
  const { likes, lately, seen = [], lists } = own.mine;
  /** Is there something of their own? Pages that were only looked at do not count: the street is still empty then, and the history stands below it */
  const filled = likes.length + lately.length + lists.length > 0;
  const any = filled || seen.length > 0;
  const done = (text: string) => {
    say(text);
    page.top();
  };

  const head = (
    <>
      <p class="told" role="status">{says}</p>
      {!filled && <p>Your house is ready, but still empty. Songs that you like move in here, with your lists and mixes made for you.</p>}
      {/* It gets the reading position after "Keep them", and so it is read aloud */}
      {any && <p id="where" tabIndex={-1}>{own.stored ? "Only on this device. Nobody else sees them." : own.refused ? "Your browser does not let us keep them. They go when you close this page." : filled ? "They go when you close this page." : "Your history goes when you close this page."}</p>}
      {any && !own.stored && !own.refused && <button type="button" class="button" onClick={() => { place.current = { at: "where" }; own.answer(true); }}>Keep them on this device</button>}
    </>
  );
  return (
    <>
      <section class="list" aria-labelledby="title">
        {filled ? <Head title={NAME_OF.songs} colour={5}>{head}</Head> : (
          <Nothing title={NAME_OF.songs} action={<a class="button strong" {...page.link(myPage("taste"))}>Start with singers you like</a>}>{head}</Nothing>
        )}
        {any && (
          <ul class="things pair">
            {filled && <li><Liked page={page} lib={lib} kept={likes} /></li>}
            {filled && <li><Thing page={page} what="lately" name={NAME_OF.lately} says={count(lately.length)} kind="flat" picture={<Mark sign="play" colour={3} />} /></li>}
            <li><Thing page={page} what="history" name={NAME_OF.history} says={count(seen.length)} kind="flat" picture={<Mark sign="clock" colour={4} />} /></li>
          </ul>
        )}
      </section>
      {!filled && <Beginning page={page} />}
      <section aria-labelledby="lists">
        <h2 id="lists">Your lists</h2>
        <NewList page={page} own={own} />
        {lists.length > 0 && (
          <ul class="things">
            {lists.toReversed().map((list) => <li key={list.id}><ListTile page={page} lib={lib} list={list} /></li>)}
          </ul>
        )}
      </section>
      {filled && <Mixes page={page} lib={lib} own={own} />}
      <section aria-labelledby="ways">
        <h2 id="ways">And more</h2>
        <ul class="ways">
          {WAYS.slice(filled ? 0 : 2).map(([what, name, says, sign, colour]) => <li key={what}><Thing page={page} what={what} name={name} says={says} kind="flat" picture={<Mark sign={sign} colour={colour} />} /></li>)}
        </ul>
      </section>
      <Chosen own={own} />
      <Copies page={page} own={own} filled={any} done={done} />
    </>
  );
}

const count = (length: number) => (length ? songs(length) : "No songs yet");

/** The largest tile: the likes, with the tiles of the newest ones */
function Liked({ page, lib, kept }: { page: Page; lib: Library; kept: Saved[] }) {
  const some = useSome(page, lib, kept);
  return (
    <a class="thing large wall c0" {...page.link(myPage("likes"))}>
      <Heart />
      <span><span class="name">{NAME_OF.likes}</span>{" "}<span class="says">{count(kept.length)}</span></span>
      <span class="few" aria-hidden="true">{some.slice(0, 5).map((song) => <SongArt key={song.id} song={song} />)}</span>
    </a>
  );
}

function ListTile({ page, lib, list: { id, name, songs } }: { page: Page; lib: Library; list: OwnList }) {
  const some = useSome(page, lib, songs);
  return <Thing page={page} what={`list-${id}`} name={name} says={count(songs.length)} picture={<Front songs={some} colour={id % COLOURS} />} />;
}

function NewList({ page, own }: { page: Page; own: Own }) {
  const [full, say] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const make = (e: Event) => {
    e.preventDefault();
    const id = own.make(listName(field.current?.value ?? "", own.mine.lists.map(({ name }) => name)));
    if (id) page.go(myPage(`list-${id}`));
    else say(true);
  };
  return (
    <>
      <form class="fresh" onSubmit={make}>
        <label>Name of a new list<input ref={field} type="text" maxLength={MOST.name} autocomplete="off" /></label>
        <button type="submit" class="button">Make it</button>
      </form>
      {full && <p class="notice" role="alert">You have {MOST.lists} lists, and there is no room for more. Delete one that you do not need.</p>}
    </>
  );
}

/** The file for a new phone. The day stands in its name, so that the visitor finds the latest one. */
function save(own: Own): void {
  const url = URL.createObjectURL(new Blob([fileOf(own)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `song-next-door-${new Date().toLocaleDateString("sv-SE")}.json`; // Swedish dates look like 2026-12-24
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000); // some browsers ask first where to put it
}

/** Quietly at the end: take it all along, bring it back, or delete it. done: the page is another one now, and says this at its top. */
function Copies({ page, own, filled, done }: { page: Page; own: Own; filled: boolean; done: (says: string) => void }) {
  const [says, say] = useState("");
  const [sure, ask] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const remove = useRef<HTMLButtonElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => { if (sure) keep.current?.focus(); }, [sure]);

  const back = async (input: HTMLInputElement) => {
    const [chosen] = input.files ?? [];
    if (!chosen) return;
    say("");
    // One letter is up to four bytes. A film that was chosen by mistake is not even opened.
    const text = chosen.size > 4 * MOST.file ? "" : await chosen.text().catch(() => "");
    input.value = ""; // so that the same file can be chosen again
    const came = restore(own, text);
    if (!came) return say("This file is not a copy of your songs, or it is broken. Nothing has changed.");
    const what = [came.songs && songs(came.songs), came.lists && (came.lists === 1 ? "1 list" : `${came.lists} lists`), came.usual && "your music app"].filter(Boolean).join(" and ");
    done(what ? `Your copy is back: ${what}.` : "Everything in this copy is here already.");
  };
  const close = () => {
    ask(false);
    remove.current?.focus();
  };

  const { may, agreed } = own.mine;
  return (
    <section class="copies" aria-labelledby="copies">
      <h2 id="copies">Keep a copy</h2>
      {filled && <p>All this is only in this browser. It goes when you clear the browser's data or close a private window, and Safari deletes it after seven days of use without a tap on this site.</p>}
      <p>{filled ? "Another browser or a new phone does not have it. Save a copy, send the file there, and bring it back." : "If you have saved a copy of your songs, bring it back here."}</p>
      <div class="steps">
        {filled && <button type="button" class="button" onClick={() => { save(own); say("The copy is saved. Look among your downloads."); }}>Save a copy</button>}
        <button type="button" class="button" onClick={() => file.current?.click()}>Bring back a copy</button>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => void back(e.currentTarget)} />
        {(filled || may === "yes" || agreed > 0) && <button ref={remove} type="button" class="button" aria-expanded={sure} onClick={() => ask(!sure)}>Delete everything on this device</button>}
      </div>
      <p class="told" role="status">{says}</p>
      {sure && (
        <div role="group" aria-labelledby="sure" onKeyDown={(e) => { if (e.key === "Escape") close(); }}>
          <p id="sure" class="told">Delete your likes, your lists, your latest songs, your history and your settings? Without a copy nobody can bring them back.</p>
          <div class="steps">
            <button type="button" class="button" ref={keep} onClick={close}>Keep everything</button>
            <button type="button" class="button strong" onClick={() => { ask(false); say(""); page.forget(); done(page.listening && agreed > 0 ? "Everything that we kept is deleted from this device. What YouTube has stored you can only delete in the settings of your browser." : "Everything is deleted from this device."); }}>Delete everything</button>
          </div>
        </div>
      )}
    </section>
  );
}
