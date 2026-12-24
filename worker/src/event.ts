// POST /api/event: one tap on a card. Section 8.1 of HANDOVER.md. The order of the checks is part of the contract.
import { readBody } from "./body.ts";
import type { Env } from "./env.ts";
import { empty, json } from "./reply.ts";

const MOST_BYTES = 1024;
const SID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const VERSION = /^[0-9a-f]{10}$/;
const KINDS = ["like", "skip", "clip", "open"];
const SOURCES = ["engine", "new", "popular"];

interface Event { sid: string; kind: string; from: number; to: number; card: number; src: string; version: string }

const whole = (x: unknown, most: number): x is number => Number.isInteger(x) && (x as number) >= 1 && (x as number) <= most;
const word = (x: unknown, words: string[]) => typeof x === "string" && words.includes(x);
const like = (x: unknown, form: RegExp) => typeof x === "string" && form.test(x);

/** The event in a body, or null. Fields we do not know are left out. */
export function readEvent(body: ArrayBuffer): Event | null {
  let x: Record<string, unknown> | null;
  try {
    x = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body));
  } catch {
    return null;
  }
  if (typeof x !== "object" || x === null) return null;
  const { sid, kind, from, to, card, src, version } = x;
  const good = like(sid, SID) && word(kind, KINDS) && word(src, SOURCES) && whole(from, 999_999_999_999) && whole(to, 999_999_999_999)
    && whole(card, 5) && like(version, VERSION);
  return good ? { sid, kind, from, to, card, src, version } as Event : null;
}

/** Who counts as one address. An IPv6 home has all addresses that share the first four of the eight parts, so only those count */
export function homeOf(address: string): string {
  if (!address.includes(":")) return address;
  const [left = [], right = []] = address.split("::").map((half) => half.split(":").filter(Boolean));
  return [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right].slice(0, 4).join(":");
}

export async function saveEvent(request: Request, env: Env): Promise<Response> {
  const origin = request.headers.get("origin");
  if (origin !== null && origin !== new URL(request.url).origin) return json({ error: "origin" }, 403);
  // The address is only the key of a counter that forgets it after a minute. We never store or log it.
  const address = request.headers.get("cf-connecting-ip") ?? "none";
  if (!(await env.PER_ADDRESS.limit({ key: homeOf(address) })).success) return json({ error: "busy" }, 429);
  const body = await readBody(request, MOST_BYTES);
  if (typeof body === "number") return json({ error: "size" }, body);
  const e = readEvent(body);
  if (!e) return json({ error: "bad_event" }, 400);
  if (!(await env.PER_TAB.limit({ key: e.sid })).success) return json({ error: "busy" }, 429);
  try {
    await env.DB.prepare("INSERT OR IGNORE INTO events (sid, kind, from_id, to_id, card, src, version, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(e.sid, e.kind, e.from, e.to, e.card, e.src, e.version, Date.now()).run();
  } catch (error) {
    console.error("event not saved:", error instanceof Error ? error.message : "unknown reason");
    return json({ error: "later" }, 503);
  }
  return empty();
}
