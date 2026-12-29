// How a song looks: on screen, and as a line in a list.
import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { Art, langOf, SongArt } from "./art.tsx";
import { Cover, isExplicit, Listen } from "./apple-parts.tsx";
import { FullSong, More } from "./full-song.tsx";
import { placed } from "./folder.ts";
import type { More as Lists } from "./lists.ts";
import type { Page, Shown } from "./page.ts";
import { NAME } from "./settings.ts";
import { share } from "./share.ts";
import { sign } from "./sign.ts";
import { type Facts, heardIn, shortFacts } from "./words.ts";

/** How high a title may be, as a part of its width: on the wall of the song on screen, of the next song, of the four smaller ones, on a house, and on the poster of a film */
export const ROOM = { song: 0.38, next: 0.28, small: 0.26, house: 0.38, poster: 0.38 };

const Explicit = () => <span class="explicit">Explicit</span>;

/** Facts in a row, with dots between them. Each dot belongs to the fact after it, and the style sheet hides it where a line begins. */
export function Row({ facts, explicit, kinds }: { facts: ComponentChildren[]; explicit: boolean; kinds?: string[] }) {
  const all = explicit ? [...facts, <Explicit />] : facts;
  return <>{all.map((fact, i) => <span key={i} class={kinds?.[i]}>{i > 0 && <i> · </i>}{fact}</span>)}</>;
}

/** The tile of a song in a line. While the song plays it says so, in the same size */
export const SongTile = ({ page, song }: { page: Page; song: Shown }) => (page.listening?.now === song.row ? <span class={`art now c${song.colour}`}><b>Playing now</b></span> : <SongArt song={song} />);

/** The line of a song in every list, about 60 pixels high. n: its place. why: the reason why it is there.. */
export const SongRow = ({ page, song, n, why }: { page: Page; song: Shown; n?: number | undefined; why?: string | undefined }) => (
  <a class="line" {...page.link(song.page)}>
    {n && <span class="place" aria-hidden="true">{n}</span>}
    <SongTile page={page} song={song} />
    <span><SongLine facts={why ? { ...song.facts, singers: heardIn(song.facts, why) } : song.facts} />{why && <> <span class="why">{why}</span></>}</span>
  </a>
);

/** A song in a list: title and facts. Each fact says by its class what it is, so that a wide window can give each a column of its own. */
export function SongLine({ facts }: { facts: Facts }) {
  const kinds = [shortFacts({ ...facts, singers: [], year: "" }).length && "film", facts.singers[0] && "singer", facts.year && "year"].filter(Boolean) as string[];
  return <span><span class="name" lang={langOf(facts.title)}>{facts.title}</span> <span class={facts.explicit ? "facts told" : "facts"}><Row facts={shortFacts(facts)} explicit={facts.explicit} kinds={kinds} /></span></span>;
}

function Share({ song }: { song: Shown }) {
  const [said, say] = useState("");
  const tap = async () => say(await share(`${song.facts.title} | ${NAME}`, location.origin + placed(song.page)));
  const long = said.startsWith("Copy");
  return (
    <>
      <button type="button" onClick={() => void tap()}>{said && !long ? said : "Share"}</button>
      <span class={long ? "said" : "unseen"} role="status">{said}</span>
    </>
  );
}

/** Kept on this device, like every like: see mine.ts. A second tap takes it back. */
function Like({ page, song }: { page: Page; song: Shown }) {
  const on = page.likes(song.id);
  return <button type="button" class={on ? "had" : undefined} aria-pressed={on} onClick={() => page.likeHere()}>{on ? "Liked" : "Like"}</button>;
}

/** Everything about the song on screen: film, all singers, year, language. The names lead to more songs, where there are more. */
function allFacts(page: Page, f: Facts, more: Lists): ComponentChildren[] {
  const name = (text: string, address: string | undefined) => (address ? <a {...page.link(address)}>{text}</a> : text);
  return [
    f.film && <>{f.filmKind}: {name(f.film, more.film)}</>,
    ...f.singers.map((singer, i) => name(singer, more.singers[i])),
    f.year,
    f.language,
  ].filter(Boolean);
}

/** So many letters of film and singers have room beside the cover */
const MUCH = 58;

/** The song on screen: low, so that the next one is in sight. */
export function SongOnScreen({ page, song, more }: { page: Page; song: Shown; more: Lists }) {
  const { facts } = song;
  // Many names stand below the cover on a phone, not beside it: so the next song stays in sight.
  const much = [facts.film, ...facts.singers].join(" · ").length > MUCH;
  return (
    <section class={`board song wall c${song.colour} ${much ? "much" : ""}`} aria-labelledby="title">
      <Art colour={song.colour} year={facts.year} id={song.id} />
      <Cover page={page} song={song} />
      <div class="front">
        <h1 id="title" class={`sign ${sign(facts.title, ROOM.song)}`} tabIndex={-1}>{facts.title}</h1>
        <p class="facts"><Row facts={allFacts(page, facts, more)} explicit={isExplicit(page, song)} /></p>
      </div>
      <div class="hear"><Listen page={page} song={song} described="title" /></div>
      <div class="choices">
        <FullSong page={page} song={song} />
        <Like page={page} song={song} />
        <Share song={song} />
        <More page={page} song={song} />
      </div>
    </section>
  );
}
