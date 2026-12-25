// A list of songs: in one language, of one decade, by one singer, from one film, or lately on Apple's chart.
import { useMemo } from "preact/hooks";
import { Art, letterOf } from "./art.tsx";
import { type Asked, asked } from "./address.ts";
import { Arrow } from "./cards.tsx";
import type { Library } from "./library.ts";
import type { Near } from "./lists.ts";
import { Nearby } from "./nearby.tsx";
import type { Page, View } from "./page.ts";
import { PlayAll } from "./play-all.tsx";
import { Radio } from "./radio.tsx";
import { sign } from "./sign.ts";
import { SongRow } from "./song.tsx";
import { useOnRoot } from "./on-root.ts";
import { OWN } from "./start.tsx";
import { COLOURS } from "./wall.ts";

type List = Extract<View, { at: "list" }>;

/** How high the name of a list may be, as a part of the room beside its tile */
const HIGH = 0.5;

export function SongList({ page, list }: { page: Page; list: List }) {
  useOnRoot("names"); // the bar with its name
  const { title, songs, all, order, about, near, rows, seed } = list;
  // Worked out once: the address may change before this page does.
  const { colour, year, id, form, says } = useMemo(() => faceOf(page.lib, asked(location), list), [rows]);
  /** What a search has found: somebody may be collecting songs for a list */
  const found = title.startsWith("Songs found");
  // "Songs by" stands small above the name
  const [, kind = "", name = title] = /^(Songs (?:by|from) )(.+)$/.exec(title) ?? [];
  return (
    <section class={`list songs c${colour}`} aria-labelledby="title">
      <p class="stay" aria-hidden="true"><span>{title}</span></p>
      <div class="board">
        <Art colour={colour} year={year} id={id} form={form}>{says}</Art>
        <div class="who">
          <h1 id="title" tabIndex={-1}>{kind && <span class="kind">{kind}</span>}<span class={`sign ${sign(name, HIGH)}`}>{name}</span></h1>
          <p>{all === 1 ? "1 song" : `${all.toLocaleString("en-IN")} songs, ${order}`}</p>
          {about && <p>{about}</p>}
        </div>
        <PlayAll page={page} rows={rows} from={title}>{seed && <Radio page={page} seed={seed} />}</PlayAll>
        {near.length > 0 && <Decades page={page} near={near} />}
      </div>
      <ol class={found ? "lines mine" : "lines"}>{songs.map((song, i) => (
        <li key={song.id}>
          <SongRow page={page} song={song} n={i + 1} />
          {found && <button type="button" class="adding" aria-haspopup="dialog" aria-label={`Add to list: ${song.facts.title}`} onClick={() => page.open(song)}><span class="words">Add to list</span><span class="sign" aria-hidden="true">+</span></button>}
        </li>
      ))}</ol>
      {songs.length < all && <button type="button" class="more" onClick={() => page.longer()}>More songs</button>}
      {page.lib && seed && !("song" in seed) && <Nearby key={JSON.stringify(seed)} page={page} lib={page.lib} what={seed} />}
    </section>
  );
}

/** The tile of a list: a colour, the pattern of a time, a form, and what stands on it. what: the address that asks for this list. */
function faceOf(lib: Library | null, what: Asked, { songs }: List): { colour: number; year: number | string; id?: number | undefined; form: "round" | "arch" | "script" | ""; says: string } {
  const codes = Object.keys(lib?.file.languages ?? {});
  if (what && "language" in what) {
    const code = codes.find((code) => lib?.file.languages[code] === what.language) ?? "";
    return { colour: codes.indexOf(code) % COLOURS, year: 0, form: "script", says: OWN[code] ?? what.language };
  }
  if (what && "best" in what) {
    const { decade } = what.best;
    return { colour: (decade / 10) % COLOURS, year: decade, form: "arch", says: `${decade % 100 || "00"}s` };
  }
  // A singer has the time of the best-known song, a film its own
  const [first] = songs;
  const singer = what && "singer" in what;
  const film = what && "film" in what;
  return { colour: first?.colour ?? 0, year: singer || film ? first?.facts.year ?? 0 : 0, id: first?.id, form: singer ? "round" : "", says: singer ? letterOf(what.singer) : film ? letterOf(what.film) : what && "find" in what ? letterOf(what.find) : "♪" };
}

/** From a language to its decades, and from a decade to those beside it and back to the language */
const Decades = ({ page, near }: { page: Page; near: Near[] }) => (
  <nav class="near" aria-label="Decades">
    <ul>{near.map(({ text, to, turn }) => <li key={to}><a class={turn} {...page.link(to)}>{turn && <Arrow />}{text}</a></li>)}</ul>
  </nav>
);
