// A whole list in a link: its name and up to 200 songs. All of it stands behind the #, the part of an address that browsers
// keep to themselves, so a shared list never reaches our server. Titles are not in it: whoever opens the link has the songs already.
//
//   a       how the rest is written. Another way would get another letter
//   05      so many groups of six letters belong to the name. Each holds two letters of it
//   …       the name, and then the songs in their order: one number of Apple's in each group of six letters
//   k3Xq    a check sum of all this
//
// The app reads and writes the same links, so nothing here needs a browser.
import { SHARED } from "./address.ts";
import type { Saved } from "./mine.ts";

/** So many songs go into one link, which is then about 1,300 letters long */
export const SHARES = 200;
/** A name ends after so many letters */
const LONG = 80;
const WAY = "a";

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

/** Where this list leads, without the name of the site: location.origin + listLink(list). Each song once, and the first 200 of more. */
export function listLink({ name, songs }: { name: string; songs: Pick<Saved, "id">[] }): string {
  const letters = packed(plain(name));
  const ids = new Set(songs.map((song) => song.id).filter((id) => Number.isInteger(id) && id > 0 && id < TOP));
  const text = WAY + write(letters.length, 2) + [...letters, ...[...ids].slice(0, SHARES)].map((n) => write(n, 6)).join("");
  return `${SHARED}#${text}${check(text)}`;
}

/**
 * The list behind the #. Its songs have only their numbers: rowsOf() in mine.ts finds those that we have. null: this is no list
 * of ours, or not all of it. What somebody has written behind the link, such as a full stop, does no harm.
 */
export function readLink(hash: string): { name: string; songs: Saved[] } | null {
  const [, text = ""] = /^#?([0-9A-Za-z]*)/.exec(hash) ?? [];
  const numbers = (text.slice(3, -4).match(/.{6}/g) ?? []).map(read);
  const named = read(text.slice(1, 3));
  const name = unpacked(numbers.slice(0, named));
  const songs = numbers.slice(named).map((id) => ({ id, title: "", singer: "", at: 0 }));
  // A link is ours if we would write it in just this way. That looks after the check sum, every number, how many there are, and the name.
  return songs.length && listLink({ name, songs }) === `${SHARED}#${text}` ? { name, songs } : null;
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
