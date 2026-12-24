// What the self-check page measures and compares. Only in test builds.
import { builtIn } from "../data.ts";
import { addChart, type ChartSong, deal, five, fold, type Next, NOTHING, openLibrary, picks } from "../shared.ts";
import examples from "./examples.json";

interface Case { chart: boolean; visit: number[]; skipped: number[]; shown: number[]; luck: number; picks: unknown[][]; cards: unknown[][] }

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const rest = () => new Promise<void>((done) => setTimeout(done, 0));
const middle = (times: number[]) => [...times].sort((a, b) => a - b)[times.length >> 1] ?? 0;
const ms = (time: number) => `${time.toFixed(time < 10 ? 1 : 0)} ms`;

/** Lines for the page. The last one says how many answers were wrong. */
export async function selfCheck(tell: (line: string) => void): Promise<number> {
  const { cases, chart, next } = examples as unknown as { cases: Case[]; chart: ChartSong[]; next: Record<string, Next[]> };
  const folds = examples.fold as [string, string][];
  const searches = examples.search as [string, number[]][];
  let wrong = 0;

  let from = performance.now();
  const file = builtIn();
  const read = performance.now() - from;
  from = performance.now();
  const lib = await openLibrary(file, new Map(), rest);
  tell(`Songs: read in ${ms(read)}, opened in ${ms(performance.now() - from)}`);

  const { shop, index } = lib;
  const id = (row: number) => (row < 0 ? -1 : shop.song(row).id);
  const row = (song: number) => shop.rowOf.get(song) ?? -1;
  for (const [song, list] of Object.entries(next)) shop.next.set(row(Number(song)), list);

  for (const [text, folded] of folds) if (fold(text) !== folded) wrong++;
  const times: number[] = [];
  for (const [text, ids] of searches) {
    from = performance.now();
    const found = index.find(text);
    times.push(performance.now() - from);
    if (!same(found.map(id), ids)) wrong++;
    if (times.length % 20 === 0) await rest();
  }
  tell(`Search: ${ms(middle(times))} in the middle, ${ms(Math.max(...times))} at most, ${times.length} texts`);

  const deals: number[] = [];
  const answers = async (some: Case[]) => {
    for (const c of some) {
      const [visit, skipped, shown] = [c.visit.map(row), c.skipped.map(row), c.shown.map(row)];
      from = performance.now();
      deal(shop, { ...NOTHING, visit, skipped, shown });
      deals.push(performance.now() - from);
      const right =
        same(picks(shop, visit, skipped, shown).map((p) => [id(p.row), p.reason, id(p.because)]), c.picks) &&
        same(five(shop, visit, skipped, shown, c.luck).map((p) => [id(p.row), p.reason, id(p.because), p.src]), c.cards);
      if (!right) wrong++;
      if (deals.length % 20 === 0) await rest();
    }
  };
  await answers(cases.filter((c) => !c.chart));
  addChart(lib, chart);
  await answers(cases.filter((c) => c.chart));
  tell(`Five next songs: ${ms(middle(deals))} in the middle, ${ms(Math.max(...deals))} at most, ${deals.length} visits`);
  tell(`${wrong} wrong of ${folds.length + searches.length + cases.length}`);
  return wrong;
}
