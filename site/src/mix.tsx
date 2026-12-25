// The page of one mix, and the row of all mixes for "Your songs". The songs come from mixes.ts, made on this device.
import { useEffect, useMemo, useState } from "preact/hooks";
import { myPage } from "./address.ts";
import type { Library } from "./library.ts";
import { type Mine, MOST, type Own, saved } from "./mine.ts";
import { type Mix, MIX_LIKES, mixDay, mixes, mixReason, mixSongs, type MixSong } from "./mixes.ts";
import type { Page } from "./page.ts";
import { Doors, Head, Mark, Nothing, Thing } from "./pieces.tsx";
import { PlayAll } from "./play-all.tsx";
import { Beginning } from "./saved-songs.tsx";
import { Shelf } from "./shelf.tsx";
import { sign } from "./sign.ts";
import { ROOM, SongRow } from "./song.tsx";
import { useStay } from "./stay.ts";
import { COLOURS } from "./wall.ts";

/** A mix keeps its colour. */
const colour = ({ number }: Mix) => (number - 1) % COLOURS;
const today = () => mixDay(new Date());
/** What to do before there are mixes */
const missing = ({ likes }: Mine) => {
  const more = MIX_LIKES - likes.length;
  return `They are made from songs that you like. ${likes.length ? `${more} more ${more === 1 ? "like" : "likes"}` : "Like five songs"}, and they are here.`;
};

/** number: from 1. There may be no such mix */
export function MixPage({ page, lib, own, number }: { page: Page; lib: Library; own: Own; number: number }) {
  // As it was when the page was opened: nothing changes under the visitor's hands, not even at four in the morning.
  const [all] = useState(() => mixes(lib, own.mine, today()));
  const mix = all.find((one) => one.number === number);
  if (mix) return <Songs page={page} lib={lib} own={own} mix={mix} others={all.filter((one) => one !== mix)} />;
  if (!all.length) return <NoMixes page={page} own={own} title="Mixes for you" />;
  return (
    <section class="list" aria-labelledby="title">
      <Head title="No such mix today" colour={0}><p>A new day brings new mixes.</p></Head>
      <Row page={page} mixes={all} name="Your mixes of today" />
    </section>
  );
}

/** The other ways to songs that this page leads to */
const Ways = ({ page }: { page: Page }) => (
  <ul class="ways">
    <li><Thing page={page} what="today" name="Ten for today" says="Ten songs a day, from the songs that you like" picture={<Mark sign="sun" colour={1} />} kind="flat" /></li>
    <li><Thing page={page} what="finder" name="Song finder" says="Choose language, years, singer and how well known" picture={<Mark sign="find" colour={3} />} kind="flat" /></li>
    <li><Thing page={page} what="blend" name="Mix songs" says="Choose 2 to 5 songs, get 30 that fit them all" picture={<Mark sign="blend" colour={4} />} kind="flat" /></li>
    <li><Thing page={page} what="way" name="From song to song" says="Choose two songs, see how one leads to the other" picture={<Mark sign="way" colour={2} />} kind="flat" /></li>
  </ul>
);

/** Five doors, and a light goes on with each like. */
const NoMixes = ({ page, own, title }: { page: Page; own: Own; title: string }) => (
  <>
    <section class="list" aria-labelledby="title">
      <Nothing title={title} lit={own.mine.likes.length} action={<><a class="button strong" {...page.link(myPage("taste"))}>Start with singers you like</a> <a class="button" {...page.link("/")}>Find songs</a></>}>
        <p>{missing(own.mine)}</p>
      </Nothing>
    </section>
    {title === "Mixes" && <Ways page={page} />}
    <Beginning page={page} />
  </>
);

/** All mixes of today, or how they come to be. The menu leads here. */
export function MixesPage({ page, lib, own }: { page: Page; lib: Library; own: Own }) {
  const [all] = useState(() => mixes(lib, own.mine, today()));
  if (!all.length) return <NoMixes page={page} own={own} title="Mixes" />;
  return (
    <section class="list" aria-labelledby="title">
      <Head title="Mixes" colour={0}><p>Made on this device from the songs that you like. New every day.</p></Head>
      <Ways page={page} />
      <h2>Your mixes of today</h2>
      <ul class="mixes">{all.map((mix) => <MixTile key={mix.number} page={page} mix={mix} />)}</ul>
    </section>
  );
}

