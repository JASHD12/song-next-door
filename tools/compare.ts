// Do visitors like the engine's picks more often than popular songs? Section 8.4 of HANDOVER.md. No network and no files here.

export interface Vote { sid: string; kind: string; to_id: number; card: number; src: string; version: string }
export interface Side { likes: number; ratings: number }
export type Result =
  | { ratings: number; enough: false }
  | { ratings: number; enough: true; engine: Side; popular: Side; lead: number; low: number; high: number; verdict: string };

export const FEWEST = 900;
export const SECOND_LOOK = 1800;
const DRAWS = 2000;
const START = 20261223;

/** The same row of random numbers every time (mulberry32), so that the same votes give the same range. */
function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** Likes and skips on cards 2 to 5 that the engine or the popular songs filled. A song with both from one page load says nothing. */
export function counted(votes: Vote[]): Vote[] {
  const rated = votes.filter((v) => v.kind === "like" || v.kind === "skip");
  const said = new Map<string, Set<string>>();
  const key = (v: Vote) => `${v.sid} ${v.to_id}`;
  for (const v of rated) said.set(key(v), (said.get(key(v)) ?? new Set()).add(v.kind));
  return rated.filter((v) => said.get(key(v))?.size === 1 && v.card >= 2 && v.card <= 5 && (v.src === "engine" || v.src === "popular"));
}

/** The votes of each engine, in the order in which the engines first got one. `engines` names the engine of each data version. */
export function byEngine(votes: Vote[], engines: Record<string, string>): [string, Vote[]][] {
  const out = new Map<string, Vote[]>();
  for (const v of votes) {
    const name = Object.hasOwn(engines, v.version) ? engines[v.version]! : `data ${v.version}, which has no name in tools/engines.ts`;
    out.set(name, [...(out.get(name) ?? []), v]);
  }
  return [...out];
}

export function compare(votes: Vote[]): Result {
  const all = counted(votes);
  if (all.length < FEWEST) return { ratings: all.length, enough: false };

  // One line per page load: likes and ratings of the engine, likes and ratings of popular songs
  const loads = new Map<string, [number, number, number, number]>();
  for (const v of all) {
    const line = loads.get(v.sid) ?? [0, 0, 0, 0];
    const at = v.src === "engine" ? 0 : 2;
    line[at]! += v.kind === "like" ? 1 : 0;
    line[at + 1]! += 1;
    loads.set(v.sid, line);
  }
  const lines = [...loads.values()];
  const sum = (some: Iterable<[number, number, number, number]>) => {
    const s: [number, number, number, number] = [0, 0, 0, 0];
    for (const line of some) for (let i = 0; i < 4; i++) s[i]! += line[i]!;
    return s;
  };
  const lead = ([a, b, c, d]: [number, number, number, number]) => a / b - c / d;

  const total = sum(lines);
  const next = random(START);
  const drawn: number[] = [];
  for (let i = 0; i < DRAWS; i++) {
    const x = lead(sum(Array.from(lines, () => lines[Math.floor(next() * lines.length)]!)));
    if (Number.isFinite(x)) drawn.push(x); // a draw without any popular song says nothing
  }
  drawn.sort((x, y) => x - y);
  const at = (share: number) => drawn[Math.min(drawn.length - 1, Math.floor(share * drawn.length))] ?? NaN;
  const [low, high] = [at(0.025), at(0.975)];
  const verdict = low > 0 ? "Visitors like the engine's picks more often than popular songs."
    : high < 0 ? "Visitors like popular songs more often than the engine's picks." : "No clear difference.";
  return {
    ratings: all.length, enough: true, engine: { likes: total[0], ratings: total[1] }, popular: { likes: total[2], ratings: total[3] },
    lead: lead(total), low, high, verdict,
  };
}

export function lines(result: Result): string[] {
  if (!result.enough) return [`Not enough yet: ${result.ratings} of ${FEWEST} ratings.`];
  const { engine, popular, lead, low, high, verdict, ratings } = result;
  if (!engine.ratings || !popular.ratings) return [`${ratings} ratings, but all of them for one side. There is nothing to compare.`];
  const share = (s: Side) => `${(100 * s.likes / s.ratings).toFixed(1)}% liked (${s.likes} of ${s.ratings})`;
  const points = (x: number) => `${x < 0 ? "" : "+"}${(100 * x).toFixed(1)}`;
  const out = [
    `${ratings} ratings of cards 2 to 5.`,
    `Engine's picks: ${share(engine)}`,
    `Popular songs:  ${share(popular)}`,
    `Difference: ${points(lead)} points (95% range ${points(low)} to ${points(high)})`,
    verdict,
  ];
  if (verdict === "No clear difference.") out.push(ratings < SECOND_LOOK ? `Look once more at ${SECOND_LOOK} ratings, then stop.` : "Stop here. Looking again and again finds a winner by luck.");
  return out;
}
