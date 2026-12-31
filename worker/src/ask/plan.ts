// The agents. `understand` is the orchestrator's half: from a wish to a plan. `choose` holds searcher and host. What they say is checked by code: site/src/ask/check.ts and say.ts.
// The interviewer needs no model and runs in the browser: site/src/ask/question.ts. So does the search itself: site/src/ask/tools.ts.
import { type ChooseCall, cleanPlan, FIVE, type Line, type Plan, type PlanCall } from "../../../site/src/ask/shapes.ts";
import { maySay } from "../../../site/src/ask/say.ts";
import type { Turn } from "./budget.ts";
import { CARE_AFTER, CARE_MOST, careCost, needsHelp } from "./care.ts";
import type { Understood } from "./kept.ts";
import { complete, dearest, embed, embedPrice, type Failed, failure, type Question } from "./models.ts";
import { choosing, hosting, planning, stepsOf } from "./prompts.ts";
import { MEANING, type Texts } from "./packed.ts";

export interface Setup { ai: Ai; model: string; /** one agent instead of several */ alone: boolean; meaning: boolean; /** steps for the music graph too: another prompt than the measured one */ graph: boolean; /** the second look for people in danger. */ care: boolean }
type Tell = (line: Line) => void;

// Milliseconds for each agent, for the plan with its second try. MOST_MS in shapes.ts ends the whole turn, whatever is left of these
export const TIMES = { plan: 9000, embed: 4000, choose: 8000, host: 4000 };
/**
 * No plan after so long: the same question goes out a second time. Most plans come in 2 seconds, but a few calls just hang: in the first try at Cloudflare
 * 4 of 40 took longer than this, and two of those were not back after 9 seconds. In the contest 5 of 340 did, and the same two wishes took 1.3 to 2.5 seconds
 */
export const AGAIN = 4000;

/**
 * The numbers of a wish are asked for a second time after so long, and the first answer counts. In the safety test 6 of 23 wishes got none within 4 seconds,
 * in the second try 1 of 36. Such a call costs next to nothing. With the real service this second call has not been tried yet
 */
const NUMBERS_AGAIN = 1500;
async function numbersOf(s: Setup, wish: string, signal: AbortSignal): Promise<{ value: string; units: number }> {
  const enough = new AbortController(), either = AbortSignal.any([signal, enough.signal]), one = () => embed(s.ai, wish, either);
  let timer: ReturnType<typeof setTimeout> | null = null, sent = 1;
  try {
    const first = one(), early = await Promise.race([first, new Promise<null>((done) => { timer = setTimeout(() => done(null), NUMBERS_AGAIN); })]);
    if (early === null) sent++;
    return { value: early ?? await Promise.any([first, one()]).catch((all: AggregateError) => { throw all.errors[0]; }), units: sent * embedPrice(wish) };
  } finally {
    clearTimeout(timer);
    enough.abort();
  }
}

const ask = (s: Setup, turn: Turn, q: Question, most: number, drop?: AbortSignal): Promise<unknown> => turn.call(most, dearest(s.model, q), (signal) => complete(s.ai, s.model, q, signal), drop);

/** The most that each request can cost, for the day's account */
export function planCost(s: Setup, c: Pick<PlanCall, "wish" | "before" | "meant">): number {
  return (s.care && !c.meant ? 2 * careCost(c.wish) : 0) + 2 * dearest(s.model, planning(c.wish, c.before, s.graph)) + (s.meaning ? 2 * embedPrice(c.wish) : 0);
}
export function chooseCost(s: Setup, c: ChooseCall, texts: Texts): number {
  const list = numbered(c.songs, texts);
  return (c.pick ? dearest(s.model, choosing(c.wish, c.plan, list, s.alone, c.deep)) : 0) + dearest(s.model, hosting(c.plan, c.songs.length));
}

/** The plan, with a second call if the first one brings no plan or takes long. Never a third: `planCost` sets aside two. null: no answer was a plan */
async function readWish(s: Setup, turn: Turn, q: Question, drop: AbortSignal): Promise<Plan | null> {
  const enough = new AbortController(), either = AbortSignal.any([enough.signal, drop]);
  const once = async () => { const said = await ask(s, turn, q, TIMES.plan - turn.took(), either); return cleanPlan(s.graph ? stepsOf(said) : said); };
  const first = once(), late = AbortSignal.timeout(AGAIN);
  const early = await Promise.race([first, new Promise<"late">((done) => { late.addEventListener("abort", () => done("late"), { once: true }); })]);
  if (early !== "late") return early ?? once();
  const both = [first, once()].map((p) => p.then((plan) => plan ?? Promise.reject(new Error("no plan"))));
  try {
    return await Promise.any(both);
  } catch (error) {
    const all = (error as AggregateError).errors.map(failure);
    throw all.find(({ why }) => why === "limit") ?? all[0];
  } finally {
    // The slower one is stopped, and has been counted before anybody adds up
    enough.abort();
    await Promise.allSettled(both);
  }
}