function Songs({ page, lib, own, mix, others }: { page: Page; lib: Library; own: Own; mix: Mix; others: Mix[] }) {
  const { title, about, seeds } = mix;
  const made = () => mixSongs(lib, mix, page.memory.skipped);
  // On the way back they are there at once, so that the visitor returns to the same height.
  const [songs, set] = useState<MixSong[] | "loading" | "failed">(() => (seeds.every((row) => lib.shop.next.has(row)) ? made() : "loading"));
  const load = () => {
    set("loading");
    let here = true;
    void page.fetched(seeds).then((came) => { if (here) set(came ? made() : "failed"); });
    return () => { here = false; };
  };
  useEffect(() => (songs === "loading" ? load() : undefined), []);
  const there = typeof songs === "string" ? [] : songs;
  const shown = useMemo(() => page.painted(there.map(({ row }) => row)), [songs]);
  /** The number of the list that the visitor made of it. null: not yet. 0: there are too many lists */
  const [list, keep] = useState<number | null>(null);
  const kept = own.mine.lists.find(({ id }) => id === list);
  /** For the two buttons here that go when they are tapped */
  const place = useStay();
  const date = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long" });

  return (
    <section class="list mix" aria-labelledby="title">
      <div class={`board mast wall c${colour(mix)}`}>
        <Doors songs={useMemo(() => page.painted(mix.from.slice(0, 12)), [mix])} colour={colour(mix)} />
        <div class="front">
          <h1 id="title" class={`sign ${sign(title, ROOM.song)}`} tabIndex={-1}>{title}</h1>
          <p>{about}</p>
        </div>
        <div class="choices">
          {kept
            ? <a id="kept" {...page.link(myPage(`list-${kept.id}`))}>Open your list</a>
            : <button type="button" aria-disabled={!there.length || undefined} onClick={() => { if (there.length) { place.current = { at: "kept" }; keep(own.make(`${title}, ${date}`, shown.map(saved))); } }}>Keep as a list</button>}
          {list === 0 ? <p class="full" role="status">You have {MOST.lists} lists already. Delete one, then there is room.</p> : <span class="unseen" role="status">{kept ? "Kept as a list" : ""}</span>}
        </div>
      </div>
      {songs === "failed" ? (
        <div class="notice" role="alert">
          <p>Could not load the songs. Check your connection.</p>
          <button type="button" class="button strong" onClick={() => { place.current = { at: "title" }; load(); }}>Try again</button>
        </div>
      ) : songs === "loading" ? <p class="notice wait" role="status">Mixing songs…</p> : (
        <>
          <PlayAll page={page} rows={there.map(({ row }) => row)} from={title} />
          <ol class="lines">
            {shown.map((song, i) => (
              <li key={song.id}>
                <SongRow page={page} song={song} n={i + 1} why={mixReason(lib, there[i]!)} />
              </li>
            ))}
          </ol>
          <p class="hint">New songs tomorrow, from the likes that you have by then.</p>
          <Row page={page} mixes={others} name="Your other mixes" />
        </>
      )}
    </section>
  );
}

/** A mix: three doors in the colours of songs that it is made from, and its name in large letters */
function MixTile({ page, mix }: { page: Page; mix: Mix }) {
  const songs = useMemo(() => page.painted(mix.from.slice(0, 12)), [mix]);
  return (
    <li>
      <a class={`mix-tile wall c${colour(mix)}`} {...page.link(myPage(`mix-${mix.number}`))}>
        <Doors songs={songs} colour={colour(mix)} />
        <span class={`sign ${sign(mix.title, ROOM.house)}`}>{mix.title}</span>{" "}
        <span class="says">{mix.seeds.length < mix.from.length || mix.title === "Something new" ? "New every day" : `From ${mix.from.length} likes`}</span>
      </a>
    </li>
  );
}

const Row = ({ page, mixes, name }: { page: Page; mixes: Mix[]; name: string }) =>
  (mixes.length ? <Shelf id="mixes" title={name} kind="mixes">{mixes.map((mix) => <MixTile key={mix.number} page={page} mix={mix} />)}</Shelf> : null);

/** The mixes as a row, with a heading of their own. Shown by "Your songs" */
export function Mixes({ page, lib, own }: { page: Page; lib: Library; own: Own }) {
  const [day] = useState(today);
  const { likes, lately } = own.mine;
  const all = useMemo(() => mixes(lib, { likes, lately }, day), [lib, likes, lately, day]);
  if (all.length) return <Row page={page} mixes={all} name="Mixes for you" />;
  return (
    <section aria-labelledby="mixes">
      <h2 id="mixes">Mixes for you</h2>
      <p class="few">{missing(own.mine)}</p>
    </section>
  );
}
