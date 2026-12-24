// How a song looks: on screen, and as a line in a list.
import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { Cover, Listen } from "./apple-parts.tsx";
import type { More } from "./lists.ts";
import type { Page, Shown } from "./page.ts";
import { NAME } from "./settings.ts";
import { share } from "./share.ts";
import { sign } from "./sign.ts";
import { type Facts, shortFacts } from "./words.ts";

/** How high a title may be, as a part of its width: on the wall of the song on screen, of the next song, of the four smaller ones, and on a house of the start view */
export const ROOM = { song: 0.17, next: 0.28, small: 0.21, house: 0.38 };

const Explicit = () => <span class="explicit">Explicit</span>;

/** Facts in a row, with dots between them. Each dot belongs to the fact after it, and the style sheet hides it where a line begins. */
export function Row({ facts, explicit }: { facts: ComponentChildren[]; explicit: boolean }) {
  const all = explicit ? [...facts, <Explicit />] : facts;
  return <>{all.map((fact, i) => <span key={i}>{i > 0 && <i> · </i>}{fact}</span>)}</>;
}

/** A song in a list. */
export const SongLine = ({ facts }: { facts: Facts }) => <span><span class="name">{facts.title}</span> <span class="facts"><Row facts={shortFacts(facts)} explicit={facts.explicit} /></span></span>;

function Share({ song }: { song: Shown }) {
  const [said, say] = useState("");
  const tap = async () => say(await share(`${song.facts.title} | ${NAME}`, location.origin + song.page));
  const long = said.startsWith("Copy");
  return (
    <>
      <button type="button" onClick={() => void tap()}>{said && !long ? said : "Share"}</button>
      <span class={long ? "said" : "unseen"} role="status">{said}</span>
    </>
  );
}

/** Everything about the song on screen: film, all singers, year, language. The names lead to more songs, where there are more. */
function allFacts(page: Page, f: Facts, more: More): ComponentChildren[] {
  const name = (text: string, address: string | undefined) => (address ? <a {...page.link(address)}>{text}</a> : text);
  return [
    f.film && <>{f.filmKind}: {name(f.film, more.film)}</>,
    ...f.singers.map((singer, i) => name(singer, more.singers[i])),
    f.year,
    f.language,
  ].filter(Boolean);
}

/**
 * The way to the full song. It does not say where that plays, because Apple's cover may stand beside it: the dock or the sheet does.
 * Its words are always the same, so that nothing moves when the list of videos comes.
 */
export const FullSong = ({ page, song, described }: { page: Page; song: Shown; /** The id of the title it belongs to */ described: string }) => (
  <button type="button" aria-haspopup={page.listening?.videoOf(song.row) ? undefined : "dialog"} aria-describedby={described} onClick={() => page.full(song)}>Full song</button>
);

/** The song on screen: low, so that the next one is in sight. */
export function SongOnScreen({ page, song, more }: { page: Page; song: Shown; more: More }) {
  const { facts } = song;
  return (
    <section class={`board song wall c${song.colour}`} aria-labelledby="title">
      <div class="front">
        <h1 id="title" class={`sign ${sign(facts.title, ROOM.song)}`} tabIndex={-1}>{facts.title}</h1>
        <p class="facts"><Row facts={allFacts(page, facts, more)} explicit={facts.explicit} /></p>
      </div>
      <div class="hear">
        <Cover page={page} song={song} />
        <Listen page={page} song={song} described="title" />
      </div>
      <div class="choices">
        <FullSong page={page} song={song} described="title" />
        <Share song={song} />
      </div>
    </section>
  );
}
