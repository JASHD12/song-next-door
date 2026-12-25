// "Copy my songs to another device": on one device a QR code and a link with everything that the visitor keeps, on the other one what came with them.
// How the link is written: along.ts. How it leaves the address: came.ts. What comes is from outside, so it goes through the checks of mine.ts.
import "./along.css";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { myPage } from "./address.ts";
import { ALONG, fitting, inside, listed, type Load, LONGEST_LINK, many, type Things, unpack } from "./along.ts";
import { came } from "./came.ts";
import { fileOf, restore, saveCopy } from "./copy.ts";
import { placed } from "./folder.ts";
import type { Library } from "./library.ts";
import { has, type Mine, MOST, type Own, type OwnList, rowsOf, type Saved, saved } from "./mine.ts";
import type { Page } from "./page.ts";
import { Head } from "./pieces.tsx";
import { usePlace } from "./place.ts";
import { qrCode, roomFor } from "./qr.ts";
import { NAME } from "./settings.ts";
import { share } from "./share.ts";

type All = { page: Page; lib: Library; own: Own };

/** The largest QR code: 81 squares wide. In pictures as bad as those of an old phone it could still be read, and larger ones often not */
const VERSION = 16;
/** So long we wait for the songs of a chart that somebody has liked. The same as in page.ts */
const PATIENCE = 3000;

export function Along(all: All) {
  usePlace(all.page);
  // Somebody may open the next link while this page is there. page.view is a new one each time.
  const [code, lost] = useMemo(() => [came.code, Object(history.state).came === true] as const, [all.page.view]);
  return code ? <Coming key={code} {...all} code={code} /> : lost ? <Lost page={all.page} /> : <Going {...all} />;
}

/** On the device that has the songs */
function Going({ page, own }: All) {
  const { mine } = own;
  const [first, qr, link] = useMemo(() => {
    const first = `${location.origin}${placed(ALONG)}#`;
    const now = Date.now();
    return [first, fitting(mine, roomFor(first, VERSION), now), fitting(mine, LONGEST_LINK - first.length, now)] as const;
  }, [mine]);
  const code = useMemo(() => qrCode(first, qr.text, VERSION), [first, qr.text]);

  if (!link.all) return (
    <section class="list" aria-labelledby="title">
      <Head title="Copy my songs to another device" colour={5}><p>There is nothing on this device yet.</p></Head>
      <div class="notice">
        <p>Open this page on the device that has your songs. You find it there under "Your songs". It shows you a code to scan with this one.</p>
        <a class="button strong" {...page.link("/")}>Pick a song</a>
      </div>
    </section>
  );
  const less = (fit: typeof qr) => `${fit.songs.toLocaleString("en-IN")} of your ${many(fit.all, "song")}, the newest likes and lists first`;
  return (
    <section class="list" aria-labelledby="title">
      <Head title="Copy my songs to another device" colour={5}><p>To another phone or laptop, without a login: {inside(mine)}.</p></Head>
      <div class="two-ways">
        <section aria-labelledby="scan">
          <h2 id="scan">Scan this code</h2>
          <p>Point the camera of your other device at it.</p>
          {qr.songs < qr.all && <p>The code has room for {less(qr)}. {link.songs === link.all ? "The link takes all of them." : link.songs > qr.songs && "The link takes more."}</p>}
          {code && <Squares code={code} />}
        </section>
        <section aria-labelledby="send">
          <h2 id="send">Or send yourself the link</h2>
          <p>In an email or a chat with yourself. Then open it on your other device.</p>
          <Send link={first + link.text} />
          {link.songs < link.all && (
            <>
              <p>The link has room for {less(link)}. To take everything, save a copy as a file. Bring it back on the other device under "Your songs".</p>
              <button type="button" class="button" onClick={() => saveCopy(own)}>Save a copy</button>
            </>
          )}
          <p><b>Send it only to yourself.</b> Whoever has this link or a picture of the code can see these songs. They stand in the link itself and never reach our server.</p>
          <p><b>This is a copy, made once.</b> What you like later does not follow by itself. Do it again at any time: only what is new is added.</p>
        </section>
      </div>
    </section>
  );
}

/** Always black on white, with the white rim that cameras need */
function Squares({ code }: { code: boolean[][] }) {
  const path = code.map((row, y) => [...row.map(Number).join("").matchAll(/1+/g)].map(({ 0: run, index }) => `M${index + 4} ${y + 4}h${run.length}v1h-${run.length}z`).join("")).join("");
  const size = code.length + 8;
  return <svg class="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="QR code with your songs" shape-rendering="crispEdges"><path fill="#fff" d={`M0 0h${size}v${size}h-${size}z`} /><path fill="#000" d={path} /></svg>;
}

