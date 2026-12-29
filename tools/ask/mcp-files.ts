// The files behind /mcp and /a2a, put beside songs.json of the same version: only when one of the two doors is on.
// Every fact in them is an open one, from ask/<version>/ (texts.json, graph.json): what a language model may read. The page's own list has facts
// of Apple's, so it only says the order of the songs and which address a page has. A reason that the open facts do not prove is left out with its song.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";
import { songPage } from "../../site/src/address.ts";
import type { GraphFile } from "../../site/src/ask/graph-file.ts";
import { FANS, FILM, PLAYED, picks, POPULAR, Shop, SINGER, type Song } from "../../site/src/rank.ts";
import type { NextFile, SongFile } from "../../site/src/types.ts";
import { GUESSED } from "../../site/src/words.ts";
import { textsOf } from "../ask-files.ts";
import { packLines, packSearch, packWays } from "../../worker/src/mcp/pack.ts";
import { type Fact, type NextShelf, SHELVES } from "../../worker/src/mcp/songs.ts";

/** So many next songs are kept for each song */
export const NEXT = 10;
/** So many of a song's "often played with" may be steps of a way. More make the file larger, and not the answers better */
export const LINKS = 12;

const LONGEST_NAME = 120;
/** Names come from lists that anybody can edit. No signs that nobody sees, and nothing long */
export const clean = (name: string): string => name.replace(/[\p{C}\p{Zl}\p{Zp}]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, LONGEST_NAME);

export interface Open { title: string; singers: string; music: string; film: string; year: number; language: string }
const PART = /\. (?=Song from the film |Sung by |Music by |\p{Lu}\p{L}+ song(?:\.|$)|From \d{4}, |Moods: )/u;
/** Takes a line of texts.json apart: see `text` in engine/assistant/texts.py. title: as the page has it, for titles with a full stop inside */
export function factsIn(text: string, title: string): Open {
  const known = text.startsWith(`${title}.`), whole = text.replace(/\.$/, "");
  const [first = "", ...rest] = known ? [title, ...whole.slice(title.length + 2).split(PART)] : whole.split(PART);
  const after = (start: string) => rest.find((part) => part.startsWith(start))?.slice(start.length) ?? "";
  return {
    title: first, singers: after("Sung by "), music: after("Music by "), film: after("Song from the film "), year: Number.parseInt(after("From "), 10) || 0,
    language: rest.map((part) => /^(\p{Lu}\p{L}+) song$/u.exec(part)?.[1] ?? "").find(Boolean) ?? "",
  };
}

const named = (list: string, name: string) => name !== "" && `, ${list}, `.includes(`, ${name}, `);
const decade = (year: number) => Math.floor(year / 10) * 10;

/** Why b follows a, in the words of the page (section 7.4 of HANDOVER.md), if the open facts prove it. "" if they do not. PLAYED needs no words here: the server knows the title */
export function reasonFor(reason: number, a: Song, b: Song, x: Open, y: Open, singers: string[]): string | null {
  const name = (k: number | undefined) => (k === undefined ? "" : (singers[k] ?? ""));
  if (reason === PLAYED) return null;
  if (reason === FILM) return x.film && x.film === y.film ? `Same film: ${x.film}` : "";
  if (reason === SINGER) {
    const both = a.singers.filter((k) => b.singers.includes(k)).map(name);
    const sung = both.find((n) => named(x.singers, n) && named(y.singers, n));
    const made = both.find((n) => named(x.music, n) && named(y.music, n));
    return sung ? `Also by ${sung}` : made ? `Also with music by ${made}` : "";
  }
  if (reason === FANS) {
    const [theirs, mine] = [name(a.singers[0]), name(b.singers[0])];
    return named(x.singers || x.music, theirs) && named(y.singers || y.music, mine) ? `Fans of ${theirs} also play ${mine}` : "";
  }
  if (reason === POPULAR) return y.language === "International" ? "Popular international song" : y.language ? `Popular in ${y.language}` : "";
  const same = [x.language && x.language === y.language && (x.language === "International" ? "international" : `in ${x.language}`), x.year && y.year && decade(x.year) === decade(y.year) && `from the ${decade(x.year)}s`].filter(Boolean);
  return same.length ? `Also ${same.join(", also ")}` : GUESSED;
}

const read = <T>(...file: string[]) => JSON.parse(readFileSync(path.join(...file), "utf8")) as T;
export interface Made { search: Uint8Array; ways: Uint8Array; facts: Fact[]; next: NextShelf[] }

