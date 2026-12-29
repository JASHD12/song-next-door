// The questions of "npm run votes" to the database, and the rule for waves. No network and no files here. docs/ML-PLAN.md, 9.4 and 9.5.
// engine/learn/votes.py asks a pretend database the same way: check/learn.json holds both to the same answers.
import { median } from "./watchman.ts";

export interface Hour { hour: number; votes: number }

const VERSION = /^[0-9a-f]{10}$/;
// As in watchman.ts, but with the days on both sides, because here the past is known
const WAVE = 300, FAR = 6, ALIKE = 0.35, BUNCH = 25, DAYS = 7;

/** Votes for learning in each hour, and ratings on all cards for each day since the comparison began: numbers only */
export const COUNTS = "SELECT hour, count(*) AS votes FROM tries GROUP BY hour ORDER BY hour;"
  + " SELECT at / 86400000 AS day, count(*) AS ratings FROM events WHERE kind IN ('like', 'skip') AND at >= (SELECT min(hour) * 3600000 FROM tries) GROUP BY day ORDER BY day";

/** The hours with a sudden wave of votes. Hours without votes may be missing. */
export function waves(hours: Hour[]): number[] {
  const count = new Map(hours.map(({ hour, votes }) => [hour, votes]));
  const all = [...count.keys()], first = all.reduce((a, b) => Math.min(a, b), Infinity), last = all.reduce((a, b) => Math.max(a, b), -Infinity);
  return hours.filter(({ hour, votes }) => {
    if (votes < WAVE) return false;
    const same: number[] = [];
    for (let d = -DAYS; d <= DAYS; d++) for (let h = hour + 24 * d - 1; d && h <= hour + 24 * d + 1; h++) if (h >= first && h <= last) same.push(count.get(h) ?? 0);
    const middle = median(same);
    const spread = Math.max(1.4826 * median(same.map((n) => Math.abs(n - middle))), ALIKE * middle, Math.sqrt(BUNCH * middle), 10);
    return votes > middle + FAR * spread;
  }).map(({ hour }) => hour).sort((a, b) => a - b);
}

/** The text of engine/learn/sums.sql with everything filled in. Only whole numbers and checked names get into it. */
export function question(text: string, versions: string[], leftOut: number[], most: { hourly: number; daily: number }): string {
  if (!versions.length || !versions.every((version) => VERSION.test(version))) throw new Error("a version has ten characters of 0-9 and a-f");
  const numbers = [...leftOut, most.hourly, most.daily];
  if (!numbers.every(Number.isSafeInteger)) throw new Error("only whole numbers");
  return text.replace("[versions]", versions.map((version) => `'${version}'`).join(", ")).replace("[waves]", leftOut.join(", ")).replace("[hourly]", String(most.hourly)).replace("[daily]", String(most.daily));
}

/** All versions of the data that the same engine has made: their lists are the same */
export const sameEngine = (engines: Record<string, string>, version: string): string[] =>
  [...new Set([version, ...Object.keys(engines).filter((other) => engines[other] === engines[version])])];
