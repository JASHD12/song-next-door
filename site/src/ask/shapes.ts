// "Ask for a song": what the browser and our server say to each other, and the plan that both understand.
// Whatever comes from a model or from the other side goes through `cleanPlan` or `readCall`. docs/AI.md explains the whole.
import { fold } from "../fold.ts";

/** The number of the notice that the visitor accepted before the first question. New words in the notice: a new number. Our server refuses other ones. */
export const NOTICE = 1;
/** The notice with the part about the microphone, where that is on. It holds all of the other one too, so a typed wish may come with either yes */
export const MIC_NOTICE = 2;
export const MOST_WISH = 300; // letters of a wish
export const MOST_SONGS = 40; // songs that the server hands to a model
export const MOST_CALLS = 5; // calls of models for one turn, both requests together
export const MOST_MS = 15_000; // time for one turn, both requests together: nobody waits longer than this
export const FIVE = 5;

/** The moods that passed their test: ask/<version>/moods.json. A test compares them. */
export const MOODS = ["romantic", "sad", "heartbreak", "happy", "calm", "inspiring", "funny", "party", "wedding", "rain", "devotional", "patriotic", "family", "travel", "sufi", "ghazal", "classical", "rap"] as const;
/** The languages of songs.json, "wo" is international */
export const LANGUAGES = ["hi", "ta", "pa", "te", "ml", "ur", "bn", "kn", "hr", "mr", "en", "bh", "gu", "as", "ra", "or", "wo"] as const;
export const SAME = ["film", "singer", "composer", "year"] as const;
export const SPEECHES = ["en", "hi", "hinglish"] as const;
export type Speech = (typeof SPEECHES)[number];
export type Same = (typeof SAME)[number];
export const VOICES = ["woman", "man"] as const;
export type Voice = (typeof VOICES)[number];

/** One typed step for the music graph: engine/assistant/graph/steps.py. The tool itself refuses what it does not know. */
export type Step = Record<string, string | number | boolean>;

/** What a wish asks for. Names are only words: `names.ts` looks for them in our list. */
export interface Plan {
  /** unclear: nothing to go by. other: not a wish for songs, also lyrics, downloads and orders */
  kind: "songs" | "unclear" | "other";
  speech: Speech;
  languages: string[];
  notLanguages: string[];
  /** 0: open */
  from: number;
  to: number;
  moods: string[];
  /** All of them sing on it */
  singers: string[];
  notSingers: string[];
  composers: string[];
  films: string[];
  notFilms: string[];
  /** A song to start from, and who sings it or its film, if the wish says so */
  like: string;
  by: string;
  /** What the songs must share with it. Empty: only its kind */
  same: Same[];
  /** The very song that is wanted */
  title: string;
  known: "" | "well" | "less";
  /** Nothing explicit */
  clean: boolean;
  /** No remix, lofi or cover */
  original: boolean;
  /** Words to look for in titles, in Latin letters */
  words: string;
  /** Is it about a feeling or a moment? Then our facts do not decide alone, and a model reads the list */
  taste: boolean;
  steps: Step[];
  /** Everybody on it sings with this voice. Read by our own rule (voice.ts) or tapped, never by the model */
  voice?: Voice;
}

export const EMPTY: Plan = {
  kind: "songs", speech: "en", languages: [], notLanguages: [], from: 0, to: 0, moods: [], singers: [], notSingers: [], composers: [], films: [], notFilms: [],
  like: "", by: "", same: [], title: "", known: "", clean: false, original: false, words: "", taste: false, steps: [],
};

/** A model that says "not Kishore Kumar" sometimes writes him down as wanted too. The "not" counts, for languages as well */
const without = (wanted: string[], not: string[]): string[] => { const out = new Set(not.map(fold)); return wanted.filter((n) => !out.has(fold(n))); };
const FIRST_YEAR = 1900, LAST_YEAR = 2100;
const NAMES = 4; // of one kind in a wish
const LONG = 80; // letters of a name

