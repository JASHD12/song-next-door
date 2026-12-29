// The adapter to Cloudflare's models. Only this file knows their names, prices and habits.
// Read on 25 December 2026: developers.cloudflare.com/workers-ai (pricing, limits, errors, JSON mode) and the types of the binding.
// The page about JSON mode does not name these four models, although they take `response_format`. So nothing here trusts the form of an
// answer: the prompt says it too, `objectIn` finds the object, and whoever asked checks every field. JSON does not stream.
import { MEANING } from "./packed.ts";

interface Model {
  id: string;
  /** Units for a million tokens in and out */
  in: number;
  out: number;
  /** What it needs besides the messages. think: "Search deeper" */
  more: (schema: object, think: boolean) => Record<string, unknown>;
  /** Stands behind the wish */
  after?: string;
  /** It thinks before every answer, and nobody can stop it */
  thinks?: true;
}
const named = (schema: object) => ({ response_format: { type: "json_schema", json_schema: { name: "answer", schema, strict: true } } });
const plain = (schema: object) => ({ response_format: { type: "json_schema", json_schema: schema } });

export const MODELS: Record<string, Model> = {
  qwen: { id: "@cf/qwen/qwen3-30b-a3b-fp8", in: 4625, out: 30475, more: plain, after: " /no_think" },
  gemma: { id: "@cf/google/gemma-4-26b-a4b-it", in: 9091, out: 27273, more: (s, think) => ({ ...named(s), chat_template_kwargs: { enable_thinking: think } }) },
  gptoss: { id: "@cf/openai/gpt-oss-20b", in: 18182, out: 27273, more: (s, think) => ({ ...named(s), reasoning_effort: think ? "medium" : "low" }), thinks: true },
  glm: { id: "@cf/zai-org/glm-4.7-flash", in: 5500, out: 36400, more: (s, think) => ({ ...named(s), chat_template_kwargs: { enable_thinking: think } }) },
};
const EMBED_PRICE = 154;

export interface Question {
  system: string;
  /** What the visitor and the song list say. Always JSON: a wish can't end its own quotation marks */
  data: unknown;
  schema: object;
  /** Tokens of the answer at most */
  most: number;
  think?: boolean;
}

export class Failed extends Error {
  readonly why: "limit" | "down" | "slow";
  constructor(why: "limit" | "down" | "slow") {
    super(why);
    this.why = why;
  }
}
/** Cloudflare's numbers for what went wrong. The text of the error is not passed on: it might hold words of the wish */
export function failure(error: unknown): Failed {
  if (error instanceof Failed) return error;
  const { name = "", message = "" } = error instanceof Error ? error : {};
  // Only at the beginning: further on an error may repeat the wish, and "limit" closes the day for everybody
  if (/^(\w+: )*(3036\b|you have used up your daily free allocation)/i.test(message)) return new Failed("limit");
  return new Failed(/\b(3007|3008)\b|time(d )?out/i.test(message) || name === "TimeoutError" || name === "AbortError" ? "slow" : "down");
}

/** A careful guess: a token has about 3.5 Latin letters, and about one of Hindi */
export function tokens(text: string): number {
  let n = 0;
  for (let i = 0; i < text.length; i++) n += text.charCodeAt(i) < 128 ? 0.29 : 1;
  return Math.ceil(n);
}
const THINKING = 600; // tokens more for a model that thinks first

const model = (key: string): Model => {
  const found = Object.hasOwn(MODELS, key) ? MODELS[key] : undefined;
  if (!found) throw new Error("no such model");
  return found;
};
const room = (q: Question, key: string) => q.most + (q.think || model(key).thinks ? THINKING : 0);
const words = (q: Question) => q.system + JSON.stringify(q.data);
/** The most units that a question can cost */
export const dearest = (key: string, q: Question): number => (tokens(words(q)) * model(key).in + room(q, key) * model(key).out) / 1e6;
export const embedPrice = (text: string): number => (tokens(MEANING.before + text) * EMBED_PRICE) / 1e6;

