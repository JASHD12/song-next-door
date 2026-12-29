// "Bring your songs", at /?my=bring: a list from another app becomes a list here. bring.ts reads and finds, on this device: nothing of
// what is pasted or opened here is ever sent, and all of it is only shown as text.
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { myPage } from "./address.ts";
import { decoded, FITS, type Found, match, readList } from "./bring.ts";
import type { Library } from "./library.ts";
import { MOST, type Own, saved } from "./mine.ts";
import { listName } from "./add-to-list.tsx";
import type { Page, Shown } from "./page.ts";
import { SongArt } from "./art.tsx";
import { Head } from "./pieces.tsx";
import { SongLine } from "./song.tsx";
import { useStay } from "./stay.ts";
import "./bring.css";

const EXAMPLE = "Tum Hi Ho - Arijit Singh\nChaiyya Chaiyya - Sukhwinder Singh";
const count = (songs: number) => (songs === 1 ? "1 song" : `${songs.toLocaleString("en-IN")} songs`);
/** So many pictures at a time, each with so many bytes at most */
const PICTURES = { most: 5, bytes: 25_000_000 };
const pictures = (number: number) => (number === 1 ? "your picture" : "your pictures");
/** Lets the page answer taps in between */
const rest = () => new Promise<void>((done) => setTimeout(done));

type Step =
  /** says: why there is no result */
  | { at: "asking"; says: string }
  | { at: "looking" }
  /** picture: 0 while the reader itself is on its way. part: up to 100 */
  | { at: "reading"; picture: number; of: number; part: number }
  /** name: what the new list may be called. cut: the visitor's list was longer than we read */
  | { at: "found"; name: string; found: Found[]; cut: boolean; /** Of so many pictures. 0: a list as text */ from: number; /** What else must be said about them */ more: string };

export function Bring({ page, lib, own }: { page: Page; lib: Library; own: Own }) {
  const [step, go] = useState<Step>({ at: "asking", says: "" });
  /** Stays when the visitor comes back from the result, to change something in it */
  const text = useRef("");
  const place = useStay();

  const look = async (list: string, name: string) => {
    const { songs, cut } = readList(list);
    if (!songs.length) return go({ at: "asking", says: list.trim() ? "We could not find a song in this. Write one song in each line, first its title, then its singer." : "There is no list yet. Paste one, or open a file." });
    go({ at: "looking" });
    await rest();
    const found = await match(lib, songs, rest);
    go({ at: "found", name, found, cut, from: 0, more: "" });
  };

  /** Ends the reading of pictures, also when the visitor leaves the page */
  const stop = useRef<AbortController>(undefined);
  useEffect(() => () => stop.current?.abort(), []);
  const see = async (files: File[]) => {
    const chosen = files.slice(0, PICTURES.most);
    const fail = (says: string) => go({ at: "asking", says });
    if (chosen.some(({ type, size }) => (type && !type.startsWith("image/")) || size > PICTURES.bytes)) return fail("Choose pictures only, each of at most 25 MB.");
    stop.current?.abort();
    const { signal } = (stop.current = new AbortController());
    try {
      go({ at: "reading", picture: 0, of: chosen.length, part: 0 });
      const { songsFrom } = await import("./reader/pictures.ts");
      const { songs, unread, cut } = await songsFrom(lib, chosen, (picture, part) => { if (!signal.aborted) go({ at: "reading", picture, of: chosen.length, part }); }, signal);
      if (unread === chosen.length) return fail(`This browser cannot open ${pictures(unread)}. Try a screenshot saved as PNG or JPEG.`);
      if (!songs.length) return fail(`We could not read a song in ${pictures(chosen.length)}. It works best with a screenshot of a list that shows the title and the singer of each song.`);
      const found = await match(lib, songs, rest);
      if (signal.aborted) return;
      const more = [files.length > chosen.length && `We read the first ${PICTURES.most} pictures. Bring the others after these.`, unread > 0 && `${unread} of the pictures could not be opened.`, cut && "One picture is very long, and we read only its upper part."].filter(Boolean).join(" ");
      go({ at: "found", name: "", found, cut: false, from: chosen.length - unread, more });
    } catch (e) {
      if (signal.aborted) return;
      fail(e instanceof Error && e.name === "NotLoaded" ? "The reader for pictures did not load. Check your connection and try again." : "The picture could not be read on this device. Paste the list as text instead.");
    }
  };

  return (
    <section class="list bring" aria-labelledby="title">
      <Head title="Bring your songs" colour={2}>
        <p>Paste a list from another app, open a file or choose a screenshot. You get the songs that we have as a list of your own.</p>
        <p>Your text stays on this device. It is never sent.</p>
      </Head>
      {step.at === "asking" && <Ask text={text} says={step.says} look={look} see={see} fail={(says) => go({ at: "asking", says })} />}
      {step.at === "looking" && <p class="notice" role="status">Looking for your songs…</p>}
      {step.at === "reading" && <Reading {...step} stop={() => { stop.current?.abort(); place.current = { at: "from-picture" }; go({ at: "asking", says: "" }); }} />}
      {step.at === "found" && <Result page={page} own={own} name={step.name} found={step.found} cut={step.cut} from={step.from} more={step.more} again={() => { place.current = { at: "paste" }; go({ at: "asking", says: "" }); }} />}
    </section>
  );
}

