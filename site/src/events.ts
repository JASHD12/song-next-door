// Tells our own server about taps on cards, so that npm run report can compare the engine's picks with popular songs, and about wrong videos.
// Sections 8.1 and 8.5 of HANDOVER.md. Nothing here says who the visitor is, and nothing on the page waits for it.

import { SERVER } from "./settings.ts";

export type Kind = "like" | "skip" | "clip" | "open";

export interface Tap {
  kind: Kind;
  /** Apple song number of the song on screen */
  from: number;
  /** Apple song number of the song on the card */
  to: number;
  /** Place on the page, 1 to 5 */
  card: number;
  src: "engine" | "new" | "popular";
  /** Version of the song list */
  version: string;
  /** Only with LEARN on, and only on a card that takes part in the comparison: see learn/trial.ts */
  arm?: string;
  chance?: number;
  step?: number;
}

/** A random number for this page load, the same for every song until then. A reload makes a new one. Not crypto.randomUUID(): browsers have that only on https addresses. */
export const sid = [...crypto.getRandomValues(new Uint8Array(16))]
  .map((byte, i) => (i === 6 ? (byte & 15) | 64 : i === 8 ? (byte & 63) | 128 : byte).toString(16).padStart(2, "0"))
  .join("").replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-");

function post(address: string, tap: object): void {
  if (!SERVER) return;
  // keepalive: the tap may lead away from the page
  fetch(address, { method: "POST", keepalive: true, body: JSON.stringify({ sid, ...tap }) }).catch(() => { /* the page works without it */ });
}

export const send = (tap: Tap): void => post("/api/event", tap);

/** The visitor says that this video is not the song. `song` is an Apple song number. */
export const sendWrong = (song: number, video: string): void => post("/api/wrong", { song, video });

/** What our server says about "Ask for a song". again: there is no room for a wish until then, in milliseconds since 1970. 0: there is */
export interface MayAsk { on: boolean; again: number }
let may: Promise<MayAsk | null> | undefined;
/** Asked once, when somebody opens the search or the page. Nothing about the visitor goes along. null: no answer, so the next one asks again */
export const mayAsk = (): Promise<MayAsk | null> => (may ??= fetch("/api/ask").then(
  async (reply) => { const { on, again } = reply.ok ? Object(await reply.json()) : ({} as Partial<MayAsk>); return { on: on === true, again: Number(again) || 0 }; },
).catch(() => { may = undefined; return null; }));
/** What was typed into the search before the visitor went on to "Ask for a song". It is put into the box there, and not sent */
export const carried = { wish: "" };
