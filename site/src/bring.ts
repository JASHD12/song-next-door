// "Bring your playlist": reads a list of songs from another app, as text or as a table, and finds its songs among ours. And the other
// way: a list of ours as text or as a file. Everything happens on the visitor's device. Plain functions, so nothing here needs a browser.
//
// The list comes from outside. It is cut to length, and whatever stands in it is only ever a word to look for.
import { bones, fold, pairsOf } from "./fold.ts";
import type { Library } from "./library.ts";
import { tidy } from "./mine.ts";
import { baseTitle } from "./rank.ts";
import { behind, versionOf, wordsOf } from "./versions.ts";

/** What a list says about a song */
export interface Asked {
  title: string;
  singer?: string;
  film?: string;
  /** From a plain line, where nobody knows which part is the title: then these are its parts in their order */
  loose?: true;
}

/** What we found for it. sure: rows has the one song. Otherwise up to three to choose from, the likeliest first, and none if we do not have it */
export interface Found { asked: Asked; rows: number[]; sure: boolean }

/** The most that is read at a time. bytes: of a file */
export const FITS = { bytes: 1_000_000, songs: 1000 };
/** The most songs to choose from */
const CHOICES = 3;
const LONG = 200;

// ---- Reading ----

/** The text of a file. Some programs write two bytes for each letter, and say so in the first two. "" for a file that holds no text */
export function decoded(bytes: Uint8Array): string {
  const [first, second] = bytes;
  const text = new TextDecoder(first === 0xff && second === 0xfe ? "utf-16le" : first === 0xfe && second === 0xff ? "utf-16be" : "utf-8").decode(bytes);
  return text.includes("\0") ? "" : text;
}

/** The usual words at the head of a column, in the order of how much they say: "Name" may also be the name of the list */
const HEADS = {
  title: [/^(track|song)( (name|title))?$/, /^title$/, /^name$/],
  singer: [/^((track )?artists?|singers?|performer)( names?| s)*( \d)?$/],
  film: [/^(album|film|movie)( (name|title))?$/],
};
const SEPARATORS = ["\t", ",", ";", "|"];

