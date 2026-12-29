// Two of the engine's cards take part in a comparison: docs/ML-PLAN.md, 9.2. Only a site with LEARN on has this code.
// It decides about the cards of all visitors alike, by lot. Nothing about the visitor goes in, and card 1 always stays today's engine's best.
import type { Memory } from "../memory.ts";
import { type Card, type Next, type Pick, picks, type Shop } from "../rank.ts";
import { POOL } from "./settings.ts";

/** What the server gets with a vote on such a card. chance: how likely this song was to stand there, in thousandths. step: the learned version, 0 for none */
export interface Trial { arm: string; chance: number; step: number }
export interface TrialCard extends Card { trial?: Trial }

/** site/learned.json, from engine/learn/steps.py. orders: Apple number of the song on screen -> the new order of its pool. "102345": the first two change places */
export interface Learned { version: string; step: number; before: number; orders: Record<string, string> }

const HALF = 0.5;

/** The six songs behind the best one, for this song alone. Empty if its list is too short. engine/learn/pools.py finds the same */
export function poolOf(shop: Shop, row: number): Pick[] {
  const found = picks(shop, [row], [], [], POOL + 1).filter((pick) => pick.because === row);
  return found.length === POOL + 1 ? found.slice(1) : [];
}

/** The list of next songs with these songs in this order: they share out the places and points that they have among them. */
export function reordered(list: Next[], rows: number[]): Next[] {
  const at = list.flatMap(([row], i) => (rows.includes(row) ? [i] : []));
  if (at.length !== rows.length) return list;
  const reasons = new Map(list.map(([row, , reason]) => [row, reason]));
  const out = [...list];
  at.forEach((place, i) => { out[place] = [rows[i]!, list[place]![1], reasons.get(rows[i]!)!]; });
  return out;
}

/** The same songs, with the lists as the votes have ordered them. */
export function learnedShop(shop: Shop, { orders }: Learned): Shop {
  const lists = new Map<number, Next[]>();
  const get = (row: number): Next[] | undefined => {
    const list = shop.next.get(row);
    const order = list && orders[shop.song(row).id];
    if (!order) return list;
    let mine = lists.get(row);
    if (!mine) {
      const pool = poolOf(shop, row);
      lists.set(row, (mine = pool.length ? reordered(list, [...order].map((place) => pool[Number(place)]?.row ?? -1)) : list));
    }
    return mine;
  };
  return Object.create(shop, { next: { value: { get } } }) as Shop;
}

/** Are more than two of one film, or of one main singer? Then the cards do not go together, as in rank.ts */
function crowded(shop: Shop, rows: number[]): boolean {
  const songs = rows.map((row) => shop.song(row));
  return songs.some((a) => songs.filter((b) => a.film >= 0 && b.film === a.film).length > 2 || songs.filter((b) => a.singers.length > 0 && b.singers[0] === a.singers[0]).length > 2);
}

/**
 * dealt: the five cards as always. m: the memory before them. Two of the engine's cards behind the first one make way for the comparison, in places drawn
 * by lot. The cards stay as they are if the visitor's newest song is not the one on screen, or if there are too few songs to draw from.
 */
export function compared(shop: Shop, learned: Learned | null, onScreen: number, m: Memory, dealt: { cards: Card[]; memory: Memory }, random: () => number = Math.random): { cards: TrialCard[]; memory: Memory } {
  const { cards } = dealt;
  if (m.visit.at(-1) !== onScreen || onScreen >= shop.shipped) return dealt;
  // The engine's best two behind card 1. If there is a fourth card of the engine, it stays.
  const order = picks(shop, m.visit, m.skipped, m.shown, POOL).map(({ row }) => row);
  const place = (card: Card) => (order.indexOf(card.row) + 99) % 99; // one that is not there counts as the last
  const go = cards.slice(1).filter(({ src }) => src === "engine").sort((a, b) => place(a) - place(b)).slice(0, 2);
  if (go.length < 2) return dealt;
  const stay = cards.filter((card) => !go.includes(card)).map(({ row }) => row);
  const gone = [...m.shown, ...stay];
  const fits = (...rows: number[]) => !crowded(shop, [...stay, ...rows]);
  const next = (from: Shop, ...without: number[]): Pick | undefined =>
    picks(from, m.visit, m.skipped, [...gone, ...without], POOL).find(({ row }) => fits(row, ...without));

  const best = learned ? learnedShop(shop, learned) : shop;
  const step = learned?.step ?? 0;
  const put = (one: TrialCard, two: TrialCard) => {
    const both = random() < HALF ? [one, two] : [two, one];
    const all = cards.map((card) => (go.includes(card) ? both[go.indexOf(card)]! : card));
    return { cards: all, memory: { ...m, shown: [...m.shown, ...all.map(({ row }) => row)] } };
  };
  if (learned && random() < HALF) {
    const [today, now] = [next(shop), next(best)];
    if (today && now && shop.base(today.row) !== shop.base(now.row) && fits(today.row, now.row)) {
      const trial = (arm: string): Trial => ({ arm, chance: 1000 * HALF, step });
      return put({ ...today, src: "engine", trial: trial("today") }, { ...now, src: "engine", trial: trial("new") });
    }
  }
  const known = new Set([...m.visit, ...m.skipped, ...gone].map((row) => shop.base(row)));
  const free = poolOf(shop, onScreen).filter(({ row }) => !known.has(shop.base(row)) && fits(row));
  const drawn = free[Math.floor(random() * free.length)];
  const other = drawn && next(best, drawn.row);
  if (!drawn || !other) return dealt;
  return put({ ...drawn, src: "engine", trial: { arm: "draw", chance: Math.round(1000 / free.length), step } }, { ...other, src: "engine" });
}

/** The learned version, if the build has put one on the site and it is for these songs. Without it everything works as before. */
export async function fetchLearned(address: string, version: string): Promise<Learned | null> {
  try {
    const reply = await fetch(address, { priority: "low" });
    const file = reply.ok ? ((await reply.json()) as Learned) : null;
    return file?.version === version ? file : null;
  } catch {
    return null;
  }
}
