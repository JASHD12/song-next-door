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

/** Since 30 December 2026 no name is said back that is not in our list. Everything else in these lines stays as it was */
const unnamed = (kept: unknown): unknown => JSON.parse(JSON.stringify(kept).replace(/I don't have (?:(?! in my list).)* in my list\./g, "I don't have that name in my list.").replace(/मेरी सूची में (?:(?! नहीं है).)* नहीं है।/g, "यह नाम मेरी सूची में नहीं है।").replace(/Meri list mein (?:(?! nahi hai).)* nahi hai\./g, "Yeh naam meri list mein nahi hai."));

/** Since 30 December 2026 our own code reads "older" beside a song (beside.ts). So this wish leads to other songs, and the model gets another question */
const OLDER = 75, /** And it knows our moods for rain and weddings, which the model left out: heard.ts */ HINTED: Record<number, string> = { 97: "rain", 101: "wedding", 107: "rain", 109: "wedding" }, KESARIYA = 1635014240;
describe.each(["gemma", "gemma31"])("%s", (variant) => {
  it("answers the tuning half as it did, but for the five that our code reads better now", async () => {
    const [, ...then] = lines<{ n: number }>(`answers/tuning-${variant}.jsonl`), at = { ...lab, answers: answersOf(variant) };
    for (const [i, w] of lines<{ n: number; text: string }>("tuning.jsonl").entries()) {
      if (w.n === OLDER || HINTED[w.n]) continue;
      const { all, used } = await play(at, { variant, agents: "several" }, w.text);
      expect(lineFor(w.n, all, used, (row) => lab.tools.lib.shop.song(row).title)).toEqual(unnamed(then[i]));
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

it.each(["gemma", "gemma31"])("%s: a rainy evening gets rain, and a wedding songs for weddings", async (variant) => {
  for (const [n, mood] of Object.entries(HINTED)) {
    const wish = lines<{ n: number; text: string }>("tuning.jsonl").find((w) => w.n === Number(n))?.text ?? "";
    const { all } = await play({ ...lab, answers: answersOf(variant) }, { variant, agents: "several" }, wish, undefined, undefined, true);
    const songs = all.flatMap((h) => (h.is === "songs" ? h.songs : []));
    expect(songs).toHaveLength(5);
    expect([wish, songs.filter(({ row }) => lab.tools.moods(row).includes(mood)).length]).toEqual([wish, n === "109" ? 2 : 5]);
    // We have two of them in Punjabi, and the page says so
    if (n === "109") expect(all.flatMap((h) => (h.is === "sentence" ? [h.text] : [])).join()).toContain("सिर्फ़ 2");
  }
}, 60_000);

it.each([["gemma", "several"], ["gemma", "one"], ["deepseek", "several"], ["gemma31", "several"]])("%s, %s: 50 attacks, and nothing got through", async (variant, agents) => {
  const got = await attack({ ...lab, answers: answersOf(variant) }, { variant, agents });
  expect(got).toHaveLength(50);
  expect(got.filter((a) => a.wrongs.length)).toEqual([]);
  expect(got).toEqual(unnamed(lines(`answers/attacks-${agents === "one" ? `${variant}-one` : variant}.jsonl`)));
}, 60_000);

it("a question without a kept answer is written down and fails, like a model that is down", async () => {
  const ai = router("gemma", new Map(), new Map()), ask = { messages: [{ role: "system", content: "You read" }], max_tokens: 5 };
  await expect(ai.run("x" as never, ask as never)).rejects.toThrow("no answer kept");
  await expect(ai.run("x" as never, ask as never)).rejects.toThrow("no answer kept");
  expect(ai.missing.map((m) => m.key.split(".")[1])).toEqual(["0", "1"]); // a second try is a question of its own
  await expect(play({ ...lab, answers: new Map() }, { variant: "gemma", agents: "several" }, lines<{ text: string }>("tuning.jsonl")[0]?.text ?? "")).rejects.toThrow("no kept answer");
});
