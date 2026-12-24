// The next songs: one large card and four smaller ones.
import { Cover, Listen } from "./apple-parts.tsx";
import { FullSong, More } from "./dock.tsx";
import type { Library } from "./library.ts";
import type { Dealt, Page } from "./page.ts";
import { posterSize, Short, Title } from "./song.tsx";
import { factsOf, reasonText } from "./words.ts";

export function Cards({ page, lib }: { page: Page; lib: Library }) {
  const { cards } = page;
  return (
    <section aria-labelledby="next">
      <h2 id="next" tabIndex={-1}>Next songs</h2>
      {cards === "failed" ? (
        <div class="notice" role="alert">
          <p>Could not load the next songs.</p>
          <button type="button" class="button strong" onClick={() => page.more()}>Try again</button>
        </div>
      ) : cards === "loading" ? (
        // As much room as the cards will take
        <ul class="cards" aria-busy="true">{[1, 2, 3, 4, 5].map((n) => <li key={n} class="card empty">{n === 1 && <p role="status">Loading the next songs…</p>}</li>)}</ul>
      ) : cards.length ? (
        <>
          <ul class="cards">{cards.map((dealt) => <SongCard key={dealt.card.row} page={page} lib={lib} dealt={dealt} />)}</ul>
          <button type="button" class="button strong more" onClick={() => page.more()}>Five more</button>
          <p class="hint">Your likes and skips change the next five.</p>
        </>
      ) : <p class="notice">That is all we know after these songs. Search for another one.</p>}
    </section>
  );
}

function SongCard({ page, lib, dealt }: { page: Page; lib: Library; dealt: Dealt }) {
  const { card, mark } = dealt;
  const facts = factsOf(lib, card.row);
  const id = `song-${card.row}`;
  // Off, but still in reach: a button that vanished from the keyboard's path would take the reading position with it.
  const off = mark ? "true" : undefined;
  return (
    <li class={`card ${mark}`}>
      <Cover page={page} lib={lib} row={card.row} />
      <h3 id={id} class={`name ${posterSize(facts.title)}`}><Title facts={facts} /></h3>
      <p class="facts"><Short facts={facts} /></p>
      <p class="reason">{reasonText(lib, card)}</p>
      <Listen page={page} lib={lib} row={card.row} described={id} />
      <div class="choices">
        <FullSong page={page} row={card.row} described={id} />
        <button type="button" class="button" aria-describedby={id} onClick={() => page.pick(card.row)}>Go to this song</button>
        <button type="button" class="button vote like" aria-disabled={off} aria-describedby={id} onClick={() => page.vote(dealt, "liked")}>{mark === "liked" ? "Liked" : "Like"}</button>
        <button type="button" class="button vote skip" aria-disabled={off} aria-describedby={id} onClick={() => page.vote(dealt, "skipped")}>{mark === "skipped" ? "Skipped" : "Skip"}</button>
        <More page={page} row={card.row} described={id} />
      </div>
    </li>
  );
}