/** Letters that nobody sees can carry orders for a model, or stand between two others. Only the two joiners that Hindi and pictures are written with stay, one at a time and between letters */
const unseen = (text: string): string => text.replace(/\p{Default_Ignorable_Code_Point}+/gu, (all, at: number) => {
  const joiner = /[\u200c\u200d]/.exec(all)?.[0], sign = /\ufe0f/.exec(all)?.[0] ?? "";
  return sign + (joiner && at > 0 && /^[^\s]/u.test(text.slice(at + all.length)) && !/\s/.test(text.charAt(at - 1)) ? joiner : "");
});
/** One line of plain text without control letters, or "". Direction marks go too: they can turn a line around. */
export const line = (x: unknown, most = LONG): string =>
  typeof x === "string" ? Array.from(unseen(x.replace(/[\p{Cc}\p{Zl}\p{Zp}\u202a-\u202e\u2066-\u2069<>{}]+/gu, " ")).replace(/\s+/g, " ").trim()).slice(0, most).join("").trim() : "";
const many = (x: unknown): unknown[] => (Array.isArray(x) ? x : typeof x === "string" && x ? [x] : []);
const names = (x: unknown): string[] => [...new Set(many(x).map((n) => line(n)).filter(Boolean))].slice(0, NAMES);
const some = <T extends string>(x: unknown, of: readonly T[]): T[] => of.filter((w) => many(x).includes(w));
const one = <T extends string>(x: unknown, of: readonly T[], otherwise: T): T => of.find((w) => w === x) ?? otherwise;
const year = (x: unknown): number => (Number.isInteger(x) && (x as number) >= FIRST_YEAR && (x as number) <= LAST_YEAR ? (x as number) : 0);
const isObject = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

function steps(x: unknown): Step[] {
  const out: Step[] = [];
  for (const s of many(x).slice(0, 8)) {
    if (!isObject(s)) return [];
    const step: Step = {};
    for (const [k, v] of Object.entries(s).slice(0, 4)) {
      if (typeof v === "string") step[line(k, 12)] = line(v, 120);
      else if (typeof v === "boolean" || Number.isInteger(v)) step[line(k, 12)] = v as boolean | number;
    }
    out.push(step);
  }
  return out;
}

/** Reads a plan field by field. What is wrong is left out, the rest stays. null: no object at all. */
export function cleanPlan(x: unknown): Plan | null {
  if (!isObject(x)) return null;
  let from = year(x["from"]), to = year(x["to"]);
  if (from && to && from > to) [from, to] = [to, from];
  const like = line(x["like"]), notLanguages = some(x["notLanguages"], LANGUAGES);
  const notSingers = names(x["notSingers"]), notFilms = names(x["notFilms"]);
  const plan: Plan = {
    kind: one(x["kind"], ["songs", "unclear", "other"], "songs"), speech: one(x["speech"], SPEECHES, "en"),
    languages: some(x["languages"], LANGUAGES).filter((l) => !notLanguages.includes(l)), notLanguages, from, to, moods: some(x["moods"], MOODS),
    singers: without(names(x["singers"]), notSingers), notSingers, composers: names(x["composers"]), films: without(names(x["films"]), notFilms), notFilms,
    like, by: line(x["by"]), same: like ? some(x["same"], SAME) : [], title: line(x["title"]),
    known: one(x["known"], ["", "well", "less"], ""), clean: x["clean"] === true, original: x["original"] === true,
    words: line(x["words"]), taste: x["taste"] === true, steps: steps(x["steps"]),
  };
  const voice = one(x["voice"], ["", ...VOICES], "");
  if (voice) plan.voice = voice;
  // A model that says "songs" without a single hint has understood nothing, and one that says "unclear" with a hint has.
  if (plan.kind !== "other") plan.kind = empty(plan) ? "unclear" : "songs";
  return plan;
}

/** Nothing in it that could choose a song */
export const empty = (p: Plan): boolean =>
  ![p.languages, p.notLanguages, p.moods, p.singers, p.notSingers, p.composers, p.films, p.notFilms, p.steps].some((l) => l.length) && !(p.from || p.to || p.like || p.title || p.known || p.clean || p.original || p.words || p.voice);

// ---- The requests. POST /api/ask, JSON

interface Common {
  /** NOTICE */
  agreed: number;
  /** The random number of this page load, as for the taps */
  sid: string;
  /** Version of songs.json */
  version: string;
  /** The rule of danger.ts was wrong about this wish: the visitor tapped "I meant a song" */
  meant?: true;
}
/** 1. What does the wish ask for? before: the plan so far, if this is a further wish such as "but older" */
export interface PlanCall extends Common { step: "plan"; wish: string; before?: Plan }
/** 2. Which of these songs fit best, and a sentence about them. Rows of songs.json, best first */
export interface ChooseCall extends Common {
  step: "choose";
  wish: string;
  plan: Plan;
  songs: number[];
  /** false: our facts have decided, only the sentence is wanted */
  pick: boolean;
  /** "Search deeper" */
  deep: boolean;
  /** What request 1 of this turn has used */
  used: { calls: number; ms: number };
}
export type Call = PlanCall | ChooseCall;

