// Names as a speech model has really written them: an open Whisper "small" heard made-up voices on 29 December 2026 (docs/AI.md, section 11).
// The search finds them as they are, so nothing changes the visitor's words. What it cannot find stands here too: nobody should think that it can.
import { beforeAll, expect, it } from "vitest";
import type { Tools } from "../../site/src/ask/tools.ts";
import { openAll } from "./exam.ts";

let tools: Tools;
beforeAll(async () => { ({ tools } = await openAll(new Set(["words"]))); }, 60_000);

it.each([["Arijeet Singh", "Arijit Singh"], ["Shreya Ghushal", "Shreya Ghoshal"], ["Diljit Dushanj", "Diljit Dosanjh"], ["Diljit Dosanj", "Diljit Dosanjh"]])("a singer heard as %s is %s", (heard, name) => {
  expect(tools.names.singer(heard).map((k) => tools.lib.file.singers[k])).toContain(name);
});
it("a film heard as जिन्दिगी ना मिलेगी दोबारा is found, one heard as Robster is not Rockstar, and is not guessed", () => {
  const film = (heard: string) => tools.names.film(heard).map((k) => tools.lib.file.films[k]?.[0]);
  expect(film("जिन्दिगी ना मिलेगी दोबारा")).toContain("Zindagi Na Milegi Dobara");
  expect(film("Robster")).toEqual([]);
});
