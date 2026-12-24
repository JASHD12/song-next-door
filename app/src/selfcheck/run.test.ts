import { expect, it } from "@jest/globals";
import { selfCheck } from "./run.ts";

it("the self-check finds nothing wrong", async () => {
  const lines: string[] = [];
  expect(await selfCheck((line) => lines.push(line))).toBe(0);
  expect(lines.at(-1)).toMatch(/^0 wrong of \d{4}$/);
}, 60_000);