/** The cells of a table. A cell in quotes may hold separators, line breaks and doubled quotes. */
function cells(text: string, separator: string, most = Infinity): string[][] {
  const rows: string[][] = [[]];
  const cell = new RegExp(`(?:"((?:[^"]|"")*)"|([^${separator}\\r\\n]*))[^${separator}\\r\\n]*(${separator === "|" ? "\\|" : separator}|\\r?\\n|\\r|$)`, "y");
  while (cell.lastIndex < text.length) {
    const [, quoted, plain = "", end = ""] = cell.exec(text) ?? [];
    rows.at(-1)?.push((quoted?.replaceAll('""', '"') ?? plain).replace(/^'(?=[=+\-@])/, "")); // our own sign against formulas: see asTable
    if (end === separator) continue;
    if (rows.length >= most) break;
    rows.push([]);
  }
  return rows;
}

/** A table whose first line says what stands in its columns. null: it is none */
function fromTable(text: string): Asked[] | null {
  /** What a separator makes of the first line: the one that finds the most columns is right */
  const [best] = SEPARATORS.map((separator) => {
    const [head = []] = cells(text, separator, 1);
    const words = head.map((cell) => cell.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim());
    const columns = (kinds: RegExp[]) => kinds.map((kind) => words.flatMap((word, i) => (kind.test(word) ? [i] : []))).find((found) => found.length) ?? [];
    const [[title], singers, [film]] = [columns(HEADS.title), columns(HEADS.singer), columns(HEADS.film)];
    return { separator, title, singers, film, alone: head.length === 1, found: title === undefined ? 0 : 1 + Number(singers.length > 0) + Number(film !== undefined) };
  }).sort((a, b) => b.found - a.found);
  // "Title" alone in the first line is a table with one column. Beside words that we do not know it may be a song.
  if (!best || best.title === undefined || (best.found === 1 && !best.alone)) return null;
  const { separator, title, singers, film } = best;
  return cells(text, separator).slice(1)
    .map((row) => songOf([row[title], singers.map((i) => row[i] ?? "").filter(Boolean).join(", "), film === undefined ? "" : row[film]]))
    .filter((song) => song !== null);
}

/** null: a line without a word */
function songOf(parts: (string | undefined)[]): Asked | null {
  const [title = "", singer, film] = parts.map((part) => tidy(part, LONG));
  if (!/[\p{L}\p{N}]/u.test(title)) return null;
  return { title, ...(singer && { singer }), ...(film && { film }) };
}

/** Between the parts of a line: a dash or another sign with room around it, or a long dash without */
const BETWEEN = /\t+|\s+[-|·•~/:]+\s+|\s*[–—|•]\s*/;
/** So much of a line is read. The signs above try every place of a long run anew, so a run of a megabyte would stop the page */
const LINE = 1000;
const TIME = /[\s,;|·([–—-]*\b\d{1,2}(?::\d{2}){1,2}\b[\s)\]]*$/;

/** Between the songs of a list that stands in one line. Not "|": that is how the names of videos are written, "Tum Hi Ho | Aashiqui 2 | Arijit Singh" */
const COMMA = /[,;]/;
/**
 * The pieces of such a line: from comma to comma, but a comma in quotes is none, and "one song" "another one" needs none. A quote that nobody
 * closes is a sign like others. Which pieces belong together, as in "Tum Hi Ho, Arijit Singh", only the songs that we have can tell: see apart.
 */
function piecesOf(line: string): string[] {
  const pieces: string[] = [];
  let from = 0;
  let closes = true;
  const end = (at: number, next = at) => { const piece = line.slice(from, at).trim(); if (/[\p{L}\p{N}]/u.test(piece)) pieces.push(piece); from = next; };
  for (let i = 0; i < line.length && pieces.length <= FITS.songs; i++) {
    const sign = line.charAt(i);
    if (COMMA.test(sign)) end(i, i + 1);
    else if ((sign === '"' && closes) || sign === "“") {
      const until = line.indexOf(sign === '"' ? '"' : "”", i + 1);
      if (until < 0) { if (sign === '"') closes = false; continue; }
      if (i > from && pieceIsQuoted(line, from, i)) end(i);
      i = until;
    }
  }
  end(line.length);
  return pieces;
}
/** Everything from there on is one quote that has just ended, so that the next one begins another song */
const pieceIsQuoted = (line: string, from: number, to: number): boolean => /^\s*(?:"[^"]*"|“[^”]*”)\s+$/.test(line.slice(from, Math.min(to, from + LINE)));
/** The lines that may hold several songs, with their pieces. alone: such a line is the whole list */
const several = new WeakMap<Asked, { pieces: string[]; whole: boolean; alone: boolean }>();

function fromLine(line: string): Asked | null {
  const text = line.replace(/^#EXTINF:[^,]*,/, "").replace(/\bhttps?:\/\/\S+/g, "").replace(/[^\S\t]{2,}/g, " ").slice(0, LINE).replace(TIME, "")
    .replace(/^\s*(?:[-*•·▪►–]\s+)?(?:\d{1,4}\s*[.)\]:]\s*(?!\d)|\d{1,4}\s+[-–]\s+(?=.*\s[-–—|]\s))?/, "").trim();
  if (/^"(?:[^"]|"")*"\s*[,;\t]/.test(text)) return songOf(cells(text, /^"(?:[^"]|"")*"\s*(.)/.exec(text)?.[1] ?? ",", 1)[0] ?? []);
  let parts = text.split(BETWEEN).filter((part) => part.trim());
  if (parts.length < 2) parts = /^(.+)\s+by\s+(.+)$/i.exec(text)?.slice(1) ?? [text];
  if (parts.length < 2) parts = /^([^,;]+)[,;]\s*(.+)$/.exec(text)?.slice(1) ?? [text];
  if (parts.length < 2) parts = /^([^-]+)-([^-]+)$/.exec(text)?.slice(1) ?? [text];
  const [title, singer, ...others] = parts;
  const song = songOf([title, singer, others.join(" - ")]);
  return song && { ...song, loose: true };
}

