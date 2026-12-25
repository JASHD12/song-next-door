// The three files that let the server search songs and find ways within its 10 ms. The build writes them (tools/ask/mcp-files.ts), the server reads them
// in place: numbers and letters at fixed places, no JSON to take apart. Opening songs.json for each call would take 0.5 seconds.
//
// Each begins with the letters "SNDP", the number of parts, and where each part begins and ends (32 bits each, little-endian).
import { bones, fold, pairsOf } from "../../../site/src/fold.ts";

const MARK = 0x534e4450;
type Numbers = Uint8Array | Uint16Array | Uint32Array;

function join(parts: Numbers[]): Uint8Array<ArrayBuffer> {
  const places = new Uint32Array(2 * parts.length), head = 8 + 4 * places.length;
  let end = head;
  parts.forEach((p, i) => {
    const from = Math.ceil(end / 4) * 4; // where numbers of 32 bits may stand
    places.set([from, (end = from + p.byteLength)], 2 * i);
  });
  const out = new Uint8Array(end), view = new DataView(out.buffer);
  view.setUint32(0, MARK);
  view.setUint32(4, parts.length, true);
  out.set(new Uint8Array(places.buffer), 8);
  parts.forEach((p, i) => out.set(new Uint8Array(p.buffer, p.byteOffset, p.byteLength), places[2 * i]));
  return out;
}
function cut(file: ArrayBuffer, parts: number) {
  const view = new DataView(file);
  if (file.byteLength < 8 || view.getUint32(0) !== MARK || view.getUint32(4, true) !== parts) throw new Error("no file of this form");
  const at = (i: number): [from: number, bytes: number] => { const from = view.getUint32(8 + 8 * i, true); return [from, view.getUint32(12 + 8 * i, true) - from]; };
  return {
    small: (i: number) => new Uint8Array(file, ...at(i)),
    middle: (i: number) => { const [from, bytes] = at(i); return new Uint16Array(file, from, bytes / 2); },
    large: (i: number) => { const [from, bytes] = at(i); return new Uint32Array(file, from, bytes / 4); },
  };
}
/** Lists of different lengths, one after the other, and where each begins. The last one ends where the lists end. */
function row<T>(lists: ArrayLike<T>[]): { all: T[]; begins: Uint32Array } {
  const all: T[] = [], begins = new Uint32Array(lists.length + 1);
  lists.forEach((list, i) => { for (let k = 0; k < list.length; k++) all.push(list[k] as T); begins[i + 1] = all.length; });
  return { all, begins };
}
const letters = (texts: string[]) => { const { all, begins } = row(texts.map((t) => new TextEncoder().encode(t))); return { all: Uint8Array.from(all), begins }; };

// ----- Facts -----

/** One line of JSON for each song. Only the lines that an answer needs are ever read */
export const packLines = (lines: string[]): Uint8Array<ArrayBuffer> => { const { all, begins } = letters(lines); return join([begins, all]); };
export class Lines {
  private readonly begins: Uint32Array;
  private readonly all: Uint8Array;
  constructor(file: ArrayBuffer) { const { small, large } = cut(file, 2); [this.begins, this.all] = [large(0), small(1)]; }
  /** "" for a row that does not exist */
  of(row: number): string { return row + 1 < this.begins.length ? new TextDecoder().decode(this.all.subarray(this.begins[row], this.begins[row + 1])) : ""; }
}

// ----- Search -----

export interface Entry { title: string; film: string; singers: string[] }
const words = (text: string) => text.split(/\s+/).filter(Boolean);

/** Folded titles have only a to z and 0 to 9, and a pair may begin with the mark ^. So a pair is one of 37 times 37. */
const sign = (code: number): number => (code === 94 ? 0 : code < 58 ? code - 47 : code - 86);
const PAIRS = 37 * 37;
const pairNumber = (pair: string): number => sign(pair.charCodeAt(0)) * 37 + (pair.length > 1 ? sign(pair.charCodeAt(1)) : 0);

/** The same as Index of site/src/search.ts, laid out as numbers. entries: best known first. */
export function packSearch(entries: Entry[]): Uint8Array<ArrayBuffer> {
  const titles = entries.map((e) => fold(e.title)), pairs = titles.map(pairsOf);
  const where = Array.from({ length: PAIRS }, (): number[] => []), names = new Map<string, number[]>();
  pairs.forEach((set, i) => { for (const p of set) where[pairNumber(p)]?.push(i); });
  entries.forEach((e, i) => {
    for (const name of [e.film, ...e.singers]) {
      const all = words(name);
      for (const key of all.map((_, k) => fold(all.slice(k).join(" "))).filter(Boolean)) {
        const rows = names.get(key);
        if (!rows) names.set(key, [i]);
        else if (rows.at(-1) !== i) rows.push(i);
      }
    }
  });
  const sorted = [...names].sort(([a], [b]) => (a < b ? -1 : 1));
  const [t, w, k, r] = [letters(titles), row(where), letters(sorted.map(([key]) => key)), row(sorted.map(([, rows]) => rows))];
  return join([t.begins, t.all, Uint8Array.from(pairs, (p) => Math.min(p.size, 255)), w.begins, Uint16Array.from(w.all), k.begins, k.all, r.begins, Uint16Array.from(r.all)]);
}

