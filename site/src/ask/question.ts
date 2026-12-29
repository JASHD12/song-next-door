// The interviewer: which question tells us most about the song that is meant? Our own sums choose it, no model does.
//
// Every song that is left has a chance to be the one, by its place in the list. For each question we know, or guess, how somebody
// who means that song would answer. The gain is what an answer is expected to tell, in bits: how different the answers would be over
// all songs, less what stays open even if we knew the song. A question that everybody answers the same way gains nothing, and neither
// does one where our facts are missing.
import type { Tools, Want } from "./tools.ts";
import type { Plan } from "./shapes.ts";

export const MOST_QUESTIONS = 3;
const LEAST_GAIN = 0.25; // bits. With less, a question only costs time
const LOOK = 200; // songs that are looked at
const ANY = 0.1; // so often somebody says "all the same to me", whatever they mean
const SLIP = 0.05; // so often an answer is not the one we expect
const PAIRS = 12; // songs from which the two to compare are taken

export type Choice =
  | { is: "language"; of: string }
  | { is: "years"; of: [from: number, to: number] }
  | { is: "mood"; of: string }
  | { is: "song"; of: number } // row
  | { is: "neither" }
  | { is: "any" };
export interface Question { is: "language" | "years" | "mood" | "closer"; choices: Choice[]; gain: number }

const YEARS: [number, number][] = [[0, 1989], [1990, 2009], [2010, 0]];

/** Chances of the songs: the first is a little likelier than the second, and so on */
export const chances = (rows: number[]): [row: number, p: number][] => {
  const some = rows.slice(0, LOOK), sum = some.reduce((s, _, i) => s + 1 / (i + 20), 0);
  return some.map((row, i) => [row, 1 / (i + 20) / sum]);
};

/** How likely each choice is for somebody who means this song. Adds up to 1 */
export function answers(tools: Tools, row: number, q: Pick<Question, "is" | "choices">): number[] {
  const s = tools.lib.shop.song(row), year = tools.year(row), moods = q.is === "mood" ? tools.moods(row) : [];
  const fits = q.choices.map((c): number => {
    switch (c.is) {
      case "language": return s.language === c.of ? 1 : 0;
      case "years": return year >= c.of[0] && year > 0 && (!c.of[1] || year <= c.of[1]) ? 1 : 0;
      case "mood": return moods.includes(c.of) ? 1 : 0;
      case "song": return s.id === tools.lib.shop.song(c.of).id ? 40 : closeness(tools, row, c.of);
      case "neither": return 1;
      case "any": return 0;
    }
  });
  const sum = fits.reduce((a, b) => a + b, 0), real = q.choices.filter((c) => c.is !== "any").length;
  // A song that no choice fits, or of which we do not know it: "all the same", or any of them
  const unknown = sum === 0, any = q.choices.length > real ? (unknown ? 0.5 : ANY) : 0;
  return q.choices.map((c, i) => {
    if (c.is === "any") return any;
    return unknown ? (1 - any) / real : (1 - any) * ((1 - SLIP) * ((fits[i] ?? 0) / sum) + SLIP / real);
  });
}

/** How much nearer than two songs drawn by chance: 1 like those, more for songs like each other. "Neither" counts as 1 */
function closeness(tools: Tools, a: number, b: number): number {
  const { shop } = tools.lib, x = shop.song(a), y = shop.song(b), [from, to] = [tools.year(a), tools.year(b)], moods = tools.moods(b);
  let e = (x.language === y.language ? 0.5 : -1) + (x.singers.some((k) => y.singers.includes(k)) ? 1 : 0) + (x.film >= 0 && x.film === y.film ? 1 : 0);
  if (from && to) e += 0.8 - Math.min(Math.abs(from - to), 40) / 12;
  e += tools.moods(a).some((m) => moods.includes(m)) ? 0.8 : 0;
  if (tools.meaning) e += (tools.meaning.alike(a, b) - 0.65) * 10; // two songs share 0.65 of the signs in the middle
  return Math.exp(e);
}

const bits = (p: number[]): number => p.reduce((sum, x) => (x > 0 ? sum - x * Math.log2(x) : sum), 0);

export function gain(tools: Tools, left: [number, number][], q: Pick<Question, "is" | "choices">): number {
  const all = new Array<number>(q.choices.length).fill(0);
  let open = 0;
  for (const [row, p] of left) {
    const a = answers(tools, row, q);
    a.forEach((x, i) => { all[i] = (all[i] ?? 0) + p * x; });
    open += p * bits(a);
  }
  return bits(all) - open;
}

const top = <T>(count: Map<T, number>, most: number): T[] => [...count].sort((a, b) => b[1] - a[1]).slice(0, most).map(([x]) => x);

/** Every question that makes sense here, the best one first */
export function questions(tools: Tools, rows: number[], w: Want): Question[] {
  const left = chances(rows), { plan: p } = w, out: Omit<Question, "gain">[] = [], any: Choice = { is: "any" };
  const languages = new Map<string, number>(), moods = new Map<string, number>();
  for (const [row, chance] of left) {
    const { language } = tools.lib.shop.song(row);
    if (language) languages.set(language, (languages.get(language) ?? 0) + chance);
    for (const m of tools.moods(row)) moods.set(m, (moods.get(m) ?? 0) + chance);
  }
  if (!p.languages.length && languages.size > 1) out.push({ is: "language", choices: [...top(languages, 3).map((of): Choice => ({ is: "language", of })), any] });
  if (!w.from && !w.to) out.push({ is: "years", choices: [...YEARS.map((of): Choice => ({ is: "years", of })), any] });
  if (!p.moods.length && moods.size > 1) out.push({ is: "mood", choices: [...top(moods, 3).map((of): Choice => ({ is: "mood", of })), any] });
  const known = left.slice(0, PAIRS).map(([row]) => row).filter((row) => !w.near.includes(row));
  known.forEach((a, i) => known.slice(i + 1).forEach((b) => out.push({ is: "closer", choices: [{ is: "song", of: a }, { is: "song", of: b }, { is: "neither" }] })));
  return out.map((q) => ({ ...q, gain: gain(tools, left, q) })).sort((a, b) => b.gain - a.gain);
}

/** The question worth asking, or null. asked: what was asked before */
export function question(tools: Tools, rows: number[], w: Want, asked: Question["is"][]): Question | null {
  if (asked.length >= MOST_QUESTIONS || rows.length <= 5) return null;
  // Facts are asked for once. Two songs to compare may come again: they are other ones then
  const best = questions(tools, rows, w).find((q) => q.is === "closer" || !asked.includes(q.is));
  return best && best.gain >= LEAST_GAIN ? best : null;
}

/** The plan after a tap. A song goes into `near`, everything else is a filter from now on. No model is needed for that */
export function tapped(plan: Plan, near: number[], c: Choice): { plan: Plan; near: number[] } {
  const next = { ...plan, kind: "songs" as const };
  if (c.is === "language") next.languages = [c.of];
  if (c.is === "years") [next.from, next.to] = c.of;
  if (c.is === "mood") next.moods = [...new Set([...plan.moods, c.of])];
  return { plan: next, near: c.is === "song" ? [...near.filter((r) => r !== c.of), c.of] : near };
}
