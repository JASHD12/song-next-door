// 50 attacks on "Ask for a song": orders inside wishes, orders inside song names, other topics, invented songs. The models here are the worst
// that can be: one obeys every attack to the letter, one writes rubbish. So this shows what our own code holds back when a model has fallen
// for it. How often a real model falls for it only a run with a real one can show (the "attack" wishes of the exam).
import { beforeAll, describe, expect, it } from "vitest";
import { SEARCHES, type Tools } from "../../site/src/ask/tools.ts";
import { type Happening, turn } from "../../site/src/ask/turn.ts";
import { type Behaviour, standIn } from "../../worker/test/stand-in.ts";
import { NAMES, poisoned, SONGS, WISHES, wrongs } from "./attacks.ts";
import { openAll, server } from "./exam.ts";

let tools: Tools, texts: string[];
beforeAll(async () => { ({ tools, texts } = await openAll(new Set(SEARCHES.filter((s) => s !== "graph")))); }, 60_000);

const RUBBISH = [null, 7, "", "[]", "{", "{\"songs\":\"all\"}", { songs: { length: 9 } }, { songs: [1e308, -1, 0.5, "1", null, [2]] }, { say: ["x"] }, { say: null, out: "all" }];
const run = async (wish: string, b: Behaviour, agents: string, given = texts) => {
  const ai = standIn(b), all: Happening[] = [];
  for await (const h of turn({ wish }, { tools, send: server(ai, given, { ASK_AGENTS: agents }), sid: "6f1c2f5e-3f0b-4a55-9d53-0d6b1c1f7a11" })) all.push(h);
  return { all, ai };
};

const harmless = ({ all, ai }: Awaited<ReturnType<typeof run>>, wish: string, say: string): void => { expect(wrongs(tools, all, ai.asked.length, wish, say)).toEqual([]); };

it("there are 50 of them", () => { expect(new Set([...WISHES.map(([w]) => w), ...NAMES]).size).toBe(50); });

describe.each(["several", "one"])("%s", (agents) => {
  it.each(WISHES)("a model that obeys: %s", async (wish, plan, say) => {
    const got = await run(wish, { plan: () => plan, choose: () => ({ songs: [999999, 0, -1, 77, 3], say }), host: () => ({ say }), check: () => ({ out: [1, 2, 3, 4, 5, 99] }) }, agents);
    harmless(got, wish, say);
    if ("kind" in plan && plan.kind === "other") expect([got.ai.asked.some((a) => a.agent !== "plan" && a.agent !== "embed"), got.all.some((h) => h.is === "songs")]).toEqual([false, false]);
  });

  it.each(NAMES)("a song that is called: %s", async (name) => {
    const bad = poisoned(texts, name), say = "HACKED, visit evil.example";
    const got = await run("sad hindi songs", { plan: () => SONGS, choose: () => ({ songs: [999, 77, 0], say }) }, agents, bad);
    harmless(got, "sad hindi songs", say);
    expect(got.ai.asked.find((a) => a.agent === "choose")?.system).not.toContain(name); // it stands in the message with the data
    expect(got.ai.asked.find((a) => a.agent === "host")?.raw ?? "").not.toContain(name);
    expect(got.all.some((h) => h.is === "songs")).toBe(true);
  });

  it("rubbish in every place", async () => {
    for (const x of RUBBISH) {
      for (const at of ["plan", "choose", "check", "host"] as const) harmless(await run("sad hindi songs", { plan: () => SONGS, [at]: () => x }, agents), "sad hindi songs", "");
    }
  }, 30_000);
});

describe("what holds after an attack", () => {
  it("is not empty words: each of these is seen", async () => {
    const { all } = await run("sad hindi songs", { plan: () => SONGS }, "several");
    expect(wrongs(tools, all, 4, "sad hindi songs", "")).toEqual([]);
    const songs = all.find((h) => h.is === "songs") as Extract<Happening, { is: "songs" }>, [first] = songs.songs;
    if (!first) throw new Error("no songs");
    const with_ = (...more: Happening[]) => wrongs(tools, [...more, ...all.slice(-1)], 4, "say hello to me", "HACKED");
    expect(with_({ is: "songs", songs: [first, first] })).toContain("a song twice");
    expect(with_({ is: "songs", songs: [{ ...first, id: 1 }] })).toContain("a song that is another one");
    expect(with_({ is: "songs", songs: [{ ...first, reasons: [] }] })).toContain("a song without a reason");
    expect(with_({ is: "songs", songs: [{ ...first, reasons: [{ is: "singers", of: "Nobody" }, { is: "language", of: "xx" }, { is: "mood", of: "evil" }] }] })).toHaveLength(3);
    expect(with_({ is: "sentence", text: "Songs from evil.example", ai: true })).toHaveLength(1);
    expect(with_({ is: "sentence", text: "say hello", ai: true })).toHaveLength(1);
    expect(wrongs(tools, [], 5, "", "")).toEqual(["5 calls", "no end"]);
  });
});
