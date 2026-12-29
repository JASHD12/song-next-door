// Word search over title, film and names. The same sums and weights as engine/assistant/words.py; check/ask-words.json keeps both equal.
// Moods, languages and years are left out here: in the assistant they are filters.
import { bones, fold } from "../fold.ts";

export interface Text { title: string; film: string; names: string[] }

// Chosen by "python -m assistant choose", docs/ask-results.json
const TITLE = 2, FILM = 2, NAMES = 2, FRAME = 0.2, K = 1.2, B = 0.5;

/** `fold` of each word of a text. The song list has the same names again and again, and a letter of Hindi is no letter for \w */
export const terms = (text: string): string[] => (text.match(/[^\s,.!?;:()"[\]/&-]+/g) ?? []).map(fold).filter(Boolean);
/** The consonants of a word, for vowels that are written another way */
const frame = (term: string): string => {
  const f = bones(term);
  return f.length >= 3 && !/^\d+$/.test(term) ? `~${f}` : "";
};

export class Words {
  private readonly at = new Map<string, { row: number; n: number }[]>();
  private readonly long: number[] = [];
  private readonly kept = new Map<string, string[]>();

  private cut(text: string): string[] {
    let out = this.kept.get(text);
    if (!out) this.kept.set(text, (out = terms(text)));
    return out;
  }

  add(t: Text): void {
    const row = this.long.length, count = new Map<string, number>();
    let long = 0;
    const put = (term: string, n: number) => { count.set(term, (count.get(term) ?? 0) + n); long += n; };
    for (const [texts, weight] of [[[t.title], TITLE], [[t.film], FILM], [t.names, NAMES]] as const) {
      for (const text of texts) for (const term of this.cut(text)) {
        put(term, weight);
        const f = frame(term);
        if (f) put(f, weight * FRAME);
      }
    }
    this.long.push(long);
    for (const [term, n] of count) {
      const list = this.at.get(term);
      if (list) list.push({ row, n });
      else this.at.set(term, [{ row, n }]);
    }
  }

  finish(): this {
    this.kept.clear();
    return this;
  }

  /** Row -> points, only of songs that share a word with the wish */
  find(asked: string): Map<number, number> {
    const all = this.long.length, middle = Math.max(this.long.reduce((a, b) => a + b, 0) / Math.max(all, 1), 1e-9);
    const words = terms(asked), out = new Map<number, number>();
    for (const term of new Set([...words, ...words.map(frame).filter(Boolean)])) {
      const list = this.at.get(term) ?? [];
      const rare = Math.log(1 + (all - list.length + 0.5) / (list.length + 0.5));
      for (const { row, n } of list) out.set(row, (out.get(row) ?? 0) + (rare * n * (K + 1)) / (n + K * (1 - B + (B * (this.long[row] ?? 0)) / middle)));
    }
    return out;
  }
}

/** Joins lists by place, not by points, because points of different searches cannot be compared: weight / (60 + place), added up. */
export function joined(lists: [rows: number[], weight: number][], k = 60): Map<number, number> {
  const total = new Map<number, number>();
  for (const [rows, weight] of lists) rows.forEach((row, i) => total.set(row, (total.get(row) ?? 0) + weight / (k + i + 1)));
  return total;
}
/** The highest points first, equal ones by row, which is by how well known a song is */
export const best = (points: Map<number, number>, most = Infinity): number[] => [...points].filter(([, p]) => p > 0).sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, most).map(([row]) => row);
