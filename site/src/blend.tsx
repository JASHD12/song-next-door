// "Mix songs", at /?my=blend#<Apple numbers>: two to five songs, and 30 that go with them. The sums are in blend.ts.
import { useEffect, useMemo, useState } from "preact/hooks";
import { songsBehind, songsPage } from "./behind.ts";
import { blend, helpers, LEAST_SONGS, madeOf, MOST_SONGS } from "./blend.ts";
import { ChooseSong, KeepOrShare, namesOf, Picked, useRows, write } from "./choose-song.tsx";
import { placed } from "./folder.ts";
import type { Library } from "./library.ts";
import type { Own } from "./mine.ts";
import type { Page } from "./page.ts";
import { Doors, Head } from "./pieces.tsx";
import { usePlace } from "./place.ts";
import { PlayAll } from "./play-all.tsx";
import type { Pick } from "./rank.ts";
import { SongRow } from "./song.tsx";
import { useStay } from "./stay.ts";
import { languageName, reasonText } from "./words.ts";

/** Mixes of this visit, so that Back finds the page as long as it was */
const made = new Map<string, Pick[]>();

export function BlendPage({ page, lib, own }: { page: Page; lib: Library; own: Own }) {
  const [ids, set] = useState(() => [...new Set(songsBehind(location, MOST_SONGS))]);
  const all = useRows(page, lib, ids);
  const rows = useMemo(() => [...new Set(all?.filter((row) => row >= 0))], [all?.join()]);
  const songs = useMemo(() => page.painted(rows), [rows]);
  const missing = all ? all.filter((row) => row < 0).length : 0;
  usePlace(page);
  const place = useStay();
  const [said, say] = useState("");
  const choose = (next: number[], at: string, news: string) => {
    const now = next.map((row) => lib.shop.song(row).id);
    set(now);
    write(placed(songsPage("blend", now)));
    place.current = { at };
    say(news);
  };
  const enough = rows.length >= LEAST_SONGS;
  /** Nearly no song goes with a Hindi and with a Tamil one, so nobody is told that */
  const several = new Set(songs.map(({ facts }) => facts.language).filter(Boolean)).size > 1;
  return (
    <section class="list blend" aria-labelledby="title">
      <Head title="Mix songs" colour={4} picture={<Doors songs={songs} colour={4} />}>
        <p>{enough && several ? "Each of these songs brings others in its own language" : enough ? `Songs that fit ${rows.length === 2 ? "both" : `all ${rows.length}`} of these` : "Choose two to five songs. You get 30 that go with them."}</p>
      </Head>
      {!all && <p class="notice" role="status">Looking for the songs of this link…</p>}
      {missing > 0 && <p class="notice">{missing === 1 ? "One song of this link is" : `${missing} songs of this link are`} not on this site now.</p>}
      {songs.length > 0 && (
        <ol class="lines mine" aria-label="Your songs for this mix">
          {songs.map((song) => <li key={song.id}><Picked page={page} song={song} id={`out-${song.id}`} says="Take out" away={() => choose(rows.filter((row) => row !== song.row), "one-more", `${song.facts.title} is out.`)} /></li>)}
        </ol>
      )}
      {all && (rows.length < MOST_SONGS
        ? <ChooseSong page={page} lib={lib} id="one-more" label={["First song", "One more song"][rows.length] ?? "Add another song"} out={rows} begins={rows.length < LEAST_SONGS} take={(row) => choose([...rows, row], "one-more", `${lib.shop.song(row).title} is in the mix.`)} />
        : <p class="hint" id="one-more" tabIndex={-1}>That is all there is room for. Take one out to add another.</p>)}
      <p class="unseen" role="status">{said}</p>
      {enough && <Mixed key={rows.join()} page={page} lib={lib} own={own} rows={rows} name={`Mix of ${namesOf(songs)}`} />}
      {enough && rows.length === 2 && <p class="hint"><a class="button" {...page.link(songsPage("way", songs.map(({ id }) => id)))}>See the way from one to the other</a></p>}
    </section>
  );
}

function Mixed({ page, lib, own, rows, name }: { page: Page; lib: Library; own: Own; rows: number[]; name: string }) {
  const key = rows.join();
  const [mix, set] = useState<Pick[] | "loading" | "failed">(() => made.get(key) ?? "loading");
  useEffect(() => {
    if (mix !== "loading") return;
    let here = true;
    void (async () => {
      if (!(await page.fetched(rows))) return here && set("failed");
      await page.fetched(helpers(lib.shop, rows)); // without them it is still a mix
      if (!here) return;
      made.set(key, blend(lib, rows));
      set(made.get(key)!);
    })();
    return () => { here = false; };
  }, [mix]);
  const there = typeof mix === "string" ? [] : mix;
  const shown = useMemo(() => page.painted(there.map(({ row }) => row)), [mix]);
  if (mix === "failed") return (
    <div class="notice" role="alert">
      <p>Could not load the songs. Check your connection.</p>
      <button type="button" class="button strong" onClick={() => { document.getElementById("title")?.focus({ preventScroll: true }); set("loading"); }}>Try again</button>
    </div>
  );
  if (mix === "loading") return <p class="notice" role="status">Mixing songs…</p>;
  const parts = madeOf(lib, there).map(([code, count]) => `${count} ${languageName(lib, code) || "other"}`);
  return (
    <>
      <h2>Your mix: {there.length} songs</h2>
      {parts.length > 1 && <p class="hint">{parts.slice(0, -1).join(", ")} and {parts.at(-1)} songs, in turns.</p>}
      <PlayAll page={page} rows={there.map(({ row }) => row)} from={name} />
      <KeepOrShare page={page} own={own} name={name} rows={there.map(({ row }) => row)} />
      <ol class="lines mixed">
        {shown.map((song, i) => <li key={song.id}><SongRow page={page} song={song} n={i + 1} why={reasonText(lib, { ...there[i]!, src: "engine" })} /></li>)}
      </ol>
    </>
  );
}
