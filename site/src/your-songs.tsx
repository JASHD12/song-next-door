// "Your songs": the overview of what the visitor keeps on this device, and what they can do with all of it: take it along, bring it back, delete it.
import type { ComponentChildren } from "preact";
import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { type My, myPage } from "./address.ts";
import type { Library } from "./library.ts";
import { MOST, type Own, type Saved } from "./mine.ts";
import { Mixes } from "./mix.tsx";
import { listName } from "./add-to-list.tsx";
import type { Page } from "./page.ts";
import { usePlace } from "./place.ts";
import { NAME_OF, songs } from "./saved-songs.tsx";
import { sign } from "./sign.ts";
import { ROOM } from "./song.tsx";
import { Door, Start } from "./start.tsx";
import { useStay } from "./stay.ts";
import { Usual } from "./usual.tsx";
import { COLOURS } from "./wall.ts";

/** The other pages about the visitor's songs. The first one needs songs */
const WAYS: [what: My, name: string, says: string][] = [
  ["numbers", "Your songs in numbers", "Your singers, films and years"],
  ["taste", "Start with singers you like", "Choose a few, and get a mix"],
  ["bring", "Bring your songs", "A list from another app, as text"],
];

export function YourSongs({ page, lib, own }: { page: Page; lib: Library; own: Own }) {
  usePlace(page);
  /** What a tap has done, when the page is another one afterwards */
  const [says, say] = useState("");
  const place = useStay();
  const { likes, lately, lists } = own.mine;
  const filled = likes.length + lately.length + lists.length > 0;
  const beginning = useMemo(() => (filled ? null : page.beginning()), [filled]);
  const done = (text: string) => {
    say(text);
    page.top();
  };

  return (
    <>
      <section class="list" aria-labelledby="title">
        <div class="board">
          <h1 id="title" tabIndex={-1}>{NAME_OF.songs}</h1>
          <p class="told" role="status">{says}</p>
          {/* It gets the reading position after "Keep them", and so it is read aloud */}
          <p id="where" tabIndex={-1}>{!filled ? "Your house is ready, but still empty. Like a song, and it moves in." : own.stored ? "Only on this device. Nobody else sees them." : own.refused ? "Your browser does not let us keep them. They go when you close this page." : "They go when you close this page."}</p>
          {filled && !own.stored && !own.refused && <button type="button" class="button" onClick={() => { place.current = { at: "where" }; own.answer(true); }}>Keep them on this device</button>}
        </div>
        {filled ? (
          <ul class="houses pair">
            <li><Newest page={page} what="likes" kept={likes} colour={0} /></li>
            <li><Newest page={page} what="lately" kept={lately} colour={3} /></li>
          </ul>
        ) : <Ways page={page} ways={WAYS.slice(1)} />}
      </section>
      {beginning && <Start page={page} view={beginning} />}
      <section aria-labelledby="lists">
        <h2 id="lists">Your lists</h2>
        <NewList page={page} own={own} />
        {lists.length > 0 && (
          <ul class="houses">
            {lists.toReversed().map(({ id, name, songs: { length } }) => <li key={id}><House page={page} what={`list-${id}`} name={name} colour={id % COLOURS}><span>{length ? songs(length) : "No songs yet"}</span></House></li>)}
          </ul>
        )}
      </section>
      {filled && <Mixes page={page} lib={lib} own={own} />}
      {filled && (
        <section aria-labelledby="ways">
          <h2 id="ways">And more</h2>
          <Ways page={page} ways={WAYS} />
        </section>
      )}
      <section aria-labelledby="app">
        <h2 id="app">Your music app</h2>
        <Usual own={own} />
      </section>
      <Copies page={page} own={own} filled={filled} done={done} />
    </>
  );
}

function House({ page, what, name, colour, children }: { page: Page; what: My; name: string; colour: number; children: ComponentChildren }) {
  return (
    <a class={`house wall c${colour}`} {...page.link(myPage(what))}>
      <span class={`sign ${sign(name, ROOM.house)}`}>{name}</span>{" "}
      <span class="facts">{children}</span>
      <Door />
    </a>
  );
}

const Newest = ({ page, what, kept, colour }: { page: Page; what: "likes" | "lately"; kept: Saved[]; colour: number }) => (
  <House page={page} what={what} name={NAME_OF[what]} colour={colour}>
    <span>{kept.length ? songs(kept.length) : "No songs yet"}</span>{" "}
    {kept[0] && <span>{kept[0].title}</span>}
  </House>
);

const Ways = ({ page, ways }: { page: Page; ways: typeof WAYS }) => (
  <ul class="ways">
    {ways.map(([what, name, says]) => <li key={what}><a {...page.link(myPage(what))}><span>{name}</span> <span>{says}</span></a></li>)}
  </ul>
);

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
  const url = URL.createObjectURL(new Blob([own.file()], { type: "application/json" }));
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
    const came = own.restore(text);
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
      <h2 id="copies">A new phone?</h2>
      <p>{filled ? "Your songs are only on this device. Save a copy, send the file to your new phone, and bring it back there." : "If you have saved a copy of your songs, bring it back here."}</p>
      <div class="steps">
        {filled && <button type="button" class="button" onClick={() => { save(own); say("The copy is saved. Look among your downloads."); }}>Save a copy</button>}
        <button type="button" class="button" onClick={() => file.current?.click()}>Bring back a copy</button>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => void back(e.currentTarget)} />
        {(filled || may === "yes" || agreed > 0) && <button ref={remove} type="button" class="button" aria-expanded={sure} onClick={() => ask(!sure)}>Delete everything on this device</button>}
      </div>
      <p class="told" role="status">{says}</p>
      {sure && (
        <div role="group" aria-labelledby="sure" onKeyDown={(e) => { if (e.key === "Escape") close(); }}>
          <p id="sure" class="told">Delete your likes, your lists, your latest songs and your settings? Without a copy nobody can bring them back.</p>
          <div class="steps">
            <button type="button" class="button" ref={keep} onClick={close}>Keep everything</button>
            <button type="button" class="button strong" onClick={() => { ask(false); say(""); page.forget(); done(page.listening && agreed > 0 ? "Everything that we kept is deleted from this device. What YouTube has stored you can only delete in the settings of your browser." : "Everything is deleted from this device."); }}>Delete everything</button>
          </div>
        </div>
      )}
    </section>
  );
}