/** data: site/public/data/<version>. ask: ask/<version> */
export function make(data: string, ask: string): Made {
  const file = read<SongFile>(data, "songs.json"), { data: of } = read<{ data: string }>(ask, "texts.json"), texts = textsOf(ask), graph = read<GraphFile>(ask, "graph.json");
  if (of !== file.version || graph.data !== file.version || texts.length !== file.songs.length) throw new Error(`${ask} belongs to other songs than ${file.version}`);
  const songs = file.songs.map(([id, title, film, singers, year, language, explicit]): Song => ({ id, title, film, singers, year, language, explicit: explicit === 1 }));
  const shop = new Shop(songs, new Map(), file.clues, new Map((file.moved ?? []).map(([old, now]) => [old, now])));
  for (let n = 0; n < SHELVES; n++) for (const [id, list] of Object.entries(read<NextFile>(data, "next", `${n}.json`))) shop.next.set(shop.rowOf.get(Number(id))!, list);
  const open = songs.map((song, row): Open => {
    const all = factsIn(texts[row] ?? "", song.title), film = graph.films[graph.songs[row]?.[0] ?? -1]?.[0] ?? "";
    // A foreign song's "film" is often only a collection with songs from television
    return { ...all, film: all.film || (all.language === "International" ? "" : film) };
  });

  const facts = open.map((f, row) => {
    const { id, title } = songs[row]!, page = songPage(title, id), fact: Fact = [id, clean(f.title), clean(f.singers || f.music), clean(f.film), f.year, f.language];
    if (page !== songPage(fact[1], id)) fact.push(page);
    return fact;
  });

  const next = Array.from({ length: SHELVES }, (): NextShelf => ({}));
  songs.forEach((song, row) => {
    const list: NextShelf[string][1] = [];
    for (const pick of picks(shop, [row], [], [], 3 * NEXT)) {
      // Whoever fills up a short list has no song that brought it, only its language
      const why = reasonFor(pick.reason, song, songs[pick.row]!, open[row]!, open[pick.row]!, file.singers);
      if (why !== "" && list.length < NEXT) list.push(why === null ? [pick.row] : [pick.row, clean(why)]);
    }
    next[song.id % SHELVES]![song.id] = [row, list];
  });
  for (const [old, now] of file.moved ?? []) {
    const row = shop.rowOf.get(now), shelf = next[old % SHELVES]!;
    if (row !== undefined && shop.rowOf.get(old) === row) shelf[old] ??= next[now % SHELVES]![now]!;
  }

  const near = songs.map(() => new Map<number, number>());
  songs.forEach((_, a) => (shop.next.get(a) ?? []).filter(([, , reason]) => reason === PLAYED).slice(0, LINKS).forEach(([b], place) => {
    for (const [one, other] of [[a, b], [b, a]] as const) near[one]!.set(other, Math.min(near[one]!.get(other) ?? LINKS, place));
  }));
  const bases = new Map<string, number>(), base = (row: number) => { const b = shop.base(row); if (!bases.has(b)) bases.set(b, bases.size); return bases.get(b)!; };
  return {
    search: packSearch(open.map((f) => ({ title: clean(f.title), film: clean(f.film), singers: [f.singers, f.music].filter(Boolean).join(", ").split(", ") }))),
    ways: packWays(near.map((all) => [...all].sort((a, b) => a[1] - b[1] || a[0] - b[0]).map(([row]) => row)), songs.map((_, row) => base(row))),
    facts, next,
  };
}

export function putMcpFiles(data: string, ask: string, to: string): void {
  const { search, ways, facts, next } = make(data, ask);
  mkdirSync(path.join(to, "next"), { recursive: true });
  writeFileSync(path.join(to, "search.bin"), search);
  writeFileSync(path.join(to, "ways.bin"), ways);
  writeFileSync(path.join(to, "facts.bin"), packLines(facts.map((f) => JSON.stringify(f))));
  next.forEach((shelf, n) => writeFileSync(path.join(to, "next", `${n}.json`), JSON.stringify(shelf)));
}

export function mcpFiles(on: boolean, root: string): Plugin {
  let out = "";
  return {
    name: "doors for other programs",
    apply: "build",
    configResolved(config) { out = path.resolve(config.root, config.build.outDir); },
    closeBundle() {
      if (!on) return;
      const { version } = read<{ version: string }>(root, "site/public/data/version.json"), ask = path.join(root, "ask", version);
      if (!existsSync(ask)) throw new Error(`MCP or A2A is on, but there is no folder ask/${version}. How it is made: engine/assistant/HOW-IT-FITS.md`);
      putMcpFiles(path.join(root, "site/public/data", version), ask, path.join(out, "data", version, "mcp"));
    },
  };
}