function Reading({ picture, of, part, stop }: { picture: number; of: number; part: number; stop: () => void }) {
  const says = !picture ? "Getting the reader for pictures…" : of > 1 ? `Reading picture ${picture} of ${of}…` : "Reading your picture…";
  const button = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => button.current?.focus(), []); // the button that was tapped is gone
  return (
    <div class="paste reading">
      <p role="status">{says}</p>
      <progress max={of * 100} value={picture ? (picture - 1) * 100 + part : undefined} aria-label="Reading" />
      <p>It stays on your device.</p>
      <button type="button" class="button" ref={button} onClick={stop}>Stop</button>
    </div>
  );
}

function Ask({ text, says, look, see, fail }: { text: { current: string }; says: string; look: (list: string, name: string) => Promise<void>; see: (pictures: File[]) => Promise<void>; fail: (says: string) => void }) {
  const file = useRef<HTMLInputElement>(null);
  const shots = useRef<HTMLInputElement>(null);
  // Before the page is painted, not after it: a picture that is pasted at once must not be lost
  useLayoutEffect(() => {
    const paste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files ?? []).filter(({ type }) => type.startsWith("image/"));
      if (!files.length || e.clipboardData?.getData("text/plain")) return; // a table from a spreadsheet comes as text and as a picture of it
      e.preventDefault();
      void see(files);
    };
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  });
  const open = async (input: HTMLInputElement) => {
    const [chosen] = input.files ?? [];
    if (!chosen) return;
    const { name, size } = chosen;
    // A film that was chosen by mistake is not even opened.
    const list = size > FITS.bytes ? null : decoded(new Uint8Array(await chosen.arrayBuffer().catch(() => new ArrayBuffer(0))));
    input.value = ""; // the same file may be chosen once more
    if (list === null) return fail("This file is larger than 1 MB. Open one with a single list.");
    if (!list) return fail("There is no text in this file that we can read. Save the list as text first, or as a .csv file.");
    await look(list, name.replace(/\.[a-z0-9]{1,5}$/i, ""));
  };
  return (
    <form class="paste" onSubmit={(e) => { e.preventDefault(); void look(text.current, ""); }}>
      <label for="paste">Your list, one song in each line</label>
      <textarea id="paste" rows={8} placeholder={EXAMPLE} spellcheck={false} autocomplete="off" defaultValue={text.current} onInput={(e) => { text.current = e.currentTarget.value; }} />
      <p role="alert">{says}</p>
      <div class="answers">
        <button type="submit" class="button strong">Find my songs</button>
        <button type="button" class="button" onClick={() => file.current?.click()}>Open a file</button>
        <input ref={file} type="file" hidden accept=".csv,.tsv,.txt,.m3u,.m3u8,text/*" onChange={(e) => void open(e.currentTarget)} />
        <button type="button" id="from-picture" class="button" aria-describedby="about-pictures" onClick={() => shots.current?.click()}>From a screenshot</button>
        <input ref={shots} type="file" hidden multiple accept="image/*" onChange={({ currentTarget }) => { const files = Array.from(currentTarget.files ?? []); currentTarget.value = ""; if (files.length) void see(files); }} />
      </div>
      <p id="about-pictures"><strong>The picture stays on your device.</strong> Choose or paste up to {PICTURES.most} screenshots of a playlist. The first time, this loads up to 4 MB.</p>
      <p class="small-print">Best with one song in each line. Songs in one line, with commas between them, work too. Many apps and tools can save a list as text or as a .csv file. We read up to {FITS.songs.toLocaleString("en-IN")} songs at a time.</p>
    </form>
  );
}

