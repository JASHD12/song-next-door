// "From a screenshot": from the pixels of a picture to lines for bring.ts. Plain functions, so nothing here needs a browser.
// The words that stand in a picture come from outside, like a pasted list: they are only ever words to look for.
import type { Asked } from "./bring.ts";
import { fold } from "./fold.ts";
import type { Library } from "./library.ts";
import { wordsOf } from "./versions.ts";

export interface Word { left: number; top: number; right: number; bottom: number; text: string; /** from 0 to 1 */ sure: number; /** the first word of a line */ first: boolean }
export type Box = Pick<Word, "left" | "top" | "right" | "bottom">;

// ---- The picture ----

/** The reader likes letters that are about 30 to 40 pixels high. A phone's screen has that at 900 pixels, whatever it had before, a laptop's at 2,000 */
export function sizeFor(width: number, height: number): { width: number; height: number; /** so much of the picture's height is read */ upTo: number } {
  const wide = width / height > 1.2;
  const scale = Math.min(2.5, (wide ? 2000 : 900) / width);
  const upTo = Math.min(height, Math.round(width * TALL));
  return { width: Math.round(width * scale), height: Math.max(1, Math.round(upTo * scale)), upTo };
}
/** A long picture of a whole list is read down to so many times its width */
export const TALL = 7;

const BLOCK = 24;
const AROUND = 12;
/** Dark letters on white, whatever they were: each small block of the picture is compared with the shade that fills most of it. Changes the pixels in place. */
export function evenOut(data: Uint8ClampedArray, width: number, height: number): void {
  const grey = new Uint8Array(width * height);
  for (let i = 0; i < grey.length; i++) grey[i] = ((data[4 * i] ?? 0) * 77 + (data[4 * i + 1] ?? 0) * 150 + (data[4 * i + 2] ?? 0) * 29) >> 8;
  const count = new Uint32Array(32);
  const sum = new Uint32Array(32);
  for (let top = 0; top < height; top += BLOCK) for (let left = 0; left < width; left += BLOCK) {
    count.fill(0);
    sum.fill(0);
    for (let y = Math.max(0, top - AROUND); y < Math.min(height, top + BLOCK + AROUND); y++) for (let x = Math.max(0, left - AROUND); x < Math.min(width, left + BLOCK + AROUND); x++) {
      const shade = grey[y * width + x] ?? 0;
      count[shade >> 3]!++;
      sum[shade >> 3]! += shade;
    }
    const most = count.indexOf(Math.max(...count));
    const ground = (sum[most] ?? 0) / (count[most] || 1);
    for (let y = top; y < Math.min(height, top + BLOCK); y++) for (let x = left; x < Math.min(width, left + BLOCK); x++) {
      const at = 4 * (y * width + x);
      data[at] = data[at + 1] = data[at + 2] = 255 - 2 * Math.max(0, Math.abs((grey[at / 4] ?? 0) - ground) - 10); // the array cuts at 0
      data[at + 3] = 255;
    }
  }
}

/**
 * Takes out what is no text, so that the reader does not stumble over it: covers, buttons and long lines. Works on what evenOut has made.
 * joined: pieces of ink that are much wider than high. In Hindi a line at the top joins the letters of a word, in Latin letters hardly anything does.
 */
export function clean(data: Uint8ClampedArray, width: number, height: number): { joined: Box[] } {
  const seen = new Uint8Array(width * height);
  const ink = (at: number) => (data[4 * at] ?? 255) < 140;
  const joined: Box[] = [];
  const large: Box[] = [];
  const stack: number[] = [];
  for (let start = 0; start < seen.length; start++) {
    if (seen[start] || !ink(start)) continue;
    const box = { left: width, top: height, right: 0, bottom: 0 };
    let dots = 0;
    seen[start] = 1;
    stack.push(start);
    for (let at = stack.pop(); at !== undefined; at = stack.pop()) {
      const [x, y] = [at % width, Math.floor(at / width)];
      dots++;
      box.left = Math.min(box.left, x);
      box.right = Math.max(box.right, x + 1);
      box.top = Math.min(box.top, y);
      box.bottom = Math.max(box.bottom, y + 1);
      for (let row = Math.max(0, y - 1); row <= Math.min(height - 1, y + 1); row++) for (let next = Math.max(0, x - 1); next <= Math.min(width - 1, x + 1); next++) {
        const to = row * width + next;
        if (seen[to] || !ink(to)) continue;
        seen[to] = 1;
        stack.push(to);
      }
    }
    const [wide, high] = [box.right - box.left, box.bottom - box.top];
    if (high > 64 || wide > 420) large.push(box);
    else if (high >= 16 && wide > 34 && wide > high * 1.4 && dots < wide * high * 0.55) joined.push(box);
  }
  for (const box of large) blank(data, width, height, box, 3);
  return { joined: joined.filter((box) => !large.some((other) => box.left >= other.left && box.right <= other.right && box.top >= other.top && box.bottom <= other.bottom)) };
}
/** Makes a part of the picture white */
export function blank(data: Uint8ClampedArray, width: number, height: number, box: Box, more: number): void {
  for (let y = Math.max(0, box.top - more); y < Math.min(height, box.bottom + more); y++) data.fill(255, 4 * (y * width + Math.max(0, box.left - more)), 4 * (y * width + Math.min(width, box.right + more)));
}

