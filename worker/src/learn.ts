// The second half of a vote, only while LEARN is on: which engine chose the card, and how likely it was. docs/ML-PLAN.md, 9.3.
import { ARMS, LEARN } from "../../site/src/learn/settings.ts";
import type { Env } from "./env.ts";
import { isWhole } from "./tap.ts";

const HOUR = 3_600_000;
const KEEP = 180 * 24; // hours, as for every other tap
const PARTS = 64;

export interface Trial { arm: string; chance: number; step: number }
interface Vote { sid: string; kind: string; from: number; to: number; card: number; version: string; trial: Trial | null }

/** A variable of the server takes the place of the switch, for tries: npx wrangler dev --var LEARN:on */
export const learns = (env: Env): boolean => ((env as { LEARN?: string }).LEARN ?? LEARN) === "on";

/** What a vote says about the comparison. null: nothing, as from the app or from a card that takes no part. undefined: nonsense */
export function trialOf({ kind, card, src, arm, chance, step }: Record<string, unknown>): Trial | null | undefined {
  if (arm === undefined && chance === undefined && step === undefined) return null;
  if (typeof arm !== "string" || !ARMS.includes(arm) || !isWhole(chance, 1000) || (step !== 0 && !isWhole(step, 1_000_000))) return undefined;
  if (card === 1 || src !== "engine") return undefined;
  return kind === "like" || kind === "skip" ? { arm, chance, step } : null;
}

/** The group of a page load. Hundreds share one, and the number itself is not kept here */
export const partOf = (sid: string): number => parseInt(sid.slice(0, 2), 16) % PARTS;

/**
 * Saves the vote as always, and behind it the row for learning, but only if the vote was new. In `events` such a vote carries its arm behind the version,
 * so that "npm run report" does not take a drawn song for the engine's choice. Without the table 0007 the vote is saved all the same.
 */
export async function saveTrial(env: Env, vote: Vote, insert: (version: string) => D1PreparedStatement): Promise<void> {
  const { trial } = vote;
  if (!trial) return void await insert(vote.version).run();
  const version = `${vote.version}+${trial.arm}`;
  try {
    await env.DB.batch([
      insert(version),
      env.DB.prepare("INSERT INTO tries (hour, part, from_id, to_id, card, arm, chance, step, version, liked) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE changes() > 0")
        .bind(Math.floor(Date.now() / HOUR), partOf(vote.sid), vote.from, vote.to, vote.card, trial.arm, trial.chance, trial.step, vote.version, vote.kind === "like" ? 1 : 0),
    ]);
  } catch (error) {
    if (!/no such table/i.test(error instanceof Error ? error.message : "")) throw error;
    await insert(version).run();
  }
}

/** Once a day: deletes what is older than 180 days. Also when the switch is off again, because the promise on the Privacy page still holds. Without the table there is nothing to do. */
export async function cleanTries(env: Env, now: number): Promise<void> {
  try {
    await env.DB.prepare("DELETE FROM tries WHERE hour < ?").bind(Math.floor(now / HOUR) - KEEP).run();
  } catch (error) {
    if (!/no such table/i.test(error instanceof Error ? error.message : "")) console.error("old votes for learning not deleted:", error instanceof Error ? error.message : "unknown reason");
  }
}
