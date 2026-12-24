import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "@jest/globals";
import { selfCheck } from "./run.ts";

const cases = (file: string): number => JSON.parse(readFileSync(path.join(__dirname, "../../../check", file), "utf8")).cases.length;

it("the self-check goes through every example of check/ and finds nothing wrong", async () => {
  const lines: string[] = [];
  expect(await selfCheck((line) => lines.push(line))).toBe(0);
  expect(lines.at(-1)).toBe(`0 wrong of ${cases("fold.json") + cases("search.json") + cases("next.json")}`);
  process.stdout.write(`${lines.at(-1)}\n`); // the job "App" on GitHub waits for this line
}, 60_000);
