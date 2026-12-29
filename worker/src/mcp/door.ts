// What a call of another program has to pass, on /mcp and on /a2a: the same checks in the same order as a tap (tap.ts).
import { readBody } from "../body.ts";
import type { Env } from "../env.ts";
import { homeOf } from "../tap.ts";
import { dayIsFull } from "./day.ts";

const MOST_BYTES = 8192;

export type Id = string | number;
export interface Call { id?: Id; method: string; params: Record<string, unknown> }
export const isObject = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

export const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) => Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });
/** An error of JSON-RPC. id: only if the call had one that can be read */
export const refuse = (status: number, code: number, message: string, id?: Id, data?: unknown, headers?: Record<string, string>) =>
  reply({ jsonrpc: "2.0", ...(id !== undefined && { id }), error: { code, message, ...(data !== undefined && { data }) } }, status, headers);

/** The call, or the answer that turns it away. Nobody's address, words or numbers are stored or logged, only how many calls the day had */
export async function knock(request: Request, env: Env): Promise<Call | Response> {
  if (request.method !== "POST") return refuse(405, -32600, "Only POST", undefined, undefined, { allow: "POST" });
  // Programs send no Origin. A page of somebody else's does, and must not use its visitors' browsers for this
  const from = request.headers.get("origin");
  if (from !== null && from !== new URL(request.url).origin) return refuse(403, -32600, "Not from other websites");
  // The first limit is the one that all calls of this address share, the second is only for programs: 60 calls a minute.
  // The codes are the HTTP status, because the protocol wants own codes outside of -32768 to -32000
  const home = homeOf(request.headers.get("cf-connecting-ip") ?? "none");
  for (const [limit, key] of [[env.PER_ADDRESS, home], [env.PER_TAB, `program ${home}`]] as const) {
    if (!(await limit.limit({ key })).success) return refuse(429, 429, "Too many calls. Try again in a minute", undefined, undefined, { "retry-after": "60" });
  }
  const full = await dayIsFull(env);
  if (full) return full;
  if (!/^application\/json\s*(;|$)/i.test(request.headers.get("content-type") ?? "")) return refuse(415, -32600, "Content-Type must be application/json");
  const body = await readBody(request, MOST_BYTES);
  if (typeof body === "number") return refuse(body, -32600, body === 411 ? "Content-Length is missing" : `At most ${MOST_BYTES} bytes`);
  let x: unknown;
  try { x = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body)); } catch { return refuse(400, -32700, "This is no JSON"); }
  if (!isObject(x)) return refuse(400, -32600, "One JSON-RPC call at a time");
  const { id, method, params } = x;
  const known = typeof id === "string" || (typeof id === "number" && Number.isFinite(id)) ? id : undefined;
  if (x["jsonrpc"] !== "2.0" || typeof method !== "string" || ("id" in x && known === undefined) || (params !== undefined && !isObject(params))) return refuse(400, -32600, "This is no call of JSON-RPC 2.0", known);
  return { ...(known !== undefined && { id: known }), method, params: params ?? {} };
}

/** A file is missing, or another fault of ours. Only its kind is logged: no word of the question */
export function broke(error: unknown): string {
  console.error("programs:", error instanceof Error ? (/^file: \w+$/.test(error.message) ? error.message : error.name) : "unknown reason");
  return "This does not work right now. Try again later";
}