/** At a pair that was not typed: more than any number of songs */
const LEFT = 0xffffffff;
/** A song with fewer points is not shown */
const ENOUGH = 0.45;
const VOWEL = new Set([..."aeiouyhn"].map((c) => c.charCodeAt(0)));

export class Search {
  readonly songs: number;
  private readonly titleBegins: Uint32Array; private readonly titles: Uint8Array; private readonly pairs: Uint8Array;
  private readonly whereBegins: Uint32Array; private readonly where: Uint16Array;
  private readonly keyBegins: Uint32Array; private readonly keys: Uint8Array; private readonly rowBegins: Uint32Array; private readonly rows: Uint16Array;

  constructor(file: ArrayBuffer) {
    const { small, middle, large } = cut(file, 9);
    [this.titleBegins, this.titles, this.pairs, this.whereBegins, this.where] = [large(0), small(1), small(2), large(3), middle(4)];
    [this.keyBegins, this.keys, this.rowBegins, this.rows] = [large(5), small(6), large(7), middle(8)];
    this.songs = this.titleBegins.length - 1;
  }

  /** Does this title begin with these letters? */
  private begins(from: number, to: number, asked: Uint8Array): boolean {
    if (to - from < asked.length) return false;
    for (let k = 0; k < asked.length; k++) if (this.titles[from + k] !== asked[k]) return false;
    return true;
  }
  /** Has this title the first letter and the consonants of `frame`? */
  private framed(from: number, to: number, frame: Uint8Array): boolean {
    if (from === to || this.titles[from] !== frame[0]) return false;
    let k = 1;
    for (let at = from + 1; at < to; at++) {
      const c = this.titles[at]!;
      if (!VOWEL.has(c) && c !== frame[k++]) return false;
    }
    return k === frame.length;
  }

  /** How alike the typed title and a song's title are. pairs: so many they share */
  private points(i: number, pairs: number, size: number, asked: Uint8Array, frame: Uint8Array): number {
    const from = this.titleBegins[i]!, to = this.titleBegins[i + 1]!;
    let score = (2 * pairs) / (size + this.pairs[i]!);
    if (this.titles[from] !== asked[0]) return score;
    if (this.begins(from, to, asked)) score += to - from === asked.length ? 0.5 : 0.3;
    return this.framed(from, to, frame) ? score + 0.2 : score;
  }
  /** Songs by how alike the titles are. Those that are too far away are left out, which saves half of the time */
  private byTitle(asked: string): Map<number, number> {
    const mine = pairsOf(asked), shared = new Uint8Array(this.songs), met: number[] = [], out = new Map<number, number>();
    for (const p of mine) {
      const n = pairNumber(p);
      for (let at = this.whereBegins[n]!, end = this.whereBegins[n + 1]!; at < end; at++) { const i = this.where[at]!; if (!shared[i]) met.push(i); shared[i]!++; }
    }
    const letters = new TextEncoder().encode(asked), frame = new TextEncoder().encode(bones(asked));
    for (const i of met) { const score = this.points(i, shared[i]!, mine.size, letters, frame); if (score >= ENOUGH) out.set(i, score); }
    return out;
  }
  /** The same for a few songs, letter by letter instead of over the lists of all songs */
  private among(songs: Set<number>, asked: string): [song: number, score: number][] {
    const mine = pairsOf(asked), seen = new Uint32Array(PAIRS).fill(LEFT), out: [number, number][] = [];
    for (const p of mine) seen[pairNumber(p)] = 0;
    const letters = new TextEncoder().encode(asked), frame = new TextEncoder().encode(bones(asked));
    let round = 0;
    for (const i of songs) {
      round++;
      let shared = 0, before = 0; // 0 stands for the mark before the first letter
      for (let at = this.titleBegins[i]!, end = this.titleBegins[i + 1]!; at < end; at++) {
        const letter = sign(this.titles[at]!), n = before * 37 + letter;
        if (seen[n]! < round) { seen[n] = round; shared++; }
        before = letter;
      }
      if (shared) out.push([i, this.points(i, shared, mine.size, letters, frame)]);
    }
    return out;
  }

