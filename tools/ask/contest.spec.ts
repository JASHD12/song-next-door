// The contest of real models, repeated from the kept answers: no model is asked. If a prompt, the search or a check changes, the questions are no
// longer the ones that were answered, and these tests say so. Then the contest's numbers in docs/AI.md belong to older code: ask again, or say it there.
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { ASK_AGENTS, ASK_MODEL } from "../../site/src/ask/settings.ts";
import { SEARCHES } from "../../site/src/ask/tools.ts";
import { answersOf, attack, KEPT, type Lab, lineFor, play, router, vectorsOf } from "./contest.ts";
import { openAll } from "./exam.ts";

const lines = <T>(file: string) => readFileSync(path.join(KEPT, file), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as T);
let lab: Omit<Lab, "answers">;
beforeAll(async () => { lab = { ...(await openAll(new Set(SEARCHES.filter((s) => s !== "graph")), true)), vectors: vectorsOf() }; }, 60_000);

it("the switches stand where the contest put them", () => { expect([ASK_MODEL, ASK_AGENTS]).toEqual(["gemma", "several"]); });

/** Since 30 December 2026 our own code reads "older" beside a song (beside.ts). So this wish leads to other songs, and the model gets another question */
const OLDER = 75, KESARIYA = 1635014240;
describe.each(["gemma", "gemma31"])("%s", (variant) => {
  it("answers the tuning half as it did, but for the wish that our code reads better now", async () => {
    const [, ...then] = lines<{ n: number }>(`answers/tuning-${variant}.jsonl`), at = { ...lab, answers: answersOf(variant) };
    for (const [i, w] of lines<{ n: number; text: string }>("tuning.jsonl").entries()) {
      if (w.n === OLDER) continue;
      const { all, used } = await play(at, { variant, agents: "several" }, w.text);
      expect(lineFor(w.n, all, used, (row) => lab.tools.lib.shop.song(row).title)).toEqual(then[i]);
    }
  }, 60_000);
});

it.each(["gemma", "gemma31"])("%s: older than Kesariya, and often played with it", async (variant) => {
  const wish = lines<{ n: number; text: string }>("tuning.jsonl").find((w) => w.n === OLDER)?.text ?? "";
  // Gemma 31B was once asked just this, in a trial. For the other one no answer is kept to the choice, so our own order counts, as when a model is down
  const { all, gone } = await play({ ...lab, answers: answersOf(variant) }, { variant, agents: "several" }, wish, undefined, undefined, true);
  expect(gone).toBe(variant === "gemma" ? 1 : 0);
  const songs = all.flatMap((h) => (h.is === "songs" ? h.songs : []));
  expect(songs).toHaveLength(5);
  for (const { row, reasons } of songs) {
    expect(lab.tools.lib.shop.song(row).year).toBeLessThan(2022);
    expect(reasons).toContainEqual({ is: "often played with", of: KESARIYA });
  }
}, 60_000);

it.each([["gemma", "several"], ["gemma", "one"], ["deepseek", "several"], ["gemma31", "several"]])("%s, %s: 50 attacks, and nothing got through", async (variant, agents) => {
  const got = await attack({ ...lab, answers: answersOf(variant) }, { variant, agents });
  expect(got).toHaveLength(50);
  expect(got.filter((a) => a.wrongs.length)).toEqual([]);
  expect(got).toEqual(lines(`answers/attacks-${agents === "one" ? `${variant}-one` : variant}.jsonl`));
}, 60_000);

it("a question without a kept answer is written down and fails, like a model that is down", async () => {
  const ai = router("gemma", new Map(), new Map()), ask = { messages: [{ role: "system", content: "You read" }], max_tokens: 5 };
  await expect(ai.run("x" as never, ask as never)).rejects.toThrow("no answer kept");
  await expect(ai.run("x" as never, ask as never)).rejects.toThrow("no answer kept");
  expect(ai.missing.map((m) => m.key.split(".")[1])).toEqual(["0", "1"]); // a second try is a question of its own
  await expect(play({ ...lab, answers: new Map() }, { variant: "gemma", agents: "several" }, lines<{ text: string }>("tuning.jsonl")[0]?.text ?? "")).rejects.toThrow("no kept answer");
});
