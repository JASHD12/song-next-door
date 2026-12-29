// POST /api/event: one tap on a card. Section 8.1 of HANDOVER.md.
import type { Env } from "./env.ts";
import { learns, saveTrial, trialOf } from "./learn.ts";
import { isLike, isSong, isWhole, saveTap } from "./tap.ts";

const VERSION = /^[0-9a-f]{10}$/;
const KINDS = ["like", "skip", "clip", "open"];
const SOURCES = ["engine", "new", "popular"];

const word = (x: unknown, words: string[]): x is string => typeof x === "string" && words.includes(x);

const check = ({ kind, from, to, card, src, version }: Record<string, unknown>) =>
  word(kind, KINDS) && word(src, SOURCES) && isSong(from) && isSong(to) && isWhole(card, 5) && isLike(version, VERSION) ? { kind, from, to, card, src, version } : null;

type Event = NonNullable<ReturnType<typeof check>> & { sid: string };
const insert = (env: Env, e: Event, version = e.version) =>
  env.DB.prepare("INSERT OR IGNORE INTO events (sid, kind, from_id, to_id, card, src, version, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(e.sid, e.kind, e.from, e.to, e.card, e.src, version, Date.now());

/** With the switch LEARN also which engine chose the card: learn.ts */
const checkAll = (x: Record<string, unknown>) => {
  const event = check(x), trial = trialOf(x);
  return event && trial !== undefined ? { ...event, trial } : null;
};

export const saveEvent = (request: Request, env: Env): Promise<Response> => learns(env)
  ? saveTap(request, env, "event", checkAll, (e) => ({ run: () => saveTrial(env, e, (version) => insert(env, e, version)) }))
  : saveTap(request, env, "event", check, (e) => insert(env, e));
