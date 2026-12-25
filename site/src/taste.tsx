// "Start with singers you like", at /?my=taste: which languages, which singers, and then a mix. One question at a time, and each may be skipped.
// The answers are in page.taste, only in memory. Each question is a step in the browser's history, so Back leads to the one before.
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { myPage } from "./address.ts";
import type { Library } from "./library.ts";
import { MOST as KEEPS, type Own, saved } from "./mine.ts";
import { MIX_LIKES } from "./mixes.ts";
import { useOnRoot } from "./on-root.ts";
import type { Page } from "./page.ts";
import { usePlace } from "./place.ts";
import { Art, dividable } from "./art.tsx";
import { Front, Head } from "./pieces.tsx";
import { PlayAll } from "./play-all.tsx";
import { sign } from "./sign.ts";
import { ROOM, SongRow } from "./song.tsx";
import { OWN, WEB } from "./start.tsx";
import { useStay } from "./stay.ts";
import { HOUSES, houses, type Mixed, MOST, mix, nameOf, needed, still, why } from "./taste.ts";
import { COLOURS } from "./wall.ts";
import { buttonLanguages, factsOf } from "./words.ts";

/** What the browser remembers with each step. since: when this page was loaded. The answers of an earlier loading are gone */
interface Step { taste?: number; since?: number }
const step = (): Step => Object(history.state);
/** Without its answers a later question makes no sense, so then it is the first one again. */
const now = (): number => {
  const { taste, since } = step();
  return since === performance.timeOrigin && (taste === 2 || taste === 3) ? taste : 1;
};

export function Taste({ page, lib, own }: { page: Page; lib: Library; own: Own }) {
  const at = now();
  // After a reload in the middle, or on the way back to a question from before it: to the first question in the browser's history too,
  // so that Back does not lead through steps that are not there any more. Once for each step that the browser goes.
  useLayoutEffect(() => {
    const { taste = 1 } = step();
    if (at === 1 && taste > 1) history.go(1 - taste);
  }, [page.look.count]);
  const on = () => {
    history.replaceState({ ...step(), height: scrollY }, "");
    history.pushState({ taste: at + 1, since: performance.timeOrigin } satisfies Step, "");
    page.top();
  };
  const all = { page, lib, own, on };
  return at === 1 ? <Languages key={at} {...all} /> : at === 2 ? <Singers key={at} {...all} /> : <Mix key={at} {...all} />;
}
interface Props { page: Page; lib: Library; own: Own; /** To the next question */ on: () => void }

/** With the choice, or without one. */
const Onward = ({ says, chosen, next, on, children }: { says: string; chosen: number; next: string; on: () => void; children?: ComponentChildren }) => {
  useOnRoot("onward");
  return (
    <div class="onward">
      <p role="status">{says}</p>
      {children}
      <button type="button" class="button ahead" onClick={on}>{chosen ? next : "Skip"}</button>
    </div>
  );
};
const Back = ({ says }: { says: string }) => <button type="button" class="button" onClick={() => history.back()}>{says}</button>;

function Languages({ page, lib, on }: Props) {
  usePlace(page);
  const { languages, singers } = page.taste;
  const all = useMemo(() => buttonLanguages(lib), []);
  const tap = (code: string) => {
    const next = languages.includes(code) ? languages.filter((one) => one !== code) : [...languages, code];
    page.answer({ languages: next, singers: still(lib, next, singers), more: 0, list: 0 });
  };
  return (
    <section class="list taste" aria-labelledby="title">
      <Head title="Which languages do you like to hear?" colour={5}><p>One or more. Then we ask for singers, and make you a mix.</p></Head>
      <ul class="choose">
        {all.map(([code, name], i) => (
          <li key={code}>
            <button type="button" class={`wall c${colour(i)}`} aria-pressed={languages.includes(code)} onClick={() => tap(code)}>
              {OWN[code] && <><span lang={WEB[code] ?? code}>{OWN[code]}</span> </>}<span>{name}</span>
            </button>
          </li>
        ))}
      </ul>
      <Onward says={languages.length ? `${languages.length} chosen` : "Any language is fine"} chosen={languages.length} next="Next" on={on} />
    </section>
  );
}

