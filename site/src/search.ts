// Search that forgives spelling. The same rules as engine/nextsong/search.py; check/search.json keeps both equal.
import { bones, fold, pairsOf } from "./fold.ts";

export interface Entry { title: string; film: string; singers: string[] }

const words = (text: string) => text.split(/\s+/).filter(Boolean);

/** Add all songs in order of popularity, then call finish() once. The place in the list settles close calls. */
export class Index {
  private readonly titles: string[] = [];
  private readonly bones: string[] = [];
  private readonly pairs: number[] = [];
  private readonly where = new Map<string, number[]>();
  private readonly starts = new Map<string, string[]>();
  private readonly byWord = new Map<string, number[]>();
  private names: string[] = [];

  add(e: Entry): void {
    const i = this.titles.length;
    const title = fold(e.title);
    const pairs = pairsOf(title);
    this.titles.push(title);
    this.bones.push(bones(title));
    this.pairs.push(pairs.size);
    for (const p of pairs) {
      const rows = this.where.get(p);
      if (rows) rows.push(i);
      else this.where.set(p, [i]);
    }
    // Films and singers, from every word on: "Arijit Singh" is found by "arijit" and by "singh". Each name is cut up once.
    for (const name of [e.film, ...e.singers]) {
      let keys = this.starts.get(name);
      if (!keys) {
        const all = words(name);
        keys = all.map((_, k) => fold(all.slice(k).join(" "))).filter(Boolean);
        this.starts.set(name, keys);
      }
      for (const key of keys) {
        const rows = this.byWord.get(key);
        if (!rows) this.byWord.set(key, [i]);
        else if (rows.at(-1) !== i) rows.push(i);
      }
    }
  }

  finish(): this {
    this.names = [...this.byWord.keys()].sort();
    this.starts.clear();
    return this;
  }

  private byTitle(asked: string): Map<number, number> {
    const mine = pairsOf(asked);
    const shared = new Map<number, number>();
    for (const p of mine) for (const i of this.where.get(p) ?? []) shared.set(i, (shared.get(i) ?? 0) + 1);
    const frame = bones(asked);
    const out = new Map<number, number>();
    for (const [i, n] of shared) {
      const title = this.titles[i] ?? "";
      let score = (2 * n) / (mine.size + (this.pairs[i] ?? 0));
      if (title === asked) score += 0.5;
      else if (title.startsWith(asked)) score += 0.3;
      if (this.bones[i] === frame) score += 0.2;
      out.set(i, score);
    }
    return out;
  }

  /** Songs with a film or singer that has a word where `asked` begins. */
  private byName(asked: string): Set<number> {
    const out = new Set<number>();
    if (asked.length < 3) return out;
    let low = 0;
    let high = this.names.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((this.names[middle] ?? "") < asked) low = middle + 1;
      else high = middle;
    }
    for (let name = this.names[low]; name?.startsWith(asked); name = this.names[++low]) for (const i of this.byWord.get(name) ?? []) out.add(i);
    return out;
  }

  /** Rows of the best songs. Title first, then film or singer, then title followed by film or singer. */
  find(text: string, most = 5): number[] {
    const asked = fold(text);
    if (asked.length < 2) return [];
    const score = this.byTitle(asked);
    for (const i of this.byName(asked)) score.set(i, Math.max(score.get(i) ?? 0, 0.9));
    const all = words(text);
    for (let cut = 1; cut < all.length; cut++) {
      const left = fold(all.slice(0, cut).join(" "));
      const right = fold(all.slice(cut).join(" "));
      if (left.length < 2 || right.length < 3) continue;
      const extra = this.byName(right);
      if (!extra.size) continue;
      for (const [i, s] of this.byTitle(left)) if (extra.has(i)) score.set(i, Math.max(score.get(i) ?? 0, s + 0.25));
    }
    const total = this.titles.length;
    const ranked: [number, number][] = [];
    for (const [i, s] of score) if (s >= 0.45) ranked.push([s + (0.15 * (total - i)) / total, i]);
    return ranked.sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, most).map(([, i]) => i);
  }
}