/** The first whole object in a text, whatever stands around it: thoughts, ``` or a greeting. null: there is none */
export function objectIn(text: string): unknown {
  const from = text.lastIndexOf("</think>");
  const rest = from < 0 ? text : text.slice(from + 8);
  for (let start = rest.indexOf("{"), tries = 0; start >= 0 && tries < 3; start = rest.indexOf("{", start + 1), tries++) {
    let deep = 0, quoted = false;
    for (let i = start; i < rest.length; i++) {
      const c = rest[i];
      if (quoted) { if (c === "\\") i++; else if (c === '"') quoted = false; continue; }
      if (c === '"') quoted = true;
      else if (c === "{") deep++;
      else if (c === "}" && --deep === 0) {
        try { return JSON.parse(rest.slice(start, i + 1)); } catch { break; }
      }
    }
  }
  return null;
}

type Reply = { response?: unknown; choices?: { message?: { content?: unknown } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } };

/** Asks a model. The answer is an object or null, and still has to be checked. */
export async function complete(ai: Ai, key: string, q: Question, signal: AbortSignal): Promise<{ value: unknown; units: number }> {
  const m = model(key), data = JSON.stringify(q.data);
  const input = {
    messages: [{ role: "system", content: q.system }, { role: "user", content: data + (q.think ? "" : (m.after ?? "")) }],
    max_tokens: room(q, key), temperature: 0.2, ...m.more(q.schema, q.think ?? false),
  };
  const reply = (await ai.run(m.id as string, input, { signal })) as Reply;
  const said = reply.choices?.[0]?.message?.content ?? reply.response;
  const value = typeof said === "string" ? objectIn(said) : (said ?? null);
  const { prompt_tokens: into, completion_tokens: out } = reply.usage ?? {};
  const units = ((into ?? tokens(words(q))) * m.in + (out ?? tokens(typeof said === "string" ? said : JSON.stringify(said ?? ""))) * m.out) / 1e6;
  return { value, units };
}

/** The wish as 256 numbers of 8 bits, base64. "" if the model gives something else */
export async function embed(ai: Ai, wish: string, signal: AbortSignal): Promise<string> {
  // Its page at Cloudflare (read on 29 December 2026) has this form. Their older models for meaning take `text` and give bare lists
  const { data } = (await ai.run(MEANING.model as string, { input: [MEANING.before + wish] }, { signal })) as { data?: { embedding?: number[] }[] };
  const v = data?.[0]?.embedding?.slice(0, MEANING.numbers) ?? [];
  if (v.length !== MEANING.numbers || !v.every(Number.isFinite)) return "";
  const top = Math.max(...v.map(Math.abs), 1e-12);
  return btoa(String.fromCharCode(...v.map((x) => Math.round((x / top) * 127) & 255)));
}

/** Speech to text. Read on 29 December 2026: developers.cloudflare.com/workers-ai/models/whisper-large-v3-turbo and its schema. The sound goes along as base64 */
const HEARS = "@cf/openai/whisper-large-v3-turbo";
function base64(body: ArrayBuffer): string {
  const bytes = new Uint8Array(body), PART = 0x6000; // three bytes make four letters, so a part has to be a multiple of three
  let out = "";
  for (let at = 0; at < bytes.length; at += PART) out += btoa(String.fromCharCode(...bytes.subarray(at, at + PART)));
  return out;
}
/**
 * What somebody said, or "". It is a visitor's text like any other: whoever asked cleans it, and it never stands in a prompt as an order.
 * No language is named: the model finds it out. vad_filter: what is no speech is left out, because the model hears words in noise.
 */
export async function transcribe(ai: Ai, sound: ArrayBuffer, signal: AbortSignal): Promise<string> {
  const reply = (await ai.run(HEARS as string, { audio: base64(sound), task: "transcribe", vad_filter: true, condition_on_previous_text: false }, { signal })) as { text?: unknown };
  return typeof reply?.text === "string" ? reply.text : "";
}
