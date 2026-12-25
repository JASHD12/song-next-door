// What a skip has done to the five cards after it, in one line above them.
import type { Library } from "./library.ts";
import type { Memory } from "./memory.ts";
import { type Card, five } from "./rank.ts";
import { factsOf } from "./words.ts";

const and = (names: string[]) => names.map((name) => `“${name}”`).join(names.length > 2 ? ", " : " and ").replace(/, (?=[^,]*$)/, " and ");

/**
 * memory: as it was before these cards were dealt. skips: the songs skipped among the cards before. "" without a skip.
 * It asks the ranking for the cards that would have come without these skips. So it names only songs that really made way.
 */
export function afterSkips(lib: Library, memory: Memory, skips: number[], cards: Card[]): string {
  if (!skips.length) return "";
  const { visit, skipped, shown } = memory;
  const title = (row: number) => lib.shop.song(row).title;
  const without = five(lib.shop, visit, skipped.filter((row) => !skips.includes(row)), shown, 0);
  // Not the last card, which is drawn by lot
  const gone = without.filter(({ row, src }) => src === "engine" && !cards.some((card) => card.row === row)).map(({ row }) => title(row));
  const did = `You skipped ${and(skips.map(title))}`;
  if (gone.length) return `${did}, so ${and(gone)} had to wait.`;
  if (skips.length > 1) return `${did}. They will not come again.`;
  const { film, singers: [main] } = factsOf(lib, skips[0]!);
  const less = [main && `by ${main}`, film && `from ${film}`].filter(Boolean).join(" or ");
  return `${did}. It will not come again${less && `, and songs ${less} count less now`}.`;
}
