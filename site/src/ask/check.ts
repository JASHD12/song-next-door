// The checker: plain code. Whatever a model answered, only songs of the list that it was given come out, and each one is held
// against our facts once more. What our facts leave open is said at the song. No model is asked about it: docs/AI.md, section 3.
import type { Found, Open, Reason, Tools, Want } from "./tools.ts";
import { FIVE } from "./shapes.ts";

/** unsure: what we do not know about it, so that the page can say so */
export interface Shown { row: number; id: number; reasons: Reason[]; unsure: Open[] }

const MOST = 2; // songs of one main singer and of one film in five, unless the wish asks for them
const ENOUGH = 3; // with so many songs that surely fit, the others stay out

/**
 * The songs to show. chosen: rows from the server, best first, perhaps none. Places that stay empty are filled in our own order.
 * most: five, or more if somebody asks for more
 */
export function shown(tools: Tools, w: Want, found: Found, chosen: number[], hidden: ReadonlySet<number> = new Set(), most = FIVE): Shown[] {
  const { shop } = tools.lib, allowed = new Set(found.rows), titles = new Set<string>();
  for (const row of [w.like, ...w.near, ...hidden]) if (row >= 0) titles.add(shop.base(row));
  const by = new Map<number, number>(), of = new Map<number, number>();
  const oneSinger = w.singers.length > 0 || w.oneOf !== null, oneFilm = w.films !== null;
  const out: Shown[] = [];
  const take = (row: number, strict: boolean) => {
    if (out.length >= most || !allowed.has(row)) return;
    const open = row === w.title ? [] : tools.open(row, w); // again, although the search has done it: nothing goes out unchecked
    if (!open || titles.has(shop.base(row))) return;
    const s = shop.song(row), main = s.singers[0] ?? -1;
    if (strict && ((!oneSinger && main >= 0 && (by.get(main) ?? 0) >= MOST) || (!oneFilm && s.film >= 0 && (of.get(s.film) ?? 0) >= MOST))) return;
    by.set(main, (by.get(main) ?? 0) + 1);
    of.set(s.film, (of.get(s.film) ?? 0) + 1);
    titles.add(shop.base(row));
    out.push({ row, id: s.id, reasons: tools.reasons(row, w), unsure: open.filter((o) => o !== "mood" || !tools.moods(row).length) });
  };
  const sure = (row: number) => !(found.doubt.get(row) ?? []).some((o) => o !== "mood");
  if (w.title >= 0) take(w.title, false);
  for (const row of [...chosen.filter(sure), ...found.rows.filter(sure)]) take(row, true);
  for (const row of found.rows.filter(sure)) take(row, false);
  if (out.length < ENOUGH) for (const row of [...chosen, ...found.rows]) take(row, false);
  return out;
}
