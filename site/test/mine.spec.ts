import { afterEach, expect, it, vi } from "vitest";
import { loadMine, readMine, saveMine } from "../src/mine.ts";

const FIRST = { agreed: 0, keep: false, small: false };

afterEach(() => vi.unstubAllGlobals());

it("reads back what it wrote", () => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, text: string) => kept.set(key, text) });
  expect(loadMine()).toEqual(FIRST);
  saveMine({ agreed: 1, keep: true, small: true });
  expect([...kept.keys()]).toEqual(["song-next-door"]);
  expect(loadMine()).toEqual({ agreed: 1, keep: true, small: true });
});

it("a broken or strange record is like a first visit, never an error", () => {
  for (const text of [null, "", "{", "null", "7", '"text"', "[]", '{"agreed":"1","keep":"yes","small":1}']) expect(readMine(text), String(text)).toEqual(FIRST);
  expect(readMine('{"agreed":1,"keep":"yes"}')).toEqual({ agreed: 1, keep: false, small: false });
});

it("works where the browser does not let us store anything", () => {
  const no = () => { throw new Error("SecurityError"); };
  vi.stubGlobal("localStorage", { getItem: no, setItem: no });
  expect(loadMine()).toEqual(FIRST);
  expect(() => saveMine({ agreed: 1, keep: true, small: false })).not.toThrow();
});