/**
 * Three calls at once: the plan, the wish as numbers, and the question if somebody may need help. The plan waits for the answer to that question, but not for ever:
 * CARE_AFTER in care.ts. After that it goes, and the question stays open until its answer comes. null: yes, the card, and nothing of this may be kept
 */
export async function understand(s: Setup, turn: Turn, c: PlanCall, tell: Tell): Promise<Pick<Understood, "plan" | "vector" | "care"> | null> {
  tell({ is: "working", at: "plan" });
  const enough = new AbortController(), plans = readPlan(s, turn, c, enough.signal), done = plans.then(() => {}, () => {});
  const send = (got: Pick<Understood, "plan" | "vector">) => { tell({ is: "plan", plan: got.plan, vector: got.vector, model: got.vector ? MEANING.model : "" }); return got; };
  if (!s.care || c.meant) return send(await plans);

  const asked = needsHelp(s.ai, turn, c.wish, enough.signal);
  let timer: ReturnType<typeof setTimeout> | null = null;
  const patience = done.then(() => new Promise<"late">((over) => { timer = setTimeout(() => over("late"), Math.max(0, Math.min(CARE_AFTER, CARE_MOST - turn.took()))); }));
  const soon = await Promise.race([asked, patience]);
  clearTimeout(timer);
  if (soon === true) {
    tell({ is: "care" });
    enough.abort();
    await done; // stopped, and counted before anybody adds up
    return null;
  }
  if (soon === null) tell({ is: "unheard" });
  if (soon !== "late") {
    const got = send(await plans);
    return soon === false ? { ...got, care: false } : got;
  }
  console.error("ask: care:", "late");
  const got = await plans.catch(async (error: unknown) => {
    // Nothing to show meanwhile, so nobody waits any longer
    tell({ is: "unheard" });
    enough.abort();
    await asked;
    throw error;
  });
  send(got);
  tell({ is: "open", calls: turn.calls, units: turn.units });
  const help = await asked;
  if (help !== false) tell({ is: help ? "care" : "unheard" });
  return help ? null : { ...got, ...(help === false ? { care: false as const } : {}) };
}

/** The plan, and the wish as numbers. Without numbers the search goes on without them, and only the log knows */
async function readPlan(s: Setup, turn: Turn, c: PlanCall, drop: AbortSignal): Promise<Pick<Understood, "plan" | "vector">> {
  const numbers = s.meaning
    ? turn.call(TIMES.embed, 2 * embedPrice(c.wish), (signal) => numbersOf(s, c.wish, signal), drop).catch((error) => { if (!drop.aborted) console.error("ask: meaning:", failure(error).why); return ""; })
    : Promise.resolve("");
  const plan = await readWish(s, turn, planning(c.wish, c.before, s.graph), drop);
  if (!plan) throw new Error("no plan");
  if (!s.graph) plan.steps = [];
  delete plan.voice; // the form has no such field: the page reads it by a rule of its own
  const vector = plan.kind === "other" ? "" : await numbers;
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
  /** null: no call is left for it */
  const attempt = (q: Question, most: number): Promise<unknown> | null => (turn.left() <= 0 ? null : ask(s, turn, q, most).catch((error: Failed) => {
    if (trouble?.why !== "limit") trouble = error;
    return null;
  }));
  // Both at the same time, because the sentence does not need to know which songs were chosen. The choice comes first: it gets the last call that is left
  const choice = c.pick ? attempt(choosing(c.wish, c.plan, numbered(c.songs, texts), s.alone, c.deep), TIMES.choose) : null;
  const sentence = !s.alone || !c.pick ? attempt(hosting(c.plan, c.songs.length), TIMES.host) : null;
  let order = c.songs;
  if (c.pick) {
    if (choice) tell({ is: "working", at: "choose" });
    const said = await choice;
    const chosen = rowsOf(field(said, "songs"), c.songs);
    if (s.alone) say = field(said, "say");
    if (chosen.length) order = chosen;
    tell({ is: "order", songs: order, own: !chosen.length });
  }
  if (sentence) {
    tell({ is: "working", at: "host" });
    say = field(await sentence, "say");
  }
  // The page checks it once more, with the titles. Here it is stopped before it leaves the house
  tell({ is: "say", text: typeof say === "string" && maySay(say.trim(), c.plan.speech, c.wish, [], [c.plan.from, c.plan.to, FIVE]) ? say.trim() : "" });
  return trouble;
}
