// The beginning of a conversation, without the search behind it
import { EMPTY } from "./shapes.ts";
import type { Talk } from "./turn.ts";

export const START: Omit<Talk, "wish" | "plan"> = { near: [], hidden: [], asked: [], vague: false, vector: null };
/** An empty plan, for a conversation that begins with a question instead of a wish */
export const begin = (): Talk => ({ ...START, wish: "", plan: { ...EMPTY, kind: "unclear" }, vague: true });
