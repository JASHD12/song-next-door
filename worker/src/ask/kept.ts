// Keeps what a model understood from a wish, for the next visitor who types the same. No words of visitors are stored:
// the line is found by a keyed hash of the wish, and it can only be read by somebody who has the wish. The key is made by the server,
// lives six days and is then deleted with its lines. Only wishes that stand for themselves come here, no further ones such as "but older".
import type { Plan } from "../../../site/src/ask/shapes.ts";
import type { Env } from "../env.ts";

// Six days, not seven: the daily job deletes up to 22 hours later, and Privacy promises "two weeks at most". The other week is Cloudflare's: with Time Travel a D1 database can be put back by 7 days on the free plan, and nobody can turn that off
const WEEK = 6 * 86_400_000;
/** A new number when a wish is read in another way here: then nobody finds the older lines, and they go with their week. 2: marks inside a wish count. 3: the answer of care.ts lies beside the plan */
const FORM = 3;
const MOST = 5000; // lines a week
const weekOf = (now: number) => Math.floor(now / WEEK);
const base64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...(b instanceof Uint8Array ? b : new Uint8Array(b))));
const bytes = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

/** calls and units: what it cost when a model worked it out */
/** care: false if the question of care.ts was asked and answered no. A yes is never kept, nor a wish that got no answer */
export interface Understood { plan: Plan; vector: string; calls: number; units: number; care?: false }
/** Where a wish belongs, and the key to its line */
export interface Place { week: number; id: string; key: CryptoKey }

let known: { week: number; key: CryptoKey } | null = null;

async function secret(env: Env, week: number): Promise<CryptoKey> {
  if (known?.week === week) return known.key;
  const read = () => env.DB.prepare("SELECT key FROM ask_keys WHERE week = ?").bind(week).first<string>("key");
  let text = await read();
  if (!text) {
    await env.DB.prepare("INSERT OR IGNORE INTO ask_keys (week, key) VALUES (?, ?)").bind(week, base64(crypto.getRandomValues(new Uint8Array(32)))).run();
    text = (await read()) ?? ""; // perhaps another visitor's request was faster
  }
  const key = await crypto.subtle.importKey("raw", bytes(text), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  known = { week, key };
  return key;
}

/** settings: everything else that changes the answer, such as model, version of the songs and of the prompt */
export async function placeOf(env: Env, wish: string, settings: string, now: number): Promise<Place> {
  const week = weekOf(now), key = await secret(env, week);
  // Only at the end: "No! Sad songs!" wants sad songs, and "no sad songs" wants none
  const same = wish.normalize("NFC").toLowerCase().replace(/\s+/g, " ").replace(/[\s.,!?।…]+$/, "").trim();
  const hash = (what: string) => crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${what}${FORM}\n${settings}\n${same}`));
  const [id, lock] = await Promise.all([hash("id"), hash("lock")]);
  return { week, id: base64(id), key: await crypto.subtle.importKey("raw", lock, "AES-GCM", false, ["encrypt", "decrypt"]) };
}

export async function recall(env: Env, { id, key }: Place): Promise<Understood | null> {
  const body = await env.DB.prepare("SELECT body FROM ask_plans WHERE id = ?").bind(id).first<string>("body");
  if (!body) return null;
  const all = bytes(body);
  const text = await crypto.subtle.decrypt({ name: "AES-GCM", iv: all.subarray(0, 12) }, key, all.subarray(12));
  return JSON.parse(new TextDecoder().decode(text)) as Understood;
}

export async function keep(env: Env, { week, id, key }: Place, what: Understood): Promise<void> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const text = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(what))));
  const all = new Uint8Array(12 + text.length);
  all.set(iv);
  all.set(text, 12);
  // The lines are not counted one by one: with 5,000 of them that would use up what the free plan lets the whole site read in a day.
  // The oldest go first, so the numbers of the lines have no gaps
  await env.DB.prepare("INSERT OR IGNORE INTO ask_plans (id, week, body) SELECT ?, ?, ? WHERE coalesce((SELECT max(rowid) FROM ask_plans) - (SELECT min(rowid) FROM ask_plans) + 1, 0) < ?").bind(id, week, base64(all), MOST).run();
}

/** The daily job. The days with their counts stay for a year */
export const cleanUp = (env: Env, now: number): D1PreparedStatement[] => [
  env.DB.prepare("DELETE FROM ask_plans WHERE week < ?").bind(weekOf(now)),
  env.DB.prepare("DELETE FROM ask_keys WHERE week < ?").bind(weekOf(now)),
  env.DB.prepare("DELETE FROM ask_days WHERE day < ?").bind(new Date(now - 366 * 86_400_000).toISOString().slice(0, 10)),
];
/** For tests */
export const forgetKey = (): void => { known = null; };