function Send({ link }: { link: string }) {
  /** What the last tap has done, and with which link: likes may have changed since */
  const [last, say] = useState({ link: "", text: "" });
  const box = useRef<HTMLInputElement>(null);
  const said = last.link === link ? last.text : "";
  const byHand = said.startsWith("Copy");
  useEffect(() => {
    box.current?.focus();
    box.current?.select();
  }, [byHand]);
  const copy = () => navigator.clipboard.writeText(link).then(() => "Link copied", () => "Copy");
  const send = () => share(`My songs | ${NAME}`, link, "My songs, for my other device");
  const tap = async (how: () => Promise<string>) => say({ link, text: await how().catch(() => "Copy") });
  return (
    <>
      <div class="steps">
        <button type="button" class="button strong" onClick={() => void tap(copy)}>{said && !byHand ? said : "Copy the link"}</button>
        {"share" in navigator && <button type="button" class="button" onClick={() => void tap(send)}>Send the link</button>}
      </div>
      <span class="unseen" role="status">{byHand ? "" : said}</span>
      {byHand && <label>Copy this link: <input ref={box} readOnly value={link} /></label>}
    </>
  );
}

const Lost = ({ page }: { page: Page }) => (
  <section class="list" aria-labelledby="title">
    <Head title="Open the link once more" colour={5} />
    <div class="notice">
      <p>This page takes your songs out of the address as soon as it has read them, so after a reload they are not here. Nothing was added. Scan the code or open the link again.</p>
      <a class="button strong" {...page.link(myPage("songs"))}>Your songs</a>
    </div>
  </section>
);

/** On the other device */
function Coming({ code, ...all }: All & { code: string }) {
  const load = useMemo(() => unpack(code), [code]);
  if (load && load !== "newer") return <What {...all} load={load} />;
  return (
    <section class="list" aria-labelledby="title">
      <Head title={load ? "This link is newer than this page" : "This link does not work"} colour={5} />
      <div class="notice">
        <p>{load ? "Load this page anew. Then scan the code or open the link once more." : "A part of it is missing, or it is not as it was. Nothing has changed here. On your other device, open \"Your songs\" and then \"Copy my songs to another device\", and use the new code or link."}</p>
        {load ? <button type="button" class="button strong" onClick={() => location.reload()}>Load anew</button> : <a class="button strong" {...all.page.link(myPage("songs"))}>Your songs</a>}
      </div>
    </section>
  );
}

/** The visitor has decided: from now on this step is like any other. */
function dropCode(): void {
  came.code = "";
  const { came: _, ...step } = Object(history.state);
  history.replaceState(step, "");
}

const nameless = ({ id, at }: Pick<Saved, "id" | "at">): Saved => ({ id, at, title: "", singer: "" });

/** The songs of the link with their names. gone: so many of them we do not have */
function named(page: Page, lib: Library, own: Own, { likes, lately, seen, lists, usual }: Load): { things: Things; gone: number } {
  const made = Date.now();
  const now = own.renumber({ likes: likes.map(nameless), lately: lately.map(nameless), seen: seen.map(nameless), lists: lists.map((list): OwnList => ({ ...list, made, songs: list.songs.map(nameless) })) });
  const every = [now.likes, now.lately, now.seen, ...now.lists.map(({ songs }) => songs)].flat();
  const ours = new Map(page.painted([...new Set(rowsOf(lib, every))]).map((song) => [song.id, saved(song)]));
  const some = (songs: Saved[]) => songs.flatMap(({ id, at }) => {
    const song = ours.get(id);
    return song ? [{ ...song, at }] : [];
  });
  return {
    things: { likes: some(now.likes), lately: some(now.lately), seen: some(now.seen), lists: now.lists.map((list) => ({ ...list, songs: some(list.songs) })), usual },
    gone: new Set(every.map(({ id }) => id)).size - ours.size,
  };
}

/** What would come in, without doing it */
function tried(mine: Mine, text: string) {
  const own = { mine, renumber: <T,>(things: T) => things, look: () => false, change(edit: (mine: Mine) => Mine) { own.mine = edit(own.mine); } };
  return restore(own, text);
}

