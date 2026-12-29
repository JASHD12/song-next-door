// What every tap that the page sends has to pass. The order of the checks is part of the contract: sections 8.1 and 8.5 of HANDOVER.md.
import { readBody } from "./body.ts";
import type { Env } from "./env.ts";
import { empty, json } from "./reply.ts";

const MOST_BYTES = 1024;
/** The number of a page load */
export const SID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** An Apple song number */
export const isSong = (x: unknown): x is number => isWhole(x, 999_999_999_999);
export const isWhole = (x: unknown, most: number): x is number => Number.isInteger(x) && (x as number) >= 1 && (x as number) <= most;
export const isLike = (x: unknown, form: RegExp): x is string => typeof x === "string" && form.test(x);

/** Reads the body as a JSON object with the number of a page load, or null. `check` says if the rest is right. Fields we do not know are left out. */
function readTap<T>(body: ArrayBuffer, check: (x: Record<string, unknown>) => T | null): (T & { sid: string }) | null {
  let x: Record<string, unknown> | null;
  try {
    x = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body));
  } catch {
    return null;
  }
  if (typeof x !== "object" || x === null || !isLike(x["sid"], SID)) return null;
  const rest = check(x);
  return rest && { ...rest, sid: x["sid"] };
}

/** Who counts as one address. An IPv6 home has all addresses that share the first four of the eight parts, so only those count */
export function homeOf(address: string): string {
  if (!address.includes(":")) return address;
  const [left = [], right = []] = address.split("::").map((half) => half.split(":").filter(Boolean));
  return [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right].slice(0, 4).join(":");
}

/** Checks a tap and saves it. `name` is for the log and for the answer to a wrong body. */
export async function saveTap<T>(request: Request, env: Env, name: string, check: (x: Record<string, unknown>) => T | null, save: (tap: T & { sid: string }) => { run(): Promise<unknown> }): Promise<Response> {
  const origin = request.headers.get("origin");
  if (origin !== null && origin !== new URL(request.url).origin) return json({ error: "origin" }, 403);
  // The address is only the key of a counter that forgets it after a minute. We never store or log it.
  const address = request.headers.get("cf-connecting-ip") ?? "none";
  if (!(await env.PER_ADDRESS.limit({ key: homeOf(address) })).success) return json({ error: "busy" }, 429);
  const body = await readBody(request, MOST_BYTES);
  if (typeof body === "number") return json({ error: "size" }, body);
  const tap = readTap(body, check);
  if (!tap) return json({ error: `bad_${name}` }, 400);
  if (!(await env.PER_TAB.limit({ key: tap.sid })).success) return json({ error: "busy" }, 429);
  try {
    await save(tap).run();
  } catch (error) {
    console.error(`${name} not saved:`, error instanceof Error ? error.message : "unknown reason");
    return json({ error: "later" }, 503);
  }
  return empty();
}
