// From song to song: the way between two songs, on which every song has a true reason to follow the one before it.
// "Often played with" comes from the lists of next songs. It holds in both directions, because the engine counts listeners who played both
// songs close to each other, in either order. The lists come in packs, and only a few are loaded. Same film and same singer stand in songs.json.
import type { Library } from "./library.ts";
import { FILM, type Pick, PLAYED, SINGER } from "./rank.ts";

/** So many steps from the first song to the last. Fewer would only say that they are neighbours */
const LEAST = 3;
const MOST = 7;
/** So many neighbours of each of the two songs are asked for their lists, and once more if the first ones do not do. Each list is in a pack of about 25 KB */
const SIDE = 2;
const ROUNDS = 2;
/** So many milliseconds the search works at a time. Then the page may answer taps */
const PIECE = 8;

/** What a step over a film or a singer costs: more than any real links, so of two ways the one with fewer of them wins */
const CLUE = 40;
const COMPOSER = 4;

/** The songs after the first one, each with the reason why it follows the one before it. The last is the song that was chosen */
export type Way = Pick[];

/** Who was often played with whom */
type Links = Map<number, [row: number, cost: number][]>;

/** Adds what the lists of these packs say. The sooner a song stands in a list, the closer. done: rows of the lists that are in already */
function link({ shop }: Library, links: Links, done: Set<number>, mayRead: (row: number) => boolean): void {
  const add = (a: number, b: number, cost: number) => {
    const all = links.get(a);
    if (all) all.push([b, cost]);
    else links.set(a, [[b, cost]]);
  };
  for (const [a, list] of shop.next) {
    if (a >= shop.shipped || done.has(a) || !mayRead(a)) continue;
    done.add(a);
    list.forEach(([b, , reason], i) => {
      if (reason !== PLAYED || b >= shop.shipped) return;
      add(a, b, 1 + i / 25);
      add(b, a, 1 + i / 25);
    });
  }
}

/** Lets the page answer taps whenever PIECE is over. */
function pieces(): () => Promise<void> | undefined {
  let since = performance.now();
  return () => (performance.now() - since < PIECE ? undefined : new Promise<void>((done) => setTimeout(done)).then(() => { since = performance.now(); }));
}

/** Songs of one film or one singer, with what a step between them costs */
interface Circle { rows: number[]; reason: typeof FILM | typeof SINGER; cost: number }
const known = new WeakMap<Library, Circle[]>();
/** Songs of the chart came later and differ from day to day, so they are no steps in between. */
function circlesOf(lib: Library): Circle[] {
  const before = known.get(lib);
  if (before) return before;
  const films = new Map<number, number[]>();
  const singers = new Map<number, number[]>();
  const put = (map: Map<number, number[]>, key: number, row: number) => { const rows = map.get(key); if (rows) rows.push(row); else map.set(key, [row]); };
  for (let row = 0; row < lib.shop.shipped; row++) {
    const { film, singers: all } = lib.shop.song(row);
    if (film >= 0) put(films, film, row);
    for (const singer of all) put(singers, singer, row);
  }
  const music = new Set(lib.file.music);
  const all: Circle[] = [
    ...[...films.values()].map((rows): Circle => ({ rows, reason: FILM, cost: CLUE })),
    ...[...singers].map(([singer, rows]): Circle => ({ rows, reason: SINGER, cost: CLUE + (music.has(singer) ? COMPOSER : 1) })),
  ].filter(({ rows }) => rows.length > 1);
  known.set(lib, all);
  return all;
}