function What({ page, lib, own, load }: All & { load: Load }) {
  // Songs from a chart come a moment after the others. The link names the charts, and our server is asked for those, never for a song.
  const [charted, setCharted] = useState(!load.charts.length);
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    if (!charted) void Promise.all(load.charts.map((name) => page.language(lib, name))).then(() => setCharted(true));
    const end = setTimeout(() => setWaited(true), PATIENCE);
    return () => clearTimeout(end);
  }, []);
  const { things, gone } = useMemo(() => named(page, lib, own, load), [page.charted]);
  const ready = !gone || (page.indian && charted) || waited;
  const text = useMemo(() => fileOf({ mine: things }), [things]);
  const more = useMemo(() => tried(own.mine, text), [own.mine, text]);
  const news = more ? listed([more.songs > 0 && many(more.songs, "song"), more.lists > 0 && many(more.lists, "list"), more.usual && "your music app"]) : "";
  const [done, setDone] = useState("");
  // The page is another one then: up to its title, and the reading position with it
  useLayoutEffect(() => { if (done) page.top(); }, [done]);

  /** Everything in the link is new here, so the numbers above say it already */
  const all = more?.songs === new Set([things.likes, things.lately, things.seen ?? [], ...things.lists.map(({ songs }) => songs)].flat().map(({ id }) => id)).size;
  /** keep: the answer to the question that stands above the buttons. undefined: it was not asked, because it was answered before */
  const join = (keep?: boolean) => {
    if (keep !== undefined) own.answer(keep); // first, so that no second question comes
    restore(own, text);
    dropCode();
    const { likes, lists } = own.mine;
    const full = things.likes.some(({ id }) => !has(likes, id)) || things.lists.some(({ id }) => !lists.some((list) => list.id === id));
    setDone(`Added: ${all ? inside(things) : news}.${full ? ` There was no room for everything, because a device keeps ${many(MOST.likes, "liked song")} and ${many(MOST.lists, "list")}.` : ""}`);
  };

  if (done) {
    const loose = !own.stored && !own.asks; // after a no. While the question is open, it says itself what happens
    return (
      <section class="list" aria-labelledby="title">
        <Head title="Your songs are here" colour={5}>
          <p role="status">{done}</p>
          {loose && <p>{own.refused ? "Your browser does not let us keep them. They go when you close this page." : "They go when you close this page."}</p>}
        </Head>
        <div class="notice">
          <a class="button strong" {...page.link(myPage("songs"))}>Open your songs</a>
          {loose && !own.refused && <button type="button" class="button" onClick={() => own.answer(true)}>Keep them on this device</button>}
        </div>
      </section>
    );
  }
  const lists = things.lists.slice(0, 5);
  /** Nothing is kept without a yes. It is asked here and not afterwards, because whoever overlooked the question then lost all of it */
  const asked = news !== "" && own.mine.may !== "yes";
  return (
    <section class="list" aria-labelledby="title">
      <Head title="Songs from your other device" colour={5}>
        <p role="status">{!ready ? "One moment, we look at what is in the link…" : `In this link: ${inside(things) || "no song that we have"}.`}</p>
      </Head>
      {ready && (
        <div class="notice">
          {lists.length > 0 && <p>Lists: {lists.map(({ id, name }, i) => <span key={id}>{i > 0 && ", "}<bdi>{name}</bdi></span>)}{things.lists.length > lists.length && ` and ${things.lists.length - lists.length} more`}</p>}
          <p>{news ? `${all ? "All of it is new on this device." : `New on this device: ${news}.`} What is here already stays, and nothing is deleted.` : "Everything that we can take from this link is here already."}</p>
          {gone > 0 && <p>{many(gone, "song is", "songs are")} not on this site now, and cannot come with a link.</p>}
          {/* The one question, and all three answers to it look alike but for the first, which is why the visitor has come */}
          {asked && (
            <div>
              <h2 id="stay">Keep them on this device?</h2>
              <p>They then stay in this browser, with your likes, lists and history here. They never reach us, and you can delete them under "Your songs".</p>
            </div>
          )}
          <div class="steps" role="group" aria-labelledby={asked ? "stay" : undefined}>
            {asked ? <>
              <button type="button" class="button strong" onClick={() => join(true)}>Yes, add and keep them</button>
              <button type="button" class="button" onClick={() => join(false)}>Add them only for now</button>
            </> : news ? <button type="button" class="button strong" onClick={() => join()}>Add them to my songs</button> : <a class="button strong" {...page.link(myPage("songs"))}>Open your songs</a>}
            {news && <button type="button" class="button" onClick={() => { dropCode(); page.instead("/"); }}>No, thank you</button>}
          </div>
          {news && <p>Add them only if the link is your own. They come into this browser, so open the link in the one that you use every day.</p>}
          <p>We have taken the songs out of the address. But some browsers, Chrome for one, still keep the whole link in their list of visited pages. If others use this device, delete it there.</p>
        </div>
      )}
    </section>
  );
}