const asked = ({ title, singer, film }: Found["asked"]) => [title, singer, film].filter(Boolean).join(" · ");

function Result({ page, own, name, found, cut, from, more, again }: { page: Page; own: Own; name: string; found: Found[]; cut: boolean; from: number; more: string; again: () => void }) {
  const unsure = found.filter(({ rows, sure }) => !sure && rows.length);
  const missing = found.filter(({ rows }) => !rows.length);
  /** What the visitor has ticked among the unsure ones */
  const [chosen, choose] = useState<ReadonlyMap<Found, number[]>>(new Map());
  /** Rows that the visitor has taken out again */
  const [out, takeOut] = useState<ReadonlySet<number>>(new Set());
  const [says, say] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);

  const songs = useMemo(() => page.painted([...new Set(found.flatMap((one) => (one.sure ? one.rows : (chosen.get(one) ?? []))))].filter((row) => !out.has(row))), [chosen, out]);
  const sure = found.length - unsure.length - missing.length;
  const [twice] = useState(() => { const rows = found.flatMap((one) => (one.sure ? one.rows : [])); return new Set(rows).size < rows.length; });
  const toggle = (one: Found, row: number) => {
    const rows = chosen.get(one) ?? [];
    choose(new Map(chosen).set(one, rows.includes(row) ? rows.filter((r) => r !== row) : [...rows, row]));
    say("");
  };

  const remove = (row: number) => {
    const at = songs.findIndex((song) => song.row === row);
    const next = songs[at + 1] ?? songs[at - 1];
    takeOut(new Set(out).add(row));
    say("");
    // The reading position goes to the next song, and to the way back when there is none
    requestAnimationFrame(() => document.getElementById(next ? `out-${next.id}` : "all-back")?.focus());
  };

  const make = (e: Event) => {
    e.preventDefault();
    if (!songs.length) return say("There is no song in it yet. Tick one first.");
    const { lists } = own.mine;
    const parts = Array.from({ length: Math.ceil(songs.length / MOST.songs) }, (_, i) => songs.slice(i * MOST.songs, (i + 1) * MOST.songs));
    if (lists.length + parts.length > MOST.lists) return say(`You have ${lists.length} lists, and there is no room for more. Delete one that you do not need.`);
    const typed = field.current?.value.trim() || "My playlist";
    let id = 0;
    for (const part of parts) id = own.make(listName(typed, own.mine.lists.map((list) => list.name)), part.map(saved));
    page.go(myPage(parts.length > 1 ? "songs" : `list-${id}`));
  };

  return (
    <>
      <form class="paste" onSubmit={make}>
        <h2 id="came" tabIndex={-1} ref={heading}>{sure ? `We have ${sure === found.length ? (cut ? `the first ${count(sure)}` : sure === 1 ? "your song" : `all ${count(sure)}`) : `${sure} of ${cut ? "the first" : "your"} ${count(found.length)}`}` : unsure.length ? "We are not sure yet" : `We do not have ${found.length === 1 ? "this song" : "these songs"} yet`}</h2>
        {cut && <p>Your list is longer than we can read at a time. Bring the songs after the first {found.length.toLocaleString("en-IN")} as another list.</p>}
        <p>We read {count(found.length)} in {from ? pictures(from) : "your list"}{sure === found.length ? `, and found ${sure === 1 ? "it" : `all ${sure.toLocaleString("en-IN")}`}` : `. ${[sure && `${sure.toLocaleString("en-IN")} found`, unsure.length && `${unsure.length.toLocaleString("en-IN")} to check`, missing.length && `${missing.length.toLocaleString("en-IN")} not here yet`].filter(Boolean).join(", ")}`}.{twice && " Some stand there more than once. Your new list has each song once."}</p>
        {more && <p>{more}</p>}
        {unsure.length > 0 && <p>{unsure.length === 1 ? "For 1 more" : `For ${unsure.length} more`} we need your help below.</p>}
        {(sure > 0 || unsure.length > 0) && (
          <div class="naming">
            <label>Name of the list <input type="text" defaultValue={name.slice(0, MOST.name)} placeholder="My playlist" maxLength={MOST.name} autocomplete="off" enterkeyhint="done" ref={field} /></label>
            <button type="submit" class="button strong">Make a list of {count(songs.length)}</button>
          </div>
        )}
        <p role="alert">{says}</p>
        {songs.length > MOST.songs && <p>One list takes {MOST.songs} songs, so you get {Math.ceil(songs.length / MOST.songs)} lists.</p>}
        <button type="button" class="button" onClick={again}>Bring another list</button>
      </form>
      {unsure.length > 0 && (
        <section aria-labelledby="unsure">
          <h2 id="unsure">{unsure.some(({ rows }) => rows.length > 1) ? "Which one do you mean?" : "Is this the song you mean?"}</h2>
          {unsure.length > 1 && <button type="button" class="button every" onClick={() => { choose(new Map(unsure.map((one) => [one, one.rows.slice(0, 1)]))); say(""); }}>Tick the first of each</button>}
          <ul class="which">{unsure.map((one, i) => <Which key={i} page={page} one={one} chosen={chosen.get(one)} tap={(row) => toggle(one, row)} answer={(yes) => { choose(new Map(chosen).set(one, yes ? one.rows : [])); say(""); }} />)}</ul>
        </section>
      )}
      {(songs.length > 0 || out.size > 0) && <In songs={songs} out={out.size} remove={remove} back={() => { takeOut(new Set()); heading.current?.focus(); }} />}
      {missing.length > 0 && <Missing found={missing} from={from} />}
    </>
  );
}

