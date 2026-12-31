// What the page and Privacy say about the model must be what was measured.
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { ASK_CARE, ASK_MODEL, MODEL_NAMES, WISHES_A_DAY } from "../../site/src/ask/settings.ts";
import { MOST_UNITS } from "../../worker/src/ask/budget.ts";
import { careCost, lookOf } from "../../worker/src/ask/care.ts";
import { MODELS } from "../../worker/src/ask/models.ts";

it("the page names every model by the name that people know, and promises no more wishes a day than were measured", () => {
  expect(Object.keys(MODEL_NAMES).sort()).toEqual(Object.keys(MODELS).sort());
  expect(MODEL_NAMES[ASK_MODEL]).toBe("Gemma 4 26B");
  const { check } = JSON.parse(readFileSync(path.join(import.meta.dirname, "../../docs/ask-contest.json"), "utf8")) as { check: Record<string, { units: { mean: number } }> }, units = check[ASK_MODEL]?.units.mean ?? 0;
  // The notice names two models. A question to a third one would make it untrue
  expect(lookOf(ASK_CARE)?.model ?? ASK_MODEL).toBe(ASK_MODEL);
  expect(units).toBeGreaterThan(10);
  // The mean of the contest is about 17, but a day may bring mostly wishes for a mood. Those took 24 to 30.6 units on the test copy on 30 December 2026
  const MOOD = 30;
  // The question of worker/src/ask/care.ts came later. Our estimate at its dearest for a long wish, not measured
  const CARE = careCost(lookOf(ASK_CARE), "x".repeat(300));
  expect(CARE).toBeGreaterThan(2);
  expect(MOOD).toBeGreaterThan(units);
  expect(WISHES_A_DAY).toBeLessThanOrEqual(MOST_UNITS / (MOOD + CARE));
});
