// The quick changes below an answer: "Older", "Happier" and so on. They change the plan here, so no model has to read a wish again.
// Only what our facts can really do, and only if at least five songs are left for it. "Only women's voices" takes only songs on which the voice of everybody is known.
import { WORLD } from "../rank.ts";
import { NO_NOTS, type Nots } from "./not.ts";
import { FIVE, type Plan } from "./shapes.ts";
import type { Tools } from "./tools.ts";
import type { Talk } from "./turn.ts";

export interface Change { says: string; plan: Plan }

/** Moods of which a song has one and not the other. A change takes them away, and leaves rain, weddings and the like */
const FEELINGS = ["romantic", "sad", "heartbreak", "happy", "calm", "inspiring", "funny"];
const MOODS: [mood: string, says: string][] = [["happy", "Happier"], ["calm", "Calmer"], ["sad", "Sadder"]];

/** rows: the songs of the answer */
export function changes(tools: Tools, { plan, near, hidden, nots = NO_NOTS }: Talk, rows: number[]): Change[] {
  const songs = rows.map((row) => tools.lib.shop.song(row)), years = rows.map(tools.year).filter(Boolean).sort((a, b) => a - b);
  const middle = years[years.length >> 1], all: Change[] = [];
  if (middle && !plan.same.includes("year")) all.push({ says: "Older", plan: { ...plan, from: 0, to: middle - 1 } }, { says: "Newer", plan: { ...plan, from: middle + 1, to: 0 } });
  for (const [mood, says] of MOODS) if (!plan.moods.includes(mood) && !nots.moods.includes(mood)) all.push({ says, plan: { ...plan, moods: [...plan.moods.filter((m) => !FEELINGS.includes(m)), mood], taste: true } });
  all.push(plan.known === "less" ? { says: "Better known", plan: { ...plan, known: "well" } } : { says: "Less known", plan: { ...plan, known: "less" } });
  if (!plan.clean && songs.some(({ explicit }) => explicit)) all.push({ says: "Nothing explicit", plan: { ...plan, clean: true } });
  if (tools.hears) {
    const { voice, ...open } = plan;
    all.push(voice ? { says: "All voices", plan: open } : { says: "Only women's voices", plan: { ...plan, voice: "woman" } });
  }
  const gone = new Set(hidden);
  return all.filter((change) => enough(tools, change.plan, near, gone, nots));
}

/** Are there five songs that surely fit, and that were not shown yet? */
function enough(tools: Tools, plan: Plan, near: number[], gone: ReadonlySet<number>, nots: Nots): boolean {
  const { shop } = tools.lib, want = tools.understand(plan, near, [], nots), world = plan.languages.includes(WORLD);
  if (want.missing.length || want.unknown.length) return false;
  for (let row = 0, n = 0; row < shop.shipped; row++) {
    if (gone.has(row) || (!world && shop.song(row).language === WORLD)) continue;
    const open = tools.open(row, want);
    if (open && !open.length && ++n === FIVE) return true;
  }
  return false;
}
