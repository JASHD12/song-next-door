// "Ten for today", at /?my=today: ten songs that go with the visitor's likes or chosen singers, each with its reason. today.ts makes them, on this device.
import "./finder.css";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { myPage } from "./address.ts";
import type { Library } from "./library.ts";
import { MOST, type Own, rowsOf, saved } from "./mine.ts";
import { MIX_LIKES, mixDay } from "./mixes.ts";
import { useOnRoot } from "./on-root.ts";
import type { Page, Shown } from "./page.ts";
import { Head, Nothing } from "./pieces.tsx";
import { usePlace } from "./place.ts";
import { SongRow } from "./song.tsx";
import { useStay } from "./stay.ts";
import { mix } from "./taste.ts";
import { filled, newDay, planOf, songsOf, swapped, tenOf, whyToday } from "./today.ts";

const TITLE = "Ten for today";
const NO_NET = "Check your connection.";

/** Drawn anew with every page that is opened, also after midnight */
export const Today = (all: { page: Page; lib: Library; own: Own }) => <Tens key={all.page.look.count} {...all} />;

function Tens({ page, lib, own }: { page: Page; lib: Library; own: Own }) {
  usePlace(page);
  // As it was when the page was opened: nothing changes under the visitor's hands, not even at four in the morning.
  const [day] = useState(() => mixDay(new Date()));
  const { likes } = own.mine;
  const ten = useMemo(() => tenOf(own.mine), [own.mine.ten]);
  const here = ten?.day === day ? ten : undefined;
  const songs = useMemo(() => (here ? songsOf(lib, here) : []), [here]);
  const plan = useMemo(() => planOf(lib, own.mine, day, page.taste, ten), [likes, ten]);
  /** Too few likes when the page was opened. It stays so until the visitor asks for the ten, because they may be in the middle of liking */
  const [few, stay] = useState(() => !songs.length && !plan);
  const [state, set] = useState<"loading" | "failed">("loading");
  const load = () => {
    if (here || !plan) return;
    set("loading");
    void page.fetched(plan.seeds).then((came) => {
      if (!came) return set("failed");
      own.change((mine) => {
        const last = tenOf(mine);
        return last?.day === day ? mine : { ...mine, ten: newDay(lib, day, filled(lib, plan, mine, [], [...(last?.songs ?? []).map(([id]) => id), ...(last?.gone ?? [])], page.memory.skipped), last, plan.taste) };
      });
    });
  };
  useEffect(load, []);

  const shown = useMemo(() => page.painted(songs.map(({ row }) => row)), [songs]);
  const place = useStay();
  /** The place of the song that is about to go */
  const [going, go] = useState(-1);
  /** at: the place of a song that could not be changed. text: for everybody. said: for the screen reader */
  const [trouble, tell] = useState<{ at: number; text: string } | null>(null);
  const [said, say] = useState("");
  const other = async (song: Shown, at: number, button: HTMLElement) => {
    if (going >= 0) return;
    go(at);
    tell(null);
    const came = plan !== null && await page.fetched(plan.seeds);
    go(-1);
    const now = tenOf(own.mine);
    if (!now || now.day !== day) return;
    if (plan && !came) return tell({ at, text: `Could not load another song. ${NO_NET}` });
    const have = songsOf(lib, now);
    // Without the song that goes. The first new one stands behind the others
    const next = plan && filled(lib, plan, own.mine, have.filter(({ row }) => row !== song.row), now.gone, [...page.memory.skipped, song.row])[have.length - 1];
    if (!next) return tell({ at, text: "We have no other song for today." });
    place.current = { at: `not-${at}`, top: button.getBoundingClientRect().top };
    say(`${song.facts.title} is gone. Here is ${lib.shop.song(next.row).title}.`);
    own.change((mine) => {
      const ten = tenOf(mine);
      return ten?.day === day ? { ...mine, ten: swapped(lib, ten, song.id, next) } : mine;
    });
  };

  /** The number of the list that the visitor made of them. null: not yet. 0: there are too many lists */
  const [list, keep] = useState<number | null>(null);
  const kept = own.mine.lists.find(({ id }) => id === list);
  const date = new Date(`${day}T12:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long" });

  if (few) return <Few page={page} lib={lib} own={own} ready={plan !== null} open={() => { stay(false); page.top(); load(); }} />;
  return (
    <section class="list ten" aria-labelledby="title">
      <Head title={TITLE} colour={1}>
        <p>{here?.from ? `Songs by the singers you chose, and songs that go with them. ${likes.length < MIX_LIKES ? "Like five songs, and tomorrow's ten go with those." : "Tomorrow they go with the songs you like."}` : "Songs that go with the ones you like."} The same all day, others tomorrow. Made on this device, and nothing about it is sent to us.</p>
      </Head>
      {!songs.length ? (state === "failed" ? (
        <div class="notice" role="alert">
          <p>Could not load the songs. {NO_NET}</p>
          <button type="button" class="button strong" onClick={() => { place.current = { at: "title" }; load(); }}>Try again</button>
        </div>
      ) : here ? <div class="notice"><p>We found no song for today. Like a few others, and look again tomorrow.</p><a class="button strong" {...page.link("/")}>Find songs</a></div>
        : <p class="notice wait" role="status">Choosing ten songs…</p>) : (
        <>
          <ol class="lines sorting">
            {shown.map((song, i) => {
              const { title } = song.facts;
              return (
                <li key={i}>
                  <SongRow page={page} song={song} n={i + 1} why={whyToday(lib, songs[i]!, here?.from)} />
                  <div class="moves">
                    <LikeIt page={page} own={own} song={song} />
                    <button type="button" id={`not-${i}`} aria-label={`Skip ${title}`} aria-disabled={going === i || undefined} onClick={(e) => void other(song, i, e.currentTarget)}>Skip</button>
                  </div>
                  {trouble?.at === i && <p class="trouble" role="alert">{trouble.text}</p>}
                </li>
              );
            })}
          </ol>
          <p class="unseen" role="status">{said}</p>
          <div class="along">
            {kept
              ? <a id="kept" class="button" {...page.link(myPage(`list-${kept.id}`))}>Open your list</a>
              : <button type="button" class="button" onClick={() => { place.current = { at: "kept" }; keep(own.make(`${TITLE}, ${date}`, shown.map(saved))); }}>Keep them as a list</button>}
            <a class="button" {...page.link(myPage("mixes"))}>Your mixes</a>
            {list === 0 ? <p role="status">You have {MOST.lists} lists already. Delete one, then there is room.</p> : <span class="unseen" role="status">{kept ? "Kept as a list" : ""}</span>}
          </div>
          {!own.stored && !own.asks && (
            <div class="along">
              <p>These ten last until you close this page.</p>
              {!own.refused && <button type="button" class="button" onClick={() => { place.current = { at: "title" }; own.answer(true); }}>{here?.from ? "Keep them, and my singers," : "Keep them, and my likes,"} on this device</button>}
            </div>
          )}
        </>
      )}
    </section>
  );
}

/** So many songs to like at a time */
const SOME = 10;

/** Too few likes, or only songs that are too new for us: songs to like, right here, with a count. ready: there is enough now, and open shows the ten */
function Few({ page, lib, own, ready, open }: { page: Page; lib: Library; own: Own; ready: boolean; open: () => void }) {
  useOnRoot("onward");
  const likes = own.mine.likes.length;
  const more = MIX_LIKES - likes;
  // Well-known songs in the languages that the visitor has chosen, or that their likes are in. As they were when the page came, so that nothing moves
  const [all] = useState(() => {
    const had = rowsOf(lib, own.mine.likes);
    const languages = page.taste.languages.length ? page.taste.languages : [...new Set(had.map((row) => lib.shop.song(row).language).filter(Boolean))];
    return mix(lib, { languages, singers: [] }, [...had, ...page.memory.skipped], 5 * SOME).map(({ row }) => row);
  });
  const [parts, show] = useState(1);
  const list = useRef<HTMLOListElement>(null);
  // The button has moved down, so the reading position goes to the first of the new ones
  useLayoutEffect(() => { if (parts > 1) list.current?.children[(parts - 1) * SOME]?.querySelector("a")?.focus({ preventScroll: true }); }, [parts]);
  const shown = useMemo(() => page.painted(all.slice(0, parts * SOME)), [parts]);
  return (
    <section class="list" aria-labelledby="title">
      <Nothing title={TITLE} lit={Math.min(likes, MIX_LIKES)} action={<><a class="button" {...page.link(myPage("taste"))}>Start with singers you like</a> <a class="button" {...page.link(myPage("finder"))}>Song finder</a></>}>
        <p>{ready ? "Your ten songs for today are ready." : more <= 0 ? "We still know too little about the songs that you like. Like a few others too."
          : `Ten songs a day that go with the ones you like. ${likes ? `Like ${more} more` : "Like five songs"}, and they are here.`}</p>
      </Nothing>
      <h2 id="some">Songs to like</h2>
      <ol class="lines liking" aria-labelledby="some" ref={list}>
        {shown.map((song) => <li key={song.id}><SongRow page={page} song={song} /><LikeIt page={page} own={own} song={song} /></li>)}
      </ol>
      {all.length > parts * SOME && <button type="button" class="more" onClick={() => show(parts + 1)}>More songs</button>}
      <div class="onward">
        <p role="status">{ready ? "Your ten are ready" : more > 0 ? `${likes} of ${MIX_LIKES} liked` : "Like a few others too"}</p>
        {ready && <button type="button" class="button ahead" onClick={open}>Open my ten</button>}
      </div>
    </section>
  );
}

function LikeIt({ page, own, song }: { page: Page; own: Own; song: Shown }) {
  const liked = own.liked(song.id);
  return <button type="button" aria-pressed={liked} aria-label={`${liked ? "Liked" : "Like"} ${song.facts.title}`} onClick={() => page.prefer(song)}>{liked ? "Liked" : "Like"}</button>;
}
