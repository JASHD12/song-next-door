// "From song to song", at /?my=way#<first>-<last>: how one song leads to another, each step with its reason. The search is in way.ts.
import { useEffect, useMemo, useState } from "preact/hooks";
import { songsBehind, songsPage } from "./address.ts";
import { ChooseSong, KeepOrShare, Picked, useRows, write } from "./choose-song.tsx";
import { SHELVES } from "./files.ts";
import { placed } from "./folder.ts";
import type { Library } from "./library.ts";
import type { Own } from "./mine.ts";
import type { Page } from "./page.ts";
import { Doors, Head } from "./pieces.tsx";
import { usePlace } from "./place.ts";
import { PlayAll } from "./play-all.tsx";
import { SongRow } from "./song.tsx";
import { useStay } from "./stay.ts";
import { findWay, type Way } from "./way.ts";
import { reasonText } from "./words.ts";

/** Ways of this visit, so that Back finds the page as long as it was */
const found = new Map<string, Way | null>();
const ENDS = ["first", "last"] as const;

export function WayPage({ page, lib, own }: { page: Page; lib: Library; own: Own }) {
  /** Two Apple numbers. 0: not chosen yet */
  const [ids, set] = useState<number[]>(() => { const [from = 0, to = 0] = songsBehind(location, 2); return [from, to]; });
  const rows = useRows(page, lib, ids);
  usePlace(page);
  const place = useStay();
  const [said, say] = useState("");
  const choose = (end: number, row: number) => {
    const next = ids.map((id, i) => (i === end ? (row < 0 ? 0 : lib.shop.song(row).id) : id));
    set(next);
    write(placed(songsPage("way", next.some(Boolean) ? next : [])));
    place.current = { at: row < 0 ? `${ENDS[end]}-song` : next[1 - end] ? `change-${ENDS[end]}` : `${ENDS[1 - end]}-song` };
    say(row < 0 ? "" : `${lib.shop.song(row).title} is the ${ENDS[end]} song.`);
  };
  const there = rows?.filter((row) => row >= 0) ?? [];
  const songs = useMemo(() => page.painted(there), [there.join()]);
  const [from = -1, to = -1] = rows ?? [];
  return (
    <section class="list" aria-labelledby="title">
      <Head title="From song to song" colour={2} picture={<Doors songs={songs} colour={2} />}>
        <p>Choose a first and a last song, and see how one leads to the other.</p>
      </Head>
      {!rows && <p class="notice" role="status">Looking for the songs of this link…</p>}
      {rows && ids.some((id, i) => id && rows[i]! < 0) && <p class="notice">A song of this link is not on this site now. Choose another one.</p>}
      {rows?.map((row, end) => {
        const song = songs.find((one) => one.row === row);
        const name = ENDS[end]!;
        return song
          ? <ul key={name} class="lines mine" aria-label={end ? "Last song" : "First song"}><li><Picked page={page} song={song} id={`change-${name}`} says="Change" away={() => choose(end, -1)} /></li></ul>
          : <ChooseSong key={name} page={page} lib={lib} id={`${name}-song`} label={end ? "Last song" : "First song"} out={there} begins={end === 0 || there.length > 0} take={(row) => choose(end, row)} />;
      })}
      <p class="unseen" role="status">{said}</p>
      {from >= 0 && to >= 0 && <Steps key={`${from}-${to}`} page={page} lib={lib} own={own} from={from} to={to} />}
    </section>
  );
}

function Steps({ page, lib, own, from, to }: { page: Page; lib: Library; own: Own; from: number; to: number }) {
  const key = `${from}-${to}`;
  const [way, set] = useState<Way | null | "loading" | "failed">(() => (found.has(key) ? found.get(key)! : "loading"));
  useEffect(() => {
    if (way !== "loading") return;
    let here = true;
    void findWay(lib, from, to, (rows) => page.fetched(rows), (row) => lib.shop.song(row).id % SHELVES).then((now) => {
      if (now !== "failed") found.set(key, now);
      if (here) set(now);
    });
    return () => { here = false; };
  }, [way]);
  const steps = Array.isArray(way) ? way : [];
  const rows = [from, ...steps.map(({ row }) => row)];
  const songs = useMemo(() => page.painted(rows), [way]);
  const ends = [from, to].map((row) => lib.shop.song(row));
  const name = `From ${ends[0]!.title} to ${ends[1]!.title}`;
  const both = page.link(songsPage("blend", ends.map(({ id }) => id)));
  if (way === "loading") return <p class="notice" role="status">Looking for a way…</p>;
  if (way === "failed") return (
    <div class="notice" role="alert">
      <p>Could not load the songs. Check your connection.</p>
      <button type="button" class="button strong" onClick={() => { document.getElementById("title")?.focus({ preventScroll: true }); set("loading"); }}>Try again</button>
    </div>
  );
  if (!way) return (
    <div class="notice" role="status">
      <p>{lib.shop.base(from) === lib.shop.base(to) ? "These two have the same title, so we look for no way between them. Change one of them, or mix them:" : "We found no way between these two songs. You can mix them instead:"}</p>
      <a class="button strong" {...both}>Mix both songs</a>
    </div>
  );
  return (
    <>
      <h2>{steps.length} steps from one to the other</h2>
      <PlayAll page={page} rows={rows} from={name} />
      <KeepOrShare page={page} own={own} name={name} rows={rows} />
      <ol class="lines steps-on">
        {songs.map((song, i) => <li key={song.id}><SongRow page={page} song={song} n={i + 1} why={i ? reasonText(lib, { ...steps[i - 1]!, src: "engine" }) : "Here it begins"} /></li>)}
      </ol>
      <p class="hint">Each song says how it follows the one before it.</p>
      <p class="hint"><a class="button" {...both}>Mix both songs</a></p>
    </>
  );
}