/** The songs of a list as somebody has pasted it or as it stands in a file, in its order: lines such as "Tum Hi Ho - Arijit Singh", or a table with a head line. */
export const readSongs = (text: string): Asked[] => readList(text).songs;

/** The same, and cut: there was more in the list than we read */
export function readList(text: string): { songs: Asked[]; cut: boolean } {
  const long = /\S/.test(text.slice(FITS.bytes));
  const upTo = (songs: Asked[]) => ({ songs: songs.slice(0, FITS.songs), cut: long || songs.length > FITS.songs });
  const whole = text.slice(0, FITS.bytes).replace(/^\ufeff/, "").trimStart();
  const table = fromTable(whole);
  if (table) return upTo(table);
  // A playlist file for players: the names stand in the lines with #EXTINF, the others are places of files.
  const files = whole.startsWith("#EXTM3U");
  let lines = whole.split(/[\r\n]+/).filter((line) => (files ? line.startsWith("#EXTINF") : /[\p{L}\p{N}]/u.test(line)));
  // "1 Tum Hi Ho": a number without a full stop only counts the songs if it does so in nearly every line. "99 Problems" keeps its own.
  const first = parseInt(lines[0] ?? "");
  const counted = lines.filter((line, i) => new RegExp(`^\\s*0*${first + i}\\s`).test(line)).length;
  if (counted > 2 && counted > lines.length * 0.8) lines = lines.map((line) => line.replace(/^\s*\d+\s+/, ""));
  const songs: Asked[] = [];
  let more = false;
  for (const line of lines) {
    const song = fromLine(line);
    if (!song) continue;
    const pieces = files ? [] : piecesOf(line);
    more ||= pieces.length > FITS.songs;
    if (pieces.length > 1) several.set(song, { pieces: pieces.slice(0, FITS.songs), whole: line.length <= LINE, alone: lines.length === 1 });
    if (songs.push(song) > FITS.songs) break;
  }
  const read = upTo(songs);
  return { ...read, cut: read.cut || more };
}

// ---- Finding ----

/** Words that say nothing about which song it is */
const IDLE = /^(from|feat|ft|featuring|with|and|the|official|full|lyrics?|lyrical|video|audio|music|song|songs|remaster|remastered|original|ost|motion|picture|soundtrack|film|movie|title|track|bonus|single|ep|album|explicit|clean|radio|hd|hq|4k|new|latest|by|singer|singers|sung|(19|20)\d\d)$/;

/** So many letters have to be put in, taken out or changed to make the one from the other */
function steps(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let k = 1; k <= b.length; k++) next.push(Math.min((row[k] ?? 0) + 1, (next[k - 1] ?? 0) + 1, (row[k - 1] ?? 0) + (a[i - 1] === b[k - 1] ? 0 : 1)));
    row = next;
  }
  return row[b.length] ?? 0;
}
/** Shared pairs of letters, from 0 to 1 */
function alike(a: string, b: string): number {
  if (a === b) return 1;
  const [mine, theirs] = [pairsOf(a), pairsOf(b)];
  let shared = 0;
  for (const pair of mine) if (theirs.has(pair)) shared++;
  return (2 * shared) / (mine.size + theirs.size);
}
const digits = (text: string) => text.replace(/\D+/g, " ").trim();
/** Spelled in another way, or with a slip of the finger. Numbers must be the same: "Part 1" is not "Part 2" */
const near = (a: string, b: string): boolean => {
  if (a === b) return true;
  const short = Math.min(a.length, b.length);
  return short > 3 && digits(a) === digits(b) && (steps(a, b) <= slips(short) || (short > 5 && alike(a, b) >= (bones(a) === bones(b) ? 0.6 : 0.75)));
};
/** So many slips we forgive in a word with so many letters */
const slips = (letters: number): number => Math.max(1, Math.min(3, Math.floor(letters / 5)));

/** One word begins with another sound than the other. A first letter that is missing is a slip, and vowels are written in many ways: "Ishq", "Eshq" */
const startsElse = (a: string, b: string): boolean =>
  a.charAt(0) !== b.charAt(0) && !/^[aeiou]{2}$/.test(a.charAt(0) + b.charAt(0)) && a.slice(1) !== b && a !== b.slice(1);