  private key(i: number): string { return String.fromCharCode(...this.keys.subarray(this.keyBegins[i], this.keyBegins[i + 1])); }
  /** Songs with a film or singer that has a word where `asked` begins. */
  private byName(asked: string): Set<number> {
    const out = new Set<number>(), many = this.keyBegins.length - 1;
    if (asked.length < 3) return out;
    let low = 0, high = many;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (this.key(middle) < asked) low = middle + 1;
      else high = middle;
    }
    for (; low < many && this.key(low).startsWith(asked); low++) for (let at = this.rowBegins[low]!; at < this.rowBegins[low + 1]!; at++) out.add(this.rows[at]!);
    return out;
  }

  /** The same rows in the same order as Index.find */
  find(text: string, most: number): number[] {
    const asked = fold(text);
    if (asked.length < 2) return [];
    const score = this.byTitle(asked);
    for (const i of this.byName(asked)) score.set(i, Math.max(score.get(i) ?? 0, 0.9));
    const all = words(text);
    for (let cut = 1; cut < all.length; cut++) {
      const left = fold(all.slice(0, cut).join(" ")), right = fold(all.slice(cut).join(" "));
      if (left.length < 2 || right.length < 3) continue;
      const extra = this.byName(right);
      if (extra.size) for (const [i, s] of this.among(extra, left)) score.set(i, Math.max(score.get(i) ?? 0, s + 0.25));
    }
    const ranked: [number, number][] = [];
    for (const [i, s] of score) if (s >= ENOUGH) ranked.push([s + (0.15 * (this.songs - i)) / this.songs, i]);
    return ranked.sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, most).map(([, i]) => i);
  }
}

// ----- Ways -----

/** Who was often played with whom. links: for each song the others, closest first; every link stands at both songs. bases: the same number for versions of one song. */
export const packWays = (links: number[][], bases: number[]): Uint8Array<ArrayBuffer> => {
  const { all, begins } = row(links);
  return join([begins, Uint16Array.from(all), Uint16Array.from(bases)]);
};

/** So many steps at least: fewer would only say that they are neighbours. The same as on the page */
export const LEAST = 3;
export const MOST = 7;

/** All songs that are so many steps from one song, for each number of steps, and the song before each on the way */
class Reach {
  readonly steps: Uint8Array;
  readonly before: Uint16Array;
  readonly layers: number[][];
  private readonly begins: Uint32Array;
  private readonly to: Uint16Array;
  constructor(begins: Uint32Array, to: Uint16Array, start: number) {
    [this.begins, this.to, this.layers] = [begins, to, [[start]]];
    [this.steps, this.before] = [new Uint8Array(begins.length - 1).fill(255), new Uint16Array(begins.length - 1)];
    this.steps[start] = 0;
  }
  /** The songs that are k steps away, those with the closest links first. Plain loops: the first calls of a new server run before the code is made fast */
  layer(k: number): number[] {
    const { steps, before, layers, begins, to } = this;
    while (layers.length <= k) {
      const next: number[] = [], far = layers.length;
      for (const a of layers[far - 1]!) {
        for (let at = begins[a]!, end = begins[a + 1]!; at < end; at++) {
          const b = to[at]!;
          if (steps[b] !== 255) continue;
          steps[b] = far;
          before[b] = a;
          next.push(b);
        }
      }
      layers.push(next);
    }
    return layers[k]!;
  }
  /** From the start to this song */
  way(song: number): number[] {
    const out = [song];
    for (let k = this.steps[song]!; k > 0; k--) out.push((song = this.before[song]!));
    return out.reverse();
  }
}

export class Ways {
  private readonly begins: Uint32Array;
  private readonly to: Uint16Array;
  private readonly bases: Uint16Array;

  constructor(file: ArrayBuffer) {
    const { middle, large } = cut(file, 3);
    [this.begins, this.to, this.bases] = [large(0), middle(1), middle(2)];
  }

  /** Rows from one song to the other, both included, over as few steps as possible. Each was often played with the one before it. null: no such way of 3 to 7 steps. */
  find(from: number, to: number): number[] | null {
    const { bases, begins } = this;
    if (from >= bases.length || to >= bases.length || bases[from] === bases[to]) return null;
    const [a, b] = [new Reach(begins, this.to, from), new Reach(begins, this.to, to)];
    for (let steps = LEAST; steps <= MOST; steps++) {
      // The link in the middle joins a way from the first song with a way from the last one
      const left = (steps - 1) >> 1, right = steps - 1 - left;
      let best: number[] | null = null, close = Infinity;
      b.layer(right);
      for (const x of a.layer(left)) {
        for (let at = begins[x]!, end = Math.min(begins[x + 1]!, at + close); at < end; at++) {
          const y = this.to[at]!;
          if (b.steps[y] !== right) continue;
          const way = [...a.way(x), ...b.way(y).reverse()];
          // No song twice, and no other version of one
          if (new Set(way.map((song) => bases[song])).size === way.length) { [best, close] = [way, at - begins[x]!]; break; }
        }
      }
      if (best) return best;
    }
    return null;
  }
}
