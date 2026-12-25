// "Ten for today", at /?my=today: ten songs that go with the visitor's likes, each with its reason. today.ts makes them, on this device.
import "./finder.css";
import { useEffect, useMemo, useState } from "preact/hooks";
import { myPage } from "./address.ts";
import type { Library } from "./library.ts";
import { MOST, type Own, saved } from "./mine.ts";
import { MIX_LIKES, mixDay } from "./mixes.ts";
import type { Page, Shown } from "./page.ts";
import { Head, Nothing } from "./pieces.tsx";
import { usePlace } from "./place.ts";
import { SongRow } from "./song.tsx";
import { useStay } from "./stay.ts";
import { filled, newDay, planOf, songsOf, swapped, tenOf } from "./today.ts";
import { reasonText } from "./words.ts";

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
  const plan = useMemo(() => planOf(lib, own.mine, day), [likes]);
  const [state, set] = useState<"loading" | "failed">("loading");
  const load = () => {
    if (here || !plan) return;
    set("loading");
    void page.fetched(plan.seeds).then((came) => {
      if (!came) return set("failed");
      own.change((mine) => {
        const last = tenOf(mine);
        return last?.day === day ? mine : { ...mine, ten: newDay(lib, day, filled(lib, plan, mine, [], [...(last?.songs ?? []).map(([id]) => id), ...(last?.gone ?? [])], page.memory.skipped), last) };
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

  if (!songs.length && !plan) return <Few page={page} likes={likes.length} />;
  return (
    <section class="list ten" aria-labelledby="title">
      <Head title={TITLE} colour={1}>
        <p>Songs that go with the ones you like. The same all day, others tomorrow. Made on this device, and nothing about it is sent to us.</p>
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
              const liked = own.liked(song.id);
              const { title } = song.facts;
              return (
                <li key={i}>
                  <SongRow page={page} song={song} n={i + 1} why={reasonText(lib, { ...songs[i]!, src: "engine" })} />
                  <div class="moves">
                    <button type="button" aria-pressed={liked} aria-label={`${liked ? "Liked" : "Like"} ${title}`} onClick={() => page.prefer(song)}>{liked ? "Liked" : "Like"}</button>
                    <button type="button" id={`not-${i}`} aria-label={`Not this one: ${title}`} aria-disabled={going === i || undefined} onClick={(e) => void other(song, i, e.currentTarget)}>Not this one</button>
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
              {!own.refused && <button type="button" class="button" onClick={() => { place.current = { at: "title" }; own.answer(true); }}>Keep them, and my likes, on this device</button>}
            </div>
          )}
        </>
      )}
    </section>
  );
}

/** Too few likes, or only songs that are too new for us */
const Few = ({ page, likes }: { page: Page; likes: number }) => {
  const more = MIX_LIKES - likes;
  return (
    <section class="list" aria-labelledby="title">
      <Nothing title={TITLE} lit={Math.min(likes, MIX_LIKES - 1)} action={<><a class="button strong" {...page.link(myPage("taste"))}>Start with singers you like</a> <a class="button" {...page.link(myPage("finder"))}>Song finder</a></>}>
        <p>{more <= 0 ? "We still know too little about the songs that you like. Like a few others too." : `Ten songs a day that go with the ones you like. ${likes ? `Like ${more} more` : "Like five songs"}, and they are here.`}</p>
      </Nothing>
    </section>
  );
};
