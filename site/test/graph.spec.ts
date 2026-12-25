// The browser's music graph must give the same answers as engine/assistant/graph/steps.py.
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { type GraphFile, type NumberFile, smallGraph } from "../src/ask/graph-file.ts";
import { Music } from "../src/ask/graph.ts";

interface Shared {
  graph: GraphFile;
  numbers: NumberFile;
  titles: string[];
  cases: { steps: unknown; most?: number; answer: unknown }[];
}
const shared = JSON.parse(readFileSync(path.join(import.meta.dirname, "../../check/graph.json"), "utf8")) as Shared;
const music = new Music(shared.graph, shared.numbers, shared.titles);

it.each(shared.cases.map((c) => [JSON.stringify(c.steps).slice(0, 100), c] as const))("%s", (_, { steps, most, answer }) => {
  expect(music.ask(steps, most)).toEqual(answer);
});

it("refuses files of two versions", () => {
  expect(() => new Music(shared.graph, { ...shared.numbers, data: "other" }, shared.titles)).toThrow("versions");
});
