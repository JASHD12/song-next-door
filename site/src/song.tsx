// How a song looks: on screen, and as a line in a list.
import { Fragment } from "preact";
import { useState } from "preact/hooks";
import { Cover, Listen } from "./apple-parts.tsx";
import { FullSong, More } from "./dock.tsx";
import type { Library } from "./library.ts";
import type { Page } from "./page.ts";
import { NAME } from "./settings.ts";
import { share } from "./share.ts";
import { type Facts, factsOf, shortFacts } from "./words.ts";

/** Painted letters, as large as the title allows: its longest word must fit on a phone 360 pixels wide. */
export function posterSize(title: string): "big" | "middle" | "small" {
  const longest = Math.max(...title.split(/[\s-]+/).map((word) => word.length));
  if (longest <= 10 && title.length <= 24) return "big";
  return longest <= 13 && title.length <= 45 ? "middle" : "small";
}

export const Explicit = () => <span class="explicit">Explicit</span>;

export const Title = ({ facts }: { facts: Facts }) => <>{facts.title}{facts.explicit && <> <Explicit /></>}</>;
/** Film or album, main singer, year */
export const Short = ({ facts }: { facts: Facts }) => <>{shortFacts(facts).map((fact) => <Fragment key={fact}><span>{fact}</span>{" "}</Fragment>)}</>;

/** A song in a list. */
export function SongLine({ lib, row }: { lib: Library; row: number }) {
  const facts = factsOf(lib, row);
  return <><span class="name"><Title facts={facts} /></span> <span class="facts"><Short facts={facts} /></span></>;
}

/** The short form for the six songs to begin with. */
export function SongTile({ lib, row }: { lib: Library; row: number }) {
  const facts = factsOf(lib, row);
  return (
    <>
      <span class="name"><Title facts={facts} /></span>{" "}
      <span class="facts">{facts.film}{facts.film && <br />}{facts.singers[0]}</span>
    </>
  );
}

function Share({ title, id }: { title: string; id: number }) {
  const [said, say] = useState("");
  const tap = async () => say(await share(`${title} | ${NAME}`, `${location.origin}/?song=${id}`));
  const long = said.startsWith("Copy");
  return (
    <>
      <button type="button" class="button" onClick={() => void tap()}>{said && !long ? said : "Share"}</button>
      <span class={long ? "said" : "unseen"} role="status">{said}</span>
    </>
  );
}

/** The song on screen. */
export function SongOnScreen({ page, lib, row }: { page: Page; lib: Library; row: number }) {
  const facts = factsOf(lib, row);
  return (
    <section class="board song" aria-labelledby="title">
      <h1 id="title" class={`poster ${posterSize(facts.title)}`} tabIndex={-1}>{facts.title}</h1>
      <Cover page={page} lib={lib} row={row} />
      <ul class="facts">
        {facts.film && <li>{facts.filmKind}: {facts.film}</li>}
        {facts.singers.length > 0 && <li>{facts.singers.join(", ")}</li>}
        <li>{[facts.year, facts.language].filter(Boolean).join(" · ")}{facts.explicit && <> <Explicit /></>}</li>
      </ul>
      <Listen page={page} lib={lib} row={row} described="title" />
      <div class="choices">
        <FullSong page={page} row={row} described="title" />
        <More page={page} row={row} described="title" />
        <Share title={facts.title} id={lib.shop.song(row).id} />
      </div>
    </section>
  );
}
