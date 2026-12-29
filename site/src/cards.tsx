// The next songs: one large card and four smaller ones, which all look alike, because the report compares how people like them.
import { useEffect, useState } from "preact/hooks";
import { NoSongs } from "./app.tsx";
import { Cover, isExplicit, Listen } from "./apple-parts.tsx";
import { FullSong, More } from "./full-song.tsx";
import { FAILED, SLOW } from "./late.tsx";
import type { Dealt, Page, Shown } from "./page.ts";
import { sign } from "./sign.ts";
import { ROOM, Row } from "./song.tsx";
import { answer, nextFacts } from "./words.ts";

export function Cards({ page, here }: { page: Page; here: Shown }) {
  const { cards, songs, street } = page;
  // Before anybody taps on a reason
  useEffect(() => { page.bring().catch(() => { /* a tap asks again */ }); }, []);
  const loading = street === "loading" && songs !== "failed";
  /** Empty walls for the cards that will come, as high as they will be */
  const empty = loading ? [0, 1, 2, 3, 4].slice(cards.length) : [];
  return (
    <section class="street" aria-labelledby="next">
      <div class="begin">
        <h2 id="next" tabIndex={-1} aria-describedby={page.told ? "told" : undefined}>Next songs</h2>
        {/* Once, on the first song of a visit. Beside the heading, so that it takes no room. Who has been here before knows it: see theme.js */}
        {page.first && <p class="tell">Tap one to go on from there.</p>}
        {page.told && <p class="did" id="told">{page.told}</p>}
      </div>
      <ul class="cards" aria-busy={loading}>
        {cards.map((dealt, i) => <SongCard key={dealt.song.id} page={page} here={here} dealt={dealt} large={i === 0} />)}
        {empty.map((n) => <li key={n} class={n ? "card empty" : "card empty large"}>{n === cards.length && <p role="status">Loading the next songs…</p>}</li>)}
      </ul>
      {songs === "failed" ? <NoSongs page={page} /> : street === "failed" ? (
        <div class="notice" role="alert">
          <p>Could not load the next songs.</p>
          <button type="button" class="button strong" onClick={() => page.more()}>Try again</button>
        </div>
      ) : !loading && (cards.length ? (
        <>
          <button type="button" class="more" onClick={() => page.more()}>Five more</button>
          <p class="hint">Your likes and skips change the next five.</p>
        </>
      ) : <p class="notice">That is all we know after these songs. Search for another one.</p>)}
    </section>
  );
}

/** What the reason on a card means, after a tap on it. The first card has it from the build, until the songs are there */
function About({ page, dealt: { about, card, knew }, here }: { page: Page; dealt: Dealt; here: number }) {
  const [failed, fail] = useState(false);
  useEffect(() => { page.bring().catch(() => fail(true)); }, []);
  const { extra, lib } = page;
  return <span class="about">{extra && lib ? extra.explained(lib, card, here, () => knew === true) : about ?? (failed ? FAILED : SLOW)}</span>;
}

/** here: the song on screen, or `null` on a page without one. There the card brings the words for its reason along */
export function SongCard({ page, here, dealt, large }: { page: Page; here: Shown | null; dealt: Dealt; large: boolean }) {
  const { song, reason, mark } = dealt;
  const [open, turn] = useState(false);
  const { facts } = song;
  const id = `song-${song.row}`;
  // Off, but still in reach: a button that vanished from the keyboard's path would take the reading position with it.
  const off = mark ? "true" : undefined;
  const go = page.link(song.page);
  // Liked before, so it says so from the start. That is no vote on this card yet, and no vote takes the like back.
  const had = page.likes(song.id);
  return (
    <li class={`card wall c${song.colour} ${large ? "large" : ""} ${mark}`}>
      <div class="front">
        <Cover page={page} song={song} />
        <h3 id={id} class={`sign ${sign(facts.title, large ? ROOM.next : ROOM.small)}`}><a {...go}>{facts.title}</a></h3>
        <p class="facts"><Row facts={nextFacts(facts, here?.facts, reason)} explicit={isExplicit(page, song)} /></p>
        {/* It stands on the line that leads to this card. Its room is that of the reason. The answer to a Like or Skip grows up from there, so nothing moves. A tap explains it */}
        <p class={open ? "reason open" : "reason"} role="status" data-why={reason}>
          <button type="button" aria-expanded={open} aria-describedby={id} onClick={() => turn(!open)}><span>{mark ? answer(mark, facts) : reason}</span></button>
          {open && (here ? <About page={page} dealt={dealt} here={here.row} /> : <span class="about">{dealt.about}</span>)}
        </p>
      </div>
      <div class="hear">
        <Listen page={page} song={song} described={id} />
      </div>
      <div class="choices">
        <button type="button" class={had && !mark ? "vote had" : "vote"} aria-disabled={off} aria-describedby={id} onClick={() => page.vote(dealt, "liked")}>{mark === "liked" || had ? "Liked" : "Like"}</button>
        <button type="button" class="vote" aria-disabled={off} aria-describedby={id} onClick={() => page.vote(dealt, "skipped")}>{mark === "skipped" ? "Skipped" : "Skip"}</button>
        <FullSong page={page} song={song} described={id} />
        <More page={page} song={song} described={id} />
        {/* The same as a tap on the title, for people who look for a button */}
        <a class="go" {...go} tabIndex={-1} aria-hidden="true"><Arrow /></a>
      </div>
    </li>
  );
}

export const Arrow = () => <svg viewBox="0 0 24 24" width={26} height={26}><path d="M3 12h16M12.5 5l7 7-7 7" /></svg>;