const within = (box: Box, word: Box) => Math.min(box.bottom, word.bottom) - Math.max(box.top, word.top) > (word.bottom - word.top) / 2 && word.left < box.right && word.right > box.left;
/** The first reader is sure of these words, and of the others in their line: one word of Hindi may look like "AR" by chance */
export const certain = (words: Word[]): Word[] => linesOf(words).flatMap((line) => {
  const real = line.filter(({ text }) => /[a-z]{2}/i.test(text));
  return real.length && real.reduce((sum, { sure }) => sum + sure, 0) / real.length > 0.75 ? line.filter(({ sure }) => sure > 0.7) : line.filter(({ text, sure }) => sure > 0.7 && /^\d+:\d\d$/.test(text));
});
/** Is there anything in the picture that looks like Hindi and has not been read? Only then the second reader is worth its download */
export const looksHindi = (joined: Box[], words: Word[]): boolean => { const known = certain(words); return joined.filter((box) => !known.some((word) => within(word, box))).length > 1; };
const HINDI = /\p{Script=Devanagari}/gu;
/** The words of both readers. What the second one read in Hindi letters takes the place of what the first one made of it */
export function withHindi(words: Word[], second: Word[]): Word[] {
  const hindi = linesOf(second).flatMap((line) => {
    const real = line.filter(({ text, sure }) => sure > 0.5 && text.replace(/[\s.,:•'"()।-]/g, "").replace(HINDI, "") === "");
    if (real.reduce((sum, { text }) => sum + (text.match(HINDI)?.length ?? 0), 0) < 2 || !real.some(({ sure }) => sure > 0.8)) return [];
    return [real.map((word, i) => ({ ...word, first: i === 0 }))];
  });
  return [...words.filter((word) => !hindi.some((line) => within(around(line), word))), ...hindi.flat()];
}

// ---- From words to songs ----

function linesOf(words: Word[]): Word[][] {
  const lines: Word[][] = [];
  for (const word of words) {
    if (word.first || !lines.length) lines.push([word]);
    else lines.at(-1)?.push(word);
  }
  return lines;
}
const around = (words: Box[]): Box => ({ left: Math.min(...words.map((w) => w.left)), top: Math.min(...words.map((w) => w.top)), right: Math.max(...words.map((w) => w.right)), bottom: Math.max(...words.map((w) => w.bottom)) });

/** Words that stand close together in one line: a title, a singer, a cell of a table */
interface Piece extends Box { text: string }
/** Such a piece names nothing: lengths, numbers of songs, single signs */
const NOTHING = /^(\W*\d{1,2}(:\d{2}){1,2}\W*|\W*\d+\W*|.{0,1}|.*\b\d+ (songs?|tracks?|hrs?|hours?|mins?|minutes|likes|saves)\b.*)$/i;

function piecesOf(words: Word[]): Piece[] {
  const pieces: Piece[] = [];
  for (const line of linesOf(words.filter(({ text }) => text.trim()))) {
    const heights = line.map((w) => w.bottom - w.top).sort((a, b) => a - b);
    const high = heights[heights.length >> 1] ?? 0;
    let some: Word[] = [];
    const end = () => {
      const { left = 0 } = some[0] ?? {}; // of everything: a mark for "explicit" stands exactly below the title
      while (some[0] && !/[\p{L}\p{N}|]/u.test(some[0].text)) some.shift();
      while (some.length > 1 && /^[^\p{L}\p{N})"'.…!?]+$/u.test(some.at(-1)?.text ?? "")) some.pop();
      const text = some.map(({ text }) => (text === "|" ? "I" : text)).join(" ").trim(); // "I Need You"
      if (some.length && !NOTHING.test(text) && some.reduce((sum, { sure }) => sum + sure, 0) / some.length > 0.3) pieces.push({ ...around(some), left, text });
      some = [];
    };
    for (const [i, word] of line.entries()) {
      if (i === 1 && /^\d{1,3}$/.test(line[0]?.text ?? "") && !/[\p{L}\p{N}]/u.test(word.text)) continue; // a speck behind the number of a song
      const before = some.at(-1);
      if (before && word.left - before.right > high * 0.95) end();
      some.push(word);
    }
    end();
  }
  return pieces.sort((a, b) => a.top - b.top || a.left - b.left);
}

/** The dot between a singer and a film is read as many other signs */
const DOT = /\s+(?:[+»«*°¢¤·.,~-]|e)\s+/g;
const dotted = (text: string) => text.replace(DOT, " • ").replace(/\s*[|]\s*$/, "");
/** Before the singer stand a small square for "explicit", and in some apps the word "Song" */
const second = (text: string) => dotted(text).replace(/^(?:[^\p{L}\p{N}]+|\S{1,2}\s+(?=\p{Lu}\p{L}))/u, "").replace(/^(song|single)\s+•\s+/i, "").replace(/\s+•?\s*\d{1,2}:\d{2}$/, "");

/** Below the name of a playlist, not of a song */
const BUTTON = /^(play|shuffle|play all|download|follow|share)\b(?!,)[^,•]{0,12}$/i;

/** What stands in the picture, from top to bottom: a title with its singer below it, or the cells of a table */
export function songsIn(words: Word[]): Asked[] {
  const pieces = piecesOf(words);
  const songs: { top: number; asked: Asked }[] = [];
  const used = new Set<Piece>();
  const high = (piece: Piece) => piece.bottom - piece.top;
  const below = (piece: Piece) => pieces.find((other) => other !== piece && !used.has(other) && other.top > piece.top + high(piece) / 2
    && Math.abs(other.left - piece.left) < high(piece) * 1.2 && other.top - piece.bottom < high(piece) * 1.1);
  // A table: at least three pieces side by side, and again so in other lines
  const beside = (piece: Piece) => pieces.filter((other) => Math.abs(other.top + other.bottom - piece.top - piece.bottom) < high(piece)).sort((a, b) => a.left - b.left);
  const column = (piece: Piece) => pieces.filter((other) => Math.abs(other.left - piece.left) < high(piece) / 2 && beside(other).length > 1).length;
  for (const piece of pieces) {
    if (used.has(piece)) continue;
    const under = below(piece);
    if (under) {
      // A heading above the first title: then the title belongs to what stands below it, which is nearer
      const next = below(under);
      if (next && next.top - under.bottom < (under.top - piece.bottom) * 0.8) continue;
      used.add(piece).add(under);
      songs.push({ top: piece.top, asked: { title: piece.text, singer: second(under.text) } });
      continue;
    }
    const cells = beside(piece).filter((cell) => !used.has(cell) && column(cell) > 2);
    if (cells.length < 2) continue;
    for (const cell of cells) used.add(cell);
    songs.push({ top: piece.top, asked: { title: cells[0]?.text ?? "", singer: second(cells[1]?.text ?? ""), ...(cells[2] && { film: cells[2].text }) } });
  }
  return songs.sort((a, b) => a.top - b.top).map(({ asked }) => asked).filter(({ title, singer }) => /\p{L}|\d{2}/u.test(title) && /[\p{L}\p{M}]{2}/u.test(singer ?? "") && !BUTTON.test(singer ?? ""));
}

const CUT = /\s*(\.{2,}|…)\s*$/;
/** So many letters of a title must be in sight before we guess the rest of it */
const ENOUGH = 6;
/** "Tenu Chad Ke (Samjhawan - Tren…": the app has cut the title off. If just one song of ours begins so and has a singer who stands there, that is the one */
export function wholeTitles(lib: Library, songs: Asked[]): Asked[] {
  if (!songs.some(({ title }) => CUT.test(title))) return songs;
  const folded = lib.shop.songs.map(({ title }) => fold(title));
  return songs.map((asked) => {
    if (!CUT.test(asked.title)) return asked;
    const seen = asked.title.replace(CUT, "");
    const names = new Set(wordsOf(asked.singer ?? "").map(fold));
    const begin = fold(seen).slice(0, -1); // the last letter may be half a letter
    const rows = begin.length < ENOUGH ? [] : folded.flatMap((title, row) => (title.startsWith(begin) && lib.shop.song(row).singers.some((k) => wordsOf(lib.places.singers[k] ?? "").every((word) => names.has(fold(word)))) ? [row] : []));
    const titles = new Set(rows.map((row) => lib.shop.song(row).title));
    if (titles.size === 1) return { ...asked, title: [...titles][0] ?? seen };
    // What stands in a bracket that never closes is cut too, and says little: (From "Kathth…
    return { ...asked, title: seen.replace(/\s*[([][^)\]]*$/, "") || seen };
  });
}
