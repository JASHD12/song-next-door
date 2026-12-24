// POST /api/event: one tap on a card. Section 8.1 of HANDOVER.md.
import type { Env } from "./env.ts";
import { isLike, isSong, isWhole, saveTap } from "./tap.ts";

const VERSION = /^[0-9a-f]{10}$/;
const KINDS = ["like", "skip", "clip", "open"];
const SOURCES = ["engine", "new", "popular"];

const word = (x: unknown, words: string[]): x is string => typeof x === "string" && words.includes(x);

const check = ({ kind, from, to, card, src, version }: Record<string, unknown>) =>
  word(kind, KINDS) && word(src, SOURCES) && isSong(from) && isSong(to) && isWhole(card, 5) && isLike(version, VERSION) ? { kind, from, to, card, src, version } : null;

export const saveEvent = (request: Request, env: Env): Promise<Response> => saveTap(request, env, "event", check, (e) =>
  env.DB.prepare("INSERT OR IGNORE INTO events (sid, kind, from_id, to_id, card, src, version, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(e.sid, e.kind, e.from, e.to, e.card, e.src, e.version, Date.now()));
