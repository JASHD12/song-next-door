// What the page remembers until it is reloaded, and what the visitor's taps do to it. Section 7.3 of HANDOVER.md.
import { type Card, five, type Shop } from "./rank.ts";

export interface Memory {
  /** Songs that came on screen or were liked, newest last */
  visit: number[];
  skipped: number[];
  /** Every song that was on a card */
  shown: number[];
}

export const NOTHING: Memory = { visit: [], skipped: [], shown: [] };

const toEnd = (rows: number[], row: number) => [...rows.filter((r) => r !== row), row];

/** A song came on screen or was liked: now it is the newest of the visit, and no longer skipped. */
export const choose = (m: Memory, row: number): Memory => ({ ...m, visit: toEnd(m.visit, row), skipped: m.skipped.filter((r) => r !== row) });

export const skip = (m: Memory, row: number): Memory => ({ ...m, skipped: toEnd(m.skipped, row) });

/** "Five new": asks the ranking, then puts cards 2 to 5 in random order. Card 1 stays: it is the best one and gets the large card. */
export function deal(shop: Shop, m: Memory, random: () => number = Math.random): { cards: Card[]; memory: Memory } {
  const [first, ...others] = five(shop, m.visit, m.skipped, m.shown, random());
  const mixed: Card[] = [];
  while (others.length) mixed.push(...others.splice(Math.floor(random() * others.length), 1));
  const cards = first ? [first, ...mixed] : [];
  return { cards, memory: { ...m, shown: [...m.shown, ...cards.map((c) => c.row)] } };
}
