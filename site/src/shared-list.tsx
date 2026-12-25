// What a friend sees who opens the link to a list. The list stands behind the # of the address, so our server never gets to know it: see
// list-link.ts. It comes from outside: its name is only ever shown as text, and its songs are those that we have ourselves.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { myPage } from "./address.ts";
import type { Library } from "./library.ts";
import { inTurns, readLink } from "./list-link.ts";
import { MOST, type Own, rowsOf, saved } from "./mine.ts";
import { listName } from "./add-to-list.tsx";
import type { Page } from "./page.ts";
import { Front, Head } from "./pieces.tsx";
import { PlayAll } from "./play-all.tsx";
import { CLIPS, FULL, NAME } from "./settings.ts";
import { sign } from "./sign.ts";
import { ROOM, SongRow } from "./song.tsx";
import { COLOURS } from "./wall.ts";

/** For somebody who has never been here: what this is, and how to hear it. A site says only what it can do */
const HELLO = `${NAME} finds songs that go well together, without a login. Open a song to ${FULL ? "play it" : CLIPS ? "hear a part of it, or to play all of it in your music app" : "play it in your music app"}.`;

/** So long we wait for the songs of the chart if the list has one that we do not know. The same as in page.ts */
const PATIENCE = 3000;

const count = (songs: number) => (songs === 1 ? "1 song" : `${songs.toLocaleString("en-IN")} songs`);

export function SharedList({ page, lib, own }: { page: Page; lib: Library; own: Own }) {
  // Somebody may open another list at the same address, where only the part behind the # is new. page.view is a new one each time.
  const [hash, list] = useMemo(() => [location.hash, readLink(location.hash)] as const, [page.view]);
  if (list) return <TheList key={hash} page={page} lib={lib} own={own} list={list} />;
  return (
    <section class="list" aria-labelledby="title">
      <Head title="This link does not work" colour={5} />
      <WayOn page={page} text="A list stands in its link, and a part of this one is missing or not as it was. Ask for the whole link once more. Or start with a song of your own:" />
    </section>
  );
}

const WayOn = ({ page, text }: { page: Page; text: string }) => (
  <div class="notice">
    <p>{text}</p>
    <a class="button strong" {...page.link("/")}>Pick a song</a>
  </div>
);

/** What this page keeps in its step of the browser's history, so that Back finds the mix again */
const wasMixed = (): boolean => Object(history.state).mixed === true;

function TheList({ page, lib, own, list }: { page: Page; lib: Library; own: Own; list: NonNullable<ReturnType<typeof readLink>> }) {
  const name = list.name || "A shared list";
  const { likes, lists } = own.mine;

  // A song that we do not know may be one of the chart, and those come a moment after the others. What comes even later moves no line here:
  // it is counted, a sentence below the list speaks of it, and it is in the copy that the visitor keeps.
  // The link names the languages whose chart may have such a song. Our server is asked for those charts, never for a song of the list.
  const [waited, setWaited] = useState(false);
  const [charted, setCharted] = useState(!list.charts);
  const all = useMemo(() => rowsOf(lib, list.songs).length === list.songs.length, [page.charted]);
  const ready = all || (page.indian && charted) || waited;
  useEffect(() => {
    if (!all && list.charts) void Promise.all(list.charts.map((code) => page.language(lib, code))).then(() => setCharted(true));
  }, []);
  useEffect(() => {
    if (ready) return;
    const end = setTimeout(() => setWaited(true), PATIENCE);
    return () => clearTimeout(end);
  }, [ready]);

  const [arrived, some] = useMemo(() => { const rows = ready ? [...new Set(rowsOf(lib, list.songs))] : []; return [rows, rows.length > 0]; }, [ready, page.charted]);

  const [mixed, setMixed] = useState(wasMixed);
  const mix = () => {
    history.replaceState({ ...Object(history.state), mixed: !mixed }, "");
    setMixed(!mixed);
  };
  const { songs, both, theirs } = useMemo(() => {
    const theirs = arrived;
    const { both, all } = inTurns(theirs, mixed ? rowsOf(lib, own.mine.likes) : []);
    return { songs: page.painted(all), both: new Set(both), theirs: new Set(theirs) };
  }, [ready, mixed, some]);
  const late = arrived.filter((row) => !theirs.has(row));
  /** What a copy gets: a list alone in its own order, a mix with the late ones at its end */
  const whole = useMemo(() => (!late.length ? songs : mixed ? [...songs, ...page.painted(late)] : page.painted(arrived)), [songs, arrived]);
  const missing = list.songs.length - arrived.length;
  const facts = !ready ? "Loading songs…" : missing ? `${count(whole.length)}, and ${missing} that we do not have` : count(whole.length);

  /** The visitor's own copy, as long as it has the same songs in the same order */
  const copy = lists.find((l) => l.songs.length === whole.length && l.songs.every(({ id }, i) => id === whole[i]?.id));
  const [full, setFull] = useState(false);
  const link = useRef<HTMLAnchorElement>(null);
  const tapped = useRef(false);
  const keep = () => {
    tapped.current = own.make(listName(mixed ? `${name} and my likes` : name, lists.map((l) => l.name)), whole.map(saved)) > 0;
    setFull(!tapped.current);
  };
  // The button that was tapped is a link now. The reading position goes there.
  useLayoutEffect(() => {
    if (tapped.current && copy) link.current?.focus({ preventScroll: true });
    if (copy) tapped.current = false;
  });

  const colour = (list.songs[0]?.id ?? 0) % COLOURS;
  return (
    <section class="list shared" aria-labelledby="title">
      <div class={`mast wall c${colour}`}>
        <Front songs={songs.slice(0, 12)} colour={colour} />
        <div class="front">
          <h1 id="title" class={`sign ${sign(name, ROOM.song)}`} tabIndex={-1}><bdi>{name}</bdi></h1>
          <p>A list that somebody shared with you</p>
          <p role="status">{facts}{mixed && ", with your likes in turns"}{mixed && both.size > 0 && `. First ${both.size === 1 ? "the one" : `the ${both.size}`} in both`}</p>
          <p>{HELLO}</p>
        </div>
        {songs.length > 0 && (
          <div class="choices">
            {copy ? <a ref={link} {...page.link(myPage(`list-${copy.id}`))}>Kept. Open my copy</a> : <button type="button" onClick={keep}>Keep this list</button>}
            {(likes.length > 0 || mixed) && <button type="button" onClick={mix}>{mixed ? "Without my likes" : "Mix it with my likes"}</button>}
            {full && !copy && <p class="beneath" role="alert">You have {MOST.lists} lists already, and no more fit. Delete one first.</p>}
          </div>
        )}
      </div>
      {songs.length > 0 ? (
        <>
          <PlayAll page={page} rows={songs.map((song) => song.row)} from={name} />
          <ol class="lines">
            {songs.map((song, i) => (
              <li key={song.id}>
                <SongRow page={page} song={song} n={i + 1} why={!mixed ? undefined : both.has(song.row) ? "In both" : theirs.has(song.row) ? undefined : "From your likes"} />
              </li>
            ))}
          </ol>
          {late.length > 0 && <p class="small-print">{late.length === 1 ? "1 more song came late. It is" : `${late.length} more songs came late. They are`} in the copy that you keep.</p>}
        </>
      ) : ready && <WayOn page={page} text="None of these songs is on this site now. Start with another one:" />}
    </section>
  );
}