/** The best way over these links and these films and singers. null: there is none. */
async function wayOver(lib: Library, from: number, to: number, links: Links, circles: Circle[], rest: () => Promise<void> | undefined): Promise<Way | null> {
  const { shop } = lib;
  const size = shop.shipped;
  if (from >= size || to >= size || shop.base(from) === shop.base(to)) return null;
  // layers[k]: the cheapest way of k steps to each song, and the song before it there
  const costs = [new Float64Array(size).fill(Infinity)];
  const before = [new Int32Array(size).fill(-1)];
  const reasons = [new Uint8Array(size)];
  costs[0]![from] = 0;
  /** Is this song, or another version of it, on the way of k steps to row? */
  const passed = (row: number, k: number, song: number): boolean => {
    const base = shop.base(song);
    for (let at = row, i = k; i >= 0; at = before[i]![at]!, i--) if (at === song || shop.base(at) === base) return true;
    return false;
  };
  let best = { cost: Infinity, steps: 0 };
  for (let k = 1; k <= MOST; k++) {
    const [last, now] = [costs[k - 1]!, new Float64Array(size).fill(Infinity)];
    const [back, why] = [new Int32Array(size).fill(-1), new Uint8Array(size)];
    const go = (a: number, b: number, cost: number, reason: number) => {
      const sum = last[a]! + cost;
      // Nothing goes on from the last song, so it is only a place to arrive at
      if (sum >= now[b]! || sum >= best.cost || b === from || a === to || (b === to && k < LEAST) || passed(a, k - 1, b)) return;
      now[b] = sum;
      back[b] = a;
      why[b] = reason;
    };
    for (const [a, all] of links) {
      if (last[a] === Infinity) continue;
      for (const [b, cost] of all) go(a, b, cost, PLAYED);
      await rest();
    }
    for (const { rows, reason, cost } of circles) {
      // From the cheapest songs of the circle to all of it. Two of them, because the first may have been at the other song already.
      let [one, two] = [-1, -1];
      for (const row of rows) {
        if (row === to || last[row]! === Infinity) continue;
        if (one < 0 || last[row]! < last[one]!) [one, two] = [row, one];
        else if (two < 0 || last[row]! < last[two]!) two = row;
      }
      // Among equals the better known song
      if (one >= 0) for (const row of rows) for (const a of two < 0 ? [one] : [one, two]) if (a !== row) go(a, row, cost + row / size, reason);
      await rest();
    }
    costs.push(now);
    before.push(back);
    reasons.push(why);
    if (now[to]! < best.cost) best = { cost: now[to]!, steps: k };
  }
  if (!best.steps) return null;
  const way: Way = [];
  for (let k = best.steps, row = to; k > 0; row = before[k]![row]!, k--) way.unshift({ row, reason: reasons[k]![row] as Pick["reason"], because: before[k]![row]! });
  return way;
}

/** The neighbours whose lists most likely lead to the other song: in its language, by its singers, and close to where they come from. */
function ahead(lib: Library, start: number, goal: number, links: Links, read: (row: number) => boolean): number[] {
  const { shop } = lib;
  const target = shop.song(goal);
  const cost = new Map<number, number>([[start, 0]]);
  for (const depth of [1, 2]) for (const [a, sum] of [...cost]) if (depth === 1 || sum) for (const [b, c] of links.get(a) ?? []) if (!cost.has(b)) cost.set(b, sum + c);
  const near = (row: number) => {
    const { language, singers } = shop.song(row);
    return cost.get(row)! - (language === target.language ? 2 : 0) - (singers.some((k) => target.singers.includes(k)) ? 1 : 0);
  };
  return [...cost.keys()].filter((row) => !read(row)).map((row) => [row, near(row)] as const).sort((a, b) => a[1] - b[1] || a[0] - b[0]).slice(0, SIDE).map(([row]) => row);
}

/**
 * Looks for a way, and loads lists for it: load says if they came. pack: in which pack the list of a song is.
 * null: there is no way. "failed": the lists of the two songs could not be loaded, and without them we do not know.
 */
export async function findWay(lib: Library, from: number, to: number, load: (rows: number[]) => Promise<boolean>, pack: (row: number) => number): Promise<Way | null | "failed"> {
  const { shop } = lib;
  if (from >= shop.shipped || to >= shop.shipped || shop.base(from) === shop.base(to)) return null;
  // Only lists of the packs asked for here count, so that a link shows everybody the same way, whatever else their page has loaded.
  const packs = new Set<number>();
  const read = (row: number) => packs.has(pack(row));
  const links: Links = new Map();
  const done = new Set<number>();
  const rest = pieces();
  const take = async (rows: number[]) => {
    if (!(await load(rows))) return false;
    for (const row of rows) packs.add(pack(row));
    link(lib, links, done, read);
    await rest();
    return true;
  };
  if (!(await take([from, to]))) return "failed";
  let way: Way | null = null;
  for (let round = 0; round < ROUNDS && !way; round++) {
    const rows = [...new Set([...ahead(lib, from, to, links, read), ...ahead(lib, to, from, links, read)])];
    await rest();
    const more = rows.length > 0 && (await take(rows));
    if (more || !round) way = await wayOver(lib, from, to, links, [], rest); // without more lists, those of the two songs may do
    if (!more) break;
  }
  return way ?? wayOver(lib, from, to, links, circlesOf(lib), rest);
}