/** Two neighbours have changed places and nothing else: "Tum iH Ho", "TumH i Ho" */
const swapped = (a: string, b: string): boolean => {
  const at = Array.from(a).findIndex((_, i) => a.charAt(i) !== b.charAt(i));
  return at >= 0 && a.slice(0, at) + a.charAt(at + 1) + a.charAt(at) + a.slice(at + 2) === b;
};
/** The one is the other with one more consonant in front: "Ale", "Nale". Not h, w and y, which come and go in spelling: "En", "Yen" */
const oneInFront = (a: string, b: string): boolean => [[a, b], [b, a]].some(([long = "", short]) => /^[^aeiouhwy]/.test(long) && long.slice(1) === short);
/**
 * "Raatein" and "Baatein" are one letter apart, and still two words: a slip seldom hits the first letter, and least of all the first of the title.
 * Word by word if both titles have as many, otherwise only their beginning.
 */
const otherWord = (a: string[], b: string[]): boolean => {
  const [mine, theirs] = [a.join(" "), b.join(" ")];
  if (swapped(mine, theirs)) return false;
  if (oneInFront(fold(a[0] ?? ""), fold(b[0] ?? ""))) return true;
  return a.length === b.length ? a.some((word, i) => startsElse(fold(word), fold(b[i] ?? ""))) : startsElse(fold(mine), fold(theirs));
};

