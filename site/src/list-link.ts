// A whole list in a link: its name and up to 200 songs. All of it stands behind the #, the part of an address that browsers
// keep to themselves, so a shared list never reaches our server. Titles are not in it: whoever opens the link has the songs already.
//
//   a       how the rest is written. Another way would get another letter
//   05      so many groups of six letters belong to the name. Each holds two letters of it
//   …       the name, and then the songs in their order: one number of Apple's in each group of six letters
//   k3Xq    a check sum of all this
//
// If songs are from Apple's chart of a language, whoever opens the link has them only with that chart. So the languages stand in it too:
//
//   b1      another way, and so many languages. Each is a group of six letters, "kn", between the 05 and the name
//
// The app reads and writes the same links, so nothing here needs a browser.
import { SHARED } from "./address.ts";
import type { Saved } from "./mine.ts";

/** So many songs go into one link, which is then about 1,300 letters long */
export const SHARES = 200;
/** A name ends after so many letters */
const LONG = 80;
const WAY = "a";
const WITH_CHARTS = "b";

/** Only letters and digits, because a chat may take any other sign for the end of the link, or for the beginning of bold text. */
const SIGNS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
/** Six of them hold every number below this one, 56 billion. Apple has not reached 7 billion yet */
const TOP = 62 ** 6;
/** The largest prime below 62⁴, so that the check sum has four letters */
const PRIME = 14_776_331;

const write = (n: number, letters: number): string => (letters ? write(Math.floor(n / 62), letters - 1) + SIGNS.charAt(n % 62) : "");
const read = (text: string): number => [...text].reduce((n, sign) => n * 62 + SIGNS.indexOf(sign), 0);

/**
 * What is left over when the whole text, read as one number, is divided by a prime. So one wrong letter is always found, and
 * two that have changed places are too. Any other fault slips through once in 14 million times.
 */
const check = (text: string): string => write([...text].reduce((left, sign) => (left * 62 + SIGNS.indexOf(sign)) % PRIME, 0), 4);

/** Two letters of a name to a number, and back. (An emoji counts as two letters here.) */
const packed = (name: string): number[] => (name.match(/[^]{1,2}/g) ?? []).map((two) => two.charCodeAt(0) * 65536 + (two.charCodeAt(1) || 0));
const unpacked = (numbers: number[]): string => String.fromCharCode(...numbers.flatMap((n) => [n / 65536, n % 65536])).replace(/\0$/, "");

/** A name in one line, not too long, and without the signs that turn round the direction of the text beside it. */
const plain = (name: string): string =>
  [...name.slice(0, 4 * LONG).replace(/[\0-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069\ud800-\udfff]+/gu, " ").trim()].slice(0, LONG).join("").trim();

type Song = Pick<Saved, "id" | "chart">;

/** The link, if name, songs and languages may stand in one like this. Whatever may not is left out */
function made(name: string, ids: number[], charts: string[]): string {
  const letters = packed(plain(name));
  const codes = [...new Set(charts.filter((code) => /^[a-z]{2}$/.test(code)))];
  const way = codes.length ? WITH_CHARTS + write(codes.length, 1) : WAY;
  const text = way + write(letters.length, 2) + [...codes.flatMap(packed), ...letters, ...ids].map((n) => write(n, 6)).join("");
  return `${SHARED}#${text}${check(text)}`;
}

/** The first 200 songs that a link can hold, each once */
function fitting(songs: Song[]): Song[] {
  const found = new Map<number, Song>();
  for (const song of songs) if (found.size < SHARES && !found.has(song.id) && Number.isInteger(song.id) && song.id > 0 && song.id < TOP) found.set(song.id, song);
  return [...found.values()];
}

/** Where this list leads, without the name of the site: location.origin + listLink(list). Each song once, and the first 200 of more. */
export function listLink({ name, songs }: { name: string; songs: Song[] }): string {
  const those = fitting(songs);
  return made(name, those.map(({ id }) => id), those.map(({ chart = "" }) => chart));
}

/**
 * The list behind the #. Its songs have only their numbers: rowsOf() in mine.ts finds those that we have. charts: the languages whose chart
 * may have the others. They are not compared with our own, because a newer page may know more. null: this is no list of ours, or not all of it.
 * What somebody has written behind the link, such as a full stop, does no harm.
 */
export function readLink(hash: string): { name: string; songs: Saved[]; charts?: string[] } | null {
  const [, text = ""] = /^#?([0-9A-Za-z]*)/.exec(hash) ?? [];
  const more = text.startsWith(WITH_CHARTS) ? 1 : 0;
  const numbers = (text.slice(3 + more, -4).match(/.{6}/g) ?? []).map(read);
  const languages = more && read(text.slice(1, 2));
  const named = languages + read(text.slice(1 + more, 3 + more));
  const charts = numbers.slice(0, languages).map((n) => unpacked([n]));
  const name = unpacked(numbers.slice(languages, named));
  const songs = numbers.slice(named).map((id) => ({ id, title: "", singer: "", at: 0 }));
  // A link is ours if we would write it in just this way. That looks after the check sum, every number, how many there are, and the name.
  return songs.length && made(name, fitting(songs).map(({ id }) => id), charts) === `${SHARED}#${text}` ? { name, songs, ...(more && { charts }) } : null;
}

/**
 * Two lists as one, from their rows or their numbers. First what both have, in the order of the first list, then one of the first and one
 * of the second in turns. All of the first are in it, and never more of the second than the first has.
 */
export function inTurns(first: number[], second: number[]): { both: number[]; all: number[] } {
  const [here, there] = [new Set(first), new Set(second)];
  const both = [...here].filter((x) => there.has(x));
  const others = [...there].filter((x) => !here.has(x)).slice(0, here.size);
  const own = [...here].filter((x) => !there.has(x));
  const turns = Array.from({ length: Math.max(own.length, others.length) }, (_, i) => [own[i], others[i]]).flat().filter((x) => x !== undefined);
  return { both, all: [...both, ...turns] };
}