const SID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/, VERSION = /^[0-9a-f]{10}$/;
const LAST_ROW = 100_000;
const rows = (x: unknown): number[] | null =>
  Array.isArray(x) && x.length <= MOST_SONGS && x.every((r) => Number.isInteger(r) && r >= 0 && r <= LAST_ROW) && new Set(x).size === x.length ? (x as number[]) : null;
const between = (x: unknown, most: number): number => (typeof x === "number" && x >= 0 ? Math.min(Math.floor(x), most) : 0);

/** For the server: a request, or null if anything is wrong with it. The notice is checked apart, because it has an answer of its own. */
export function readCall(x: unknown): Call | null {
  if (!isObject(x)) return null;
  const { sid, version, agreed, wish } = x;
  if (typeof sid !== "string" || !SID.test(sid) || typeof version !== "string" || !VERSION.test(version) || typeof wish !== "string") return null;
  if (Array.from(wish).length > MOST_WISH) return null;
  const common = { agreed: agreed === NOTICE ? NOTICE : 0, sid, version, wish: line(wish, MOST_WISH), ...(x["meant"] === true ? { meant: true as const } : {}) };
  if (x["step"] === "plan") {
    const before = x["before"] === undefined ? undefined : cleanPlan(x["before"]);
    if (!common.wish || before === null) return null;
    return { ...common, step: "plan", ...(before ? { before } : {}) };
  }
  if (x["step"] !== "choose") return null;
  const plan = cleanPlan(x["plan"]), songs = rows(x["songs"]), used = x["used"];
  if (!plan || !songs?.length || !isObject(used)) return null;
  return { ...common, step: "choose", plan, songs, pick: x["pick"] === true, deep: x["deep"] === true, used: { calls: between(used["calls"], MOST_CALLS), ms: between(used["ms"], MOST_MS) } };
}

// ---- The answers. One JSON object a line, in this order. A line that a reader does not know is skipped

/** limit: no units are left for now. busy: too much at the same moment. down: the model fails. slow: the time is over */
export type Trouble = "limit" | "busy" | "down" | "slow";
export type Line =
  /** What our server is doing now, for the visitor */
  | { is: "working"; at: "plan" | "choose" | "host" }
  /** vector: 256 numbers of 8 bits as base64, "" without the search by meaning. model: who made it */
  | { is: "plan"; plan: Plan; vector: string; model: string }
  /** Rows out of the list that was sent, best first. Never others */
  | { is: "order"; songs: number[]; /** the model could not be asked, this is the order that came */ own: boolean }
  /** One or two sentences, checked, with {who}, {film} and {like} to be filled in by the page. "": the page writes its own */
  | { is: "say"; text: string }
  /** Before "end", and no plan with it: the wish sounds as if somebody were in danger. The rule says so, or the question of worker/src/ask/care.ts. The page shows the card of care.ts */
  | { is: "care" }
  /** Only after "working": nobody could say whether somebody may need help. The page shows one quiet line that leads to the card */
  | { is: "unheard" }
  /** After the plan: that question is still open. The page goes on with what was used so far, and "care", "unheard" or nothing follows before "end" */
  | { is: "open"; calls: number; units: number }
  /** Only at the test copy, for tools/ask/care-try.ts. null: no answer that can be read */
  | { is: "tried"; care: boolean | null }
  | { is: "trouble"; why: Trouble; /** milliseconds since 1970 when it may be tried again, 0: now */ again: number }
  /** Always last. Whether the plan was a kept one stays on the server: it would tell that somebody has typed just this wish */
  | { is: "end"; calls: number; ms: number; units: number };

/** The lines of an answer, one by one, however the network has cut them */
export async function* linesOf(body: ReadableStream<Uint8Array>): AsyncGenerator<Line> {
  const reader = body.getReader(), decoder = new TextDecoder();
  let left = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      left += decoder.decode(value, { stream: !done });
      const parts = left.split("\n");
      left = done ? "" : (parts.pop() ?? "");
      for (const part of parts) if (part.trim()) yield JSON.parse(part) as Line;
      if (done) return;
    }
  } finally {
    await reader.cancel().catch(() => {}); // whoever stops reading stops the server's work too
  }
}