/** Names in a row, one by one */
const namesIn = (text: string): string[] => text.split(/[,;&/|+()[\]"“”]| (?:feat|ft)\.? | x | and | with | from |^from /i).map((name) => name.trim()).filter(Boolean);

/** A name may be written in another way, or its words may stand in another order. words: all words of the list, folded */
function named(name: string, names: string[], words: Set<string>): boolean {
  const key = fold(name);
  return key !== "" && (names.some((other) => near(other, key)) || wordsOf(name).map(fold).every((word) => words.has(word)));
}
/** Only the first name: "Arijit" */
const firstName = (name: string, names: string[]): boolean => { const own = fold(wordsOf(name)[0] ?? ""); return own.length > 3 && names.includes(own); };

/** How well a song of ours fits. sure: nothing speaks against it */
interface Fit { row: number; sure: boolean; /** The same title, and no other version */ plain: boolean; exact: boolean; film: boolean; score: number }

/** One way to read a line. title: what is taken for the title. others: the rest. at: it stands "first", as titles mostly do, or "later", or there is no sign between the two and it is only a "guess" */
interface Way { title: string; others: string[]; at: "first" | "later" | "guess" }

/** Compares one song of ours with what is asked for */
function compare(lib: Library, row: number, { title, others, at }: Way): Fit | null {
  const song = lib.shop.song(row);
  const [mine, theirs] = [lib.shop.base(row), baseTitle(title)];
  const exact = mine === theirs;
  if (!exact && !near(mine, theirs)) return null;

  const extra = behind(title);
  const names = [extra, ...others].flatMap(namesIn).map(fold).filter(Boolean);
  const words = new Set([extra, ...others].flatMap(wordsOf).map(fold));
  const all = song.singers.map((k) => lib.places.singers[k] ?? "");
  let singers = all.filter((name) => named(name, names, words));
  const place = lib.places.films[song.film] ?? "";
  const film = song.film >= 0 && baseTitle(place) !== mine && named(place.replace(/ [([].*/, ""), names, words);

  // Whatever is left over: another singer, who may be right too, or a word that tells a version.
  const rest = (text: string) => {
    const used = new Set([...singers, film ? place : ""].flatMap(wordsOf).map(fold));
    return wordsOf(text).filter((word) => !used.has(fold(word)) && !IDLE.test(word));
  };
  const unknown = (text: string) => rest(text).filter((word) => !versionOf([word]).size && !named(word, singers.flatMap(wordsOf).map(fold), new Set()));
  if (!singers.length) {
    singers = all.filter((name) => firstName(name, names));
    if (others.some((text) => unknown(text).length)) singers = []; // a first name is not enough beside somebody else's
  }
  /** Parts of the line in which nothing fits */
  const strangers = others.filter((text) => {
    const says = wordsOf(text).filter((word) => !IDLE.test(word)).length;
    return says > 0 && unknown(text).length === says;
  });
  // "Satya | Punya Paap | Divine" asks for the song Satya, and not for the title song of that album.
  if (at !== "first" && strangers.length) return null;
  // "Tu Kahan Hai Shreya Ghoshal" is not her song "Tu".
  if (at === "guess" && others.some((text) => unknown(text).length)) return null;

  // What both say is no version: "Mera Wala Dance (Remix)" is another one than "Mera Wala Dance", and "Radio Edit (Remix)" another one than "Radio Edit".
  const more = behind(song.title);
  const [here, there] = [[title, extra], [song.title, more]].map(([whole = "", end = ""]) => wordsOf(whole.slice(0, whole.length - end.length))) as [string[], string[]];
  const only = (own: string[], others: string[]) => own.filter((word) => !others.some((o) => fold(o) === fold(word)));
  const [said, ours] = [[...here, ...[extra, ...others].flatMap(rest)], [...there, ...rest(more)]];
  const [asks, has] = [versionOf(only(said, ours)), versionOf(only(ours, said))];
  const language = `in ${(lib.file.languages[song.language] ?? "").toLowerCase()}`;
  // Our own song may be the version in another language: then its film says so, and somebody who does not ask for it means the original.
  // What both titles say already needs no film. "Batla House" and "Dance Dance" are only names.
  // Nor does an album say more than our title when it only repeats a word of it: "Ishq De Fanniyar - Radio Edit" is no remix of itself.
  const album = versionOf(only(wordsOf(place), ours).filter((word) => !/^(house|dance|club)$/.test(word)));
  if (!film) for (const version of album) if (/^in |^(remix|cover|live|unplugged|lofi)$/.test(version) && (asks.has(version) || !versionOf(said).has(version))) has.add(version);
  const other = [...asks].some((version) => version !== language && !has.has(version)) || [...has].some((version) => !asks.has(version));
  // Words behind the title that nobody can explain: "Rang (Holi Special)"
  const own = new Set(wordsOf(`${song.title} ${place}`).map(fold));
  const strange = unknown(extra).some((word) => !own.has(fold(word))) || unknown(more).some((word) => !words.has(fold(word)));

  const someoneElse = !singers.length && strangers.length > 0;
  // A title with a slip in it is only sure if nothing else in the line is unknown.
  const letters = Math.min(mine.length, theirs.length);
  const close = exact || (letters > 4 && !strangers.length && steps(mine, theirs) <= slips(letters) && !otherWord(here, there));
  const sure = close && !other && !strange && (singers.length > 0 || (film && !someoneElse));
  const score = (exact ? 1 : alike(mine, theirs)) + (singers.length ? 1 : 0) + (film ? 0.5 : 0) - (other ? 0.4 : 0) - (strange ? 0.2 : 0);
  // A song that is only spelled alike and is by somebody else is another song.
  return !exact && !singers.length && !film && someoneElse ? null : { row, sure, plain: exact && !other && !strange && others.length === 0, exact, film, score };
}

/** Our songs by the letters of their titles, by the frame of those, and by what is left without any one of the letters */
interface Titles { base: Map<string, number[]>; frame: Map<string, number[]>; less: Map<string, number[]> }
const put = (map: Map<string, number[]>, key: string, row: number) => {
  const rows = map.get(key);
  if (!rows) map.set(key, [row]);
  else if (rows.at(-1) !== row) rows.push(row);
};
const oneLess = (key: string): string[] => (key.length > 4 ? Array.from(key, (_, i) => key.slice(0, i) + key.slice(i + 1)) : []);

function* waysOf({ title, singer = "", film = "", loose }: Asked): Generator<Way> {
  const parts = [title, singer, film].filter(Boolean);
  for (const [i, part] of (loose ? parts : [title]).entries()) {
    const [others, at] = [parts.filter((_, k) => k !== i), i ? "later" : "first"] as const;
    yield { title: part, others, at };
    // "Kesariya Lofi Flip": the title ends before one of the words for a version.
    const words = part.split(" ");
    for (let k = 1, found = 0; k < words.length && found < 3; k++) {
      if (!versionOf(wordsOf(words[k] ?? "")).size) continue;
      yield { title: `${words.slice(0, k).join(" ")} - ${words.slice(k).join(" ")}`, others, at };
      found++;
    }
  }
  if (!loose) return;
  // A dash or a comma may have been a part of the title itself.
  if (parts.length > 1) return yield { title: parts.join(" "), others: [], at: "first" };
  // "Tum Hi Ho Arijit Singh"
  const words = title.split(" ");
  for (let k = 1; k < Math.min(words.length, 10); k++) {
    const [left, right] = [words.slice(0, k).join(" "), words.slice(k).join(" ")];
    yield { title: left, others: [right], at: "guess" };
    yield { title: right, others: [left], at: "guess" };
  }
}

function find(lib: Library, titles: Titles, asked: Asked): Found {
  const fits = new Map<number, Fit>();
  for (const way of waysOf(asked)) {
    const key = baseTitle(way.title);
    const less = oneLess(key);
    const rows = [titles.base.get(key), titles.frame.get(bones(key)), titles.less.get(key), ...less.flatMap((k) => [titles.base.get(k), titles.less.get(k)])];
    for (const row of new Set(rows.flatMap((some) => some ?? []))) {
      const fit = compare(lib, row, way);
      if (fit && fit.score > (fits.get(row)?.score ?? 0)) fits.set(row, fit);
    }
  }
  const best = [...fits.values()].sort((a, b) => b.score - a.score || a.row - b.row);
  const [first, second] = best.filter((fit) => fit.sure);
  // Two that fit: only a better one than the other is sure.
  const clear = first && (!second || (first.exact && !second.exact) || (first.film && !second.film));
  if (!clear) {
    // Only a title, and one song of ours with exactly this name: there is nothing to ask. "Tum Hi Ho" has more than one.
    const [only, another] = best.filter((fit) => fit.exact);
    if (only?.plain && !another && !asked.singer && !asked.film && titles.base.get(lib.shop.base(only.row))?.length === 1) return { asked, rows: [only.row], sure: true };
  }
  return clear ? { asked, rows: [first.row], sure: true } : { asked, rows: best.slice(0, CHOICES).map((fit) => fit.row), sure: false };
}

/** Does everything that stands there belong to this song of ours: its title, its singers, its film, and words that say nothing? */
function explains(lib: Library, row: number, text: string): boolean {
  const song = lib.shop.song(row);
  const [title, film] = [lib.shop.base(row), fold(lib.places.films[song.film] ?? "")];
  const names = [title, fold(song.title), film, ...song.singers.map((k) => fold(lib.places.singers[k] ?? ""))].filter(Boolean);
  const words = [song.title, lib.places.films[song.film] ?? "", ...song.singers.map((k) => lib.places.singers[k] ?? "")].flatMap(wordsOf).map(fold);
  const parts = text.replace(TIME, "").split(/[,;|"“”]|\t|\s[-–—·•~/:]+\s|\sby\s/i).map((part) => part.trim()).filter((part) => fold(part));
  // The title twice is the same song twice, and not one song. But a film may have the name of its song
  if (parts.filter((part) => fold(part) === title).length > (film === title ? 2 : 1)) return false;
  return parts.every((part) => names.some((name) => near(name, fold(part))) || wordsOf(part).every((word) => IDLE.test(word) || /^\d+$/.test(word) || words.some((other) => near(other, fold(word)))));
}

interface One { found: Found; ours: boolean; exact: boolean }
/** At most so many pieces are one song: its title, its film and three singers */
const TOGETHER = 5;

/** The songs of one line such as "Tum Hi Ho - Arijit Singh, Kesariya, Vaathi Coming". null: it is one song. Nothing of the line gets lost: what we cannot place stands there by itself */
async function apart(lib: Library, titles: Titles, asked: Asked, singers: Set<string>, rest?: () => Promise<void>): Promise<Found[] | null> {
  const line = several.get(asked);
  if (!line) return null;
  const { pieces, whole, alone } = line;
  /** ours: all of it is one song that we have. exact: also with exactly this title */
  const read = (text: string): One | null => {
    const song = fromLine(/^(["“])[^"”]*["”]$/.test(text) ? text.slice(1, -1) : text);
    if (!song) return null;
    const found = find(lib, titles, song);
    const [row] = found.rows.filter((row) => explains(lib, row, text));
    return { found, ours: row !== undefined, exact: row !== undefined && [song.title, song.singer ?? ""].some((name) => baseTitle(name) === lib.shop.base(row)) };
  };
  /** Several pieces as one song. "Tumi, Ami O Bhor, Nemesis": the title holds a comma, and the singer stands last */
  const together = (some: string[]): One | null => [some.join(", "), `${some.slice(0, -1).join(", ")} - ${some.at(-1)}`].map(read).find((one) => one?.ours) ?? null;
  const one = whole ? together(pieces) : null;
  if (one) return [one.found];
  const all: One[] = [];
  for (let i = 0; i < pieces.length;) {
    let [next, size] = [read(pieces[i] ?? ""), 1];
    // "Tum Hi Ho - Arijit Singh" is whole as it is, and more singers behind it are looked at below
    const done = next?.exact && BETWEEN.test(pieces[i] ?? "");
    for (let n = done ? 1 : Math.min(TOGETHER, pieces.length - i); n > 1; n--) {
      const some = together(pieces.slice(i, i + n));
      if (some) { [next, size] = [some, n]; break; }
    }
    const last = all.at(-1);
    // A singer behind a song belongs to it, also one whom we do not know there
    if (next && size === 1 && !next.exact && last && singers.has(fold(pieces[i] ?? ""))) {
      const { singer = "" } = last.found.asked;
      last.found = { ...last.found, asked: { ...last.found.asked, singer: [singer, pieces[i]].filter(Boolean).join(", ") } };
    } else if (next) all.push(next);
    i += size;
    if (rest && all.length % 10 === 9) await rest();
  }
  const ours = all.filter((one) => one.exact).length;
  const list = all.length > 1 && (ours > 1 || (alone && pieces.length > 2 && (ours > 0 || !pieces.some((piece) => BETWEEN.test(piece)))));
  return list ? all.map(({ found }) => found) : null;
}

/**
 * Finds the songs of a list among ours, in its order. A line that holds several gives several. A song is only sure if its title and a singer fit, or its title and its film when no
 * singer is named, and if it is not another version. rest: called every now and then, so that the page can answer taps: see openLibrary.
 */
export async function match(lib: Library, songs: Asked[], rest?: () => Promise<void>): Promise<Found[]> {
  const titles: Titles = { base: new Map(), frame: new Map(), less: new Map() };
  for (const row of lib.shop.songs.keys()) {
    const key = lib.shop.base(row);
    put(titles.base, key, row);
    put(titles.frame, bones(key), row);
    for (const less of oneLess(key)) put(titles.less, less, row);
    if (rest && row % 1000 === 999) await rest();
  }
  const found: Found[] = [];
  const singers = new Set(songs.some((asked) => several.has(asked)) ? lib.places.singers.map(fold) : []);
  for (const [i, asked] of songs.entries()) {
    found.push(...(await apart(lib, titles, asked, singers, rest) ?? [find(lib, titles, asked)]));
    if (rest && i % 20 === 19) await rest();
  }
  return found;
}

// ---- The other way ----

interface Out { title: string; singer: string; film: string }

/** One line for each song, as people write them and as other programs read them. */
export const asLines = (songs: Omit<Out, "film">[]): string => songs.map(({ title, singer }) => (singer ? `${title} - ${singer}` : title)).join("\n");

/** For spreadsheets and other programs. A title that begins with "=" would be worked out there as a formula, so it gets a sign in front that makes it text. */
export function asTable(songs: Out[]): string {
  const cell = (text: string) => `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
  const rows = [["Title", "Artist", "Album"], ...songs.map(({ title, singer, film }) => [title, singer, film])];
  return `\ufeff${rows.map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`; // the first sign tells a spreadsheet how letters such as "é" are written
}
