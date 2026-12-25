// The five cards of a song in the browser's history, so that they are the same after a reload: Apple's numbers and the reasons, no titles.
// The browser forgets them with its tab. A like or a skip stands there only after a yes, as everything about the visitor.
import type { Library } from "./library.ts";
import type { Card } from "./rank.ts";
import type { Reason } from "./types.ts";

export type Mark = "" | "liked" | "skipped";
/** because: 0 for none */
export type Stored = [id: number, reason: number, because: number, src: Card["src"], mark: Mark];

/** marks: may likes and skips be kept? */
export const stored = (lib: Library, cards: { card: Card; mark: Mark }[], marks: boolean): Stored[] =>
  cards.map(({ card, mark }) => [lib.shop.song(card.row).id, card.reason, card.because < 0 ? 0 : lib.shop.song(card.because).id, card.src, marks ? mark : ""]);

/** Is one of these songs not here yet? */
export const waits = (lib: Library, cards: Stored[]): boolean => cards.some(([id, , because]) => !lib.shop.rowOf.has(id) || (because > 0 && !lib.shop.rowOf.has(because)));

/** The cards as they were. One whose song has left our list is missing */
export const again = (lib: Library, cards: Stored[]): { card: Card; mark: Mark }[] =>
  cards.flatMap(([id, reason, because, src, mark]) => {
    const row = lib.shop.rowOf.get(id);
    const from = because ? lib.shop.rowOf.get(because) : -1;
    return row === undefined || from === undefined ? [] : [{ card: { row, reason: reason as Reason, because: from, src }, mark }];
  });
