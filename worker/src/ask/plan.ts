// The agents. `understand` is the orchestrator's half: from a wish to a plan. `choose` holds searcher, checker and host.
// The interviewer needs no model and runs in the browser: site/src/ask/question.ts. So does the search itself: site/src/ask/tools.ts.
import { type ChooseCall, cleanPlan, FIVE, type Line, type PlanCall } from "../../../site/src/ask/shapes.ts";
import { maySay } from "../../../site/src/ask/say.ts";
import type { Turn } from "./budget.ts";
import type { Understood } from "./kept.ts";
import { complete, dearest, embed, embedPrice, type Failed, type Question } from "./models.ts";
import { checking, choosing, hosting, planning } from "./prompts.ts";
import { MEANING, type Texts } from "./packed.ts";

export interface Setup { ai: Ai; model: string; /** one agent instead of several */ alone: boolean; meaning: boolean; graph: boolean }
type Tell = (line: Line) => void;

// Milliseconds for each call. Together with the search in the browser they stay inside the 20 seconds of a turn
export const TIMES = { plan: 9000, embed: 4000, choose: 8000, check: 4000, host: 4000 };

const ask = (s: Setup, turn: Turn, q: Question, most: number): Promise<unknown> => turn.call(most, dearest(s.model, q), (signal) => complete(s.ai, s.model, q, signal));

/** The most that each request can cost, for the day's account */
export function planCost(s: Setup, c: PlanCall): number {
  return 2 * dearest(s.model, planning(c.wish, c.before, s.graph)) + (s.meaning ? embedPrice(c.wish) : 0);
}
export function chooseCost(s: Setup, c: ChooseCall, texts: Texts): number {
  const list = numbered(c.songs, texts);
  return (c.pick ? dearest(s.model, choosing(c.wish, c.plan, list, s.alone, c.deep)) : 0) + (c.pick && !s.alone ? dearest(s.model, checking(c.plan, list.slice(0, 8))) : 0) + dearest(s.model, hosting(c.plan, c.songs.length));
}

/** Two calls at once: the plan, and the wish as numbers. One more if the answer was no plan. Without numbers the search goes on without them */
export async function understand(s: Setup, turn: Turn, c: PlanCall, tell: Tell): Promise<Understood> {
  tell({ is: "working", at: "plan" });
  const numbers = s.meaning
    ? turn.call(TIMES.embed, embedPrice(c.wish), async (signal) => ({ value: await embed(s.ai, c.wish, signal), units: embedPrice(c.wish) })).catch(() => "")
    : Promise.resolve("");
  const q = planning(c.wish, c.before, s.graph);
  let plan = cleanPlan(await ask(s, turn, q, TIMES.plan));
  plan ??= cleanPlan(await ask(s, turn, q, TIMES.plan));
  if (!plan) throw new Error("no plan");
  if (!s.graph) plan.steps = [];
  const vector = plan.kind === "other" ? "" : await numbers;
  tell({ is: "plan", plan, vector, model: vector ? MEANING.model : "" });
  return { plan, vector };
}

const numbered = (rows: number[], texts: Texts): [number, string][] => rows.map((row, i) => [i + 1, texts.of(row).slice(0, 300)]);
/** Numbers of the list that was given, each once. Everything else a model wrote does not exist */
export function rowsOf(said: unknown, rows: number[]): number[] {
  const list = Array.isArray(said) ? said : [];
  return [...new Set(list.filter((n) => Number.isInteger(n) && n >= 1 && n <= rows.length).map((n) => rows[n - 1] as number))];
}
const field = (x: unknown, name: string): unknown => (typeof x === "object" && x !== null ? (x as Record<string, unknown>)[name] : undefined);

/** Never fails because of a model: without one the order of our own search stays, and the page writes the sentence. Gives what went wrong, for the counts */
export async function choose(s: Setup, turn: Turn, c: ChooseCall, texts: Texts, tell: Tell): Promise<Failed | null> {
  let trouble: Failed | null = null, say: unknown = "";
  const attempt = async (at: "choose" | "check" | "host", q: Question, most: number): Promise<unknown> => {
    if (turn.left() <= 0 || trouble?.why === "limit") return null;
    tell({ is: "working", at });
    try {
      return await ask(s, turn, q, most);
    } catch (error) {
      trouble = error as Failed;
      return null;
    }
  };
  let order = c.songs;
  if (c.pick) {
    const list = numbered(c.songs, texts), said = await attempt("choose", choosing(c.wish, c.plan, list, s.alone, c.deep), TIMES.choose);
    const chosen = rowsOf(field(said, "songs"), c.songs);
    if (s.alone) say = field(said, "say");
    if (chosen.length) order = chosen;
    // A second look at songs of which our facts can't tell. It takes the place of the host only when somebody asked for more care
    const doubt = order.slice(0, FIVE).filter((row) => c.doubt.includes(row));
    if (!s.alone && chosen.length && doubt.length && (turn.left() >= 2 || c.deep)) {
      const out = rowsOf(field(await attempt("check", checking(c.plan, numbered(doubt, texts)), TIMES.check), "out"), doubt);
      order = order.filter((row) => !out.includes(row));
    }
    tell({ is: "order", songs: order, own: !chosen.length });
  }
  if (!s.alone || !c.pick) say = field(await attempt("host", hosting(c.plan, c.songs.length), TIMES.host), "say");
  // The page checks it once more, with the titles. Here it is stopped before it leaves the house
  tell({ is: "say", text: typeof say === "string" && maySay(say.trim(), c.plan.speech, c.wish, [], [c.plan.from, c.plan.to, FIVE]) ? say.trim() : "" });
  return trouble;
}