function Singers({ page, lib, on }: Props) {
  usePlace(page);
  const { languages, singers, more } = page.taste;
  // One more than there is room for: then there are others to show.
  const all = useMemo(() => houses(lib, languages, HOUSES * (more + 1) + 1), [more]);
  const street = all.slice(0, HOUSES * (more + 1));
  const [full, tell] = useState(false);
  const tap = (singer: number) => {
    const had = singers.includes(singer);
    tell(!had && singers.length === MOST);
    if (had || singers.length < MOST) page.answer({ singers: had ? singers.filter((one) => one !== singer) : [...singers, singer], list: 0 });
  };

  // After "Show others" the reading position goes to the first of them, because the button moves down or goes.
  const list = useRef<HTMLUListElement>(null);
  const first = useRef(0);
  useLayoutEffect(() => {
    if (first.current) list.current?.children[first.current]?.querySelector("button")?.focus({ preventScroll: true });
    first.current = 0;
  }, [more]);

  return (
    <section class="list taste" aria-labelledby="title">
      <Head title="Whose voices do you love?" colour={5}><p>Choose up to five singers.</p></Head>
      <ul class="voices" ref={list}>
        {street.map(({ singer, song }, i) => {
          const name = lib.places.singers[singer] ?? "";
          const chosen = singers.includes(singer);
          return (
            <li key={singer}>
              <button type="button" class="face" aria-pressed={chosen} onClick={() => tap(singer)}>
                <Art colour={colour(i)} year={factsOf(lib, song).year} form="round">{initials(name)}</Art>
                <span class="name">{dividable(name)}</span>{" "}
                <span class="says"><span>{chosen ? "Chosen" : "Heard in"}</span> <span>{factsOf(lib, song).title}</span></span>
              </button>
            </li>
          );
        })}
      </ul>
      {all.length > street.length && <button type="button" class="others" onClick={() => { first.current = street.length; page.answer({ more: more + 1 }); }}>Show others</button>}
      <Onward says={full ? "Five is the most" : singers.length ? `${singers.length} of ${MOST} chosen` : "Not sure? Just skip."} chosen={singers.length} next="Make my mix" on={on}>
        <Back says="Back" />
      </Onward>
    </section>
  );
}

function Mix({ page, lib, own }: Props) {
  usePlace(page);
  const { taste } = page;
  const [lists] = useState(() => needed(lib, taste));
  const made = () => mix(lib, taste, page.memory.skipped);
  // On the way back from a song they are there at once, so that the visitor returns to the same height.
  const [songs, set] = useState<Mixed[] | "loading" | "failed">(() => (lists.every((row) => lib.shop.next.has(row)) ? made() : "loading"));
  const load = () => {
    set("loading");
    let here = true;
    void page.fetched(lists).then((came) => { if (here) set(came ? made() : "failed"); });
    return () => { here = false; };
  };
  useEffect(() => (songs === "loading" ? load() : undefined), []);
  const there = typeof songs === "string" ? [] : songs;
  const shown = useMemo(() => page.painted(there.map(({ row }) => row)), [songs]);
  const name = nameOf(lib, taste);
  const kept = own.mine.lists.find(({ id }) => id === taste.list);
  const [full, tell] = useState(false);
  /** For the two buttons here that go when they are tapped */
  const place = useStay();
  const keep = () => {
    if (!there.length) return;
    place.current = { at: "kept" };
    const list = own.make(name, shown.map(saved));
    tell(!list);
    page.answer({ list });
  };

  return (
    <section class="list mix" aria-labelledby="title">
      <div class={`board mast wall c${(taste.singers[0] ?? 0) % COLOURS}`}>
        <Front songs={shown.slice(0, 12)} colour={(taste.singers[0] ?? 0) % COLOURS} />
        <div class="front">
          <h1 id="title" class={`sign ${sign(name, ROOM.song)}`} tabIndex={-1}>{name}</h1>
          <p>{taste.singers.length ? "Your mix: well-known songs of theirs, and songs that fit them." : "Your mix: well-known songs, and songs that fit them."}</p>
        </div>
        <div class="choices">
          {kept
            ? <a id="kept" {...page.link(myPage(`list-${kept.id}`))}>Open your list</a>
            : <button type="button" aria-disabled={!there.length || undefined} onClick={keep}>Keep as a list</button>}
          <button type="button" onClick={() => history.back()}>Choose again</button>
          {full ? <p class="full" role="status">You have {KEEPS.lists} lists already. Delete one, then there is room.</p> : <span class="unseen" role="status">{kept ? "Kept as a list" : ""}</span>}
        </div>
      </div>
      {songs === "failed" ? (
        <div class="notice" role="alert">
          <p>Could not load the songs. Check your connection.</p>
          <button type="button" class="button strong" onClick={() => { place.current = { at: "title" }; load(); }}>Try again</button>
        </div>
      ) : songs === "loading" ? <p class="notice wait" role="status">Mixing songs…</p> : (
        <>
          <PlayAll page={page} rows={there.map(({ row }) => row)} from={name} />
          <ol class="lines liking">
            {shown.map((song, i) => {
              const liked = own.liked(song.id);
              return (
                <li key={song.id}>
                  <SongRow page={page} song={song} why={why(lib, there[i]!)} />
                  <button type="button" aria-pressed={liked} aria-label={`${liked ? "Liked" : "Like"} ${song.facts.title}`} onClick={() => page.prefer(song)}>{liked ? "Liked" : "Like"}</button>
                </li>
              );
            })}
          </ol>
          <p class="hint">Like songs here, and we learn from it. From {MIX_LIKES} likes on, "Your songs" has mixes for you.</p>
          {taste.singers.length > 0 && <div class="along"><a class="button" {...page.link(myPage("today"))}>Ten for today</a></div>}
        </>
      )}
    </section>
  );
}

/** "AS" for Arijit Singh, "S" for Sukhwinder */
const initials = (name: string) => name.split(/[\s.]+/).map((word) => [...word][0] ?? "").filter((letter) => /\p{L}/u.test(letter)).slice(0, 2).join("").toUpperCase();

/** The colour of a wall or house, so that no two neighbours are alike, with two, three or six side by side */
const colour = (i: number) => (i + 2 * Math.floor(i / COLOURS)) % COLOURS;