/** One line of the visitor's list, with the songs that it may be. Two versions of a song may both be wanted. With a single song it is a question for yes or no. chosen: undefined until the first answer */
function Which({ page, one, chosen, tap, answer }: { page: Page; one: Found; chosen: number[] | undefined; tap: (row: number) => void; answer: (yes: boolean) => void }) {
  const songs = useMemo(() => page.painted(one.rows), [one]);
  const id = useId();
  return (
    <li>
      <div role="group" aria-labelledby={id}>
        <h3 id={id}><bdi>{asked(one.asked)}</bdi></h3>
        {songs.length === 1 ? songs.map((song) => (
          <div key={song.row} class="yes-no">
            <span class="line"><SongArt song={song} /> <SongLine facts={song.facts} /></span>
            {[true, false].map((yes) => <button key={String(yes)} type="button" class="button" aria-pressed={chosen !== undefined && chosen.length > 0 === yes} onClick={() => answer(yes)}>{yes ? "Yes" : "No"}</button>)}
          </div>
        )) : songs.map((song) => (
          <button key={song.row} type="button" class="check" role="checkbox" aria-checked={chosen?.includes(song.row) ?? false} onClick={() => tap(song.row)}>
            <span class="box" /> <SongLine facts={song.facts} />
          </button>
        ))}
      </div>
    </li>
  );
}

/** The songs of the new list. No links: whoever left now would lose the list. A thousand of them are only drawn when they change. out: so many were taken out */
const In = ({ songs, out, remove, back }: { songs: Shown[]; out: number; remove: (row: number) => void; back: () => void }) => useMemo(() => (
  <section aria-labelledby="in">
    <h2 id="in">In your new list</h2>
    <p class="taken" role="status">{out > 0 && `${count(out)} taken out.`}</p>
    {out > 0 && <button type="button" id="all-back" class="button every" onClick={back}>Put back what I took out</button>}
    <ol class="lines">
      {songs.map((song, i) => (
        <li key={song.id}>
          <span class="line"><span class="place" aria-hidden="true">{i + 1}</span> <SongArt song={song} /> <SongLine facts={song.facts} /></span>
          <button type="button" id={`out-${song.id}`} aria-label={`Take out ${song.facts.title}`} onClick={() => remove(song.row)}>Take out</button>
        </li>
      ))}
    </ol>
  </section>
), [songs, out]);

const Missing = ({ found, from }: { found: Found[]; from: number }) => useMemo(() => (
  <section aria-labelledby="missing">
    <h2 id="missing">Not on this site yet</h2>
    {from > 0 && <p class="taken">Or we misread the line. Then paste its title and singer as text.</p>}
    <ul class="missing">{found.map((one, i) => <li key={i}><bdi>{asked(one.asked)}</bdi></li>)}</ul>
  </section>
), [found.length]);
