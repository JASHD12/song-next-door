// "Ask for a song": the year of a newer film is not the year of an old recording. The real lists, put together as the build does it.
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, expect, it } from "vitest";
import { graphOf, moodsAndVoices, textsOf } from "../../tools/ask-files.ts";
import { changes } from "../src/ask/changes.ts";
import { shown } from "../src/ask/check.ts";
import { smallGraph } from "../src/ask/graph-file.ts";
import { openGraph } from "../src/ask/people.ts";
import { answers } from "../src/ask/question.ts";
import { EMPTY, type Plan } from "../src/ask/shapes.ts";
import { whyOf } from "../src/ask/tell.ts";
import { type MoodFile, SEARCHES, Tools } from "../src/ask/tools.ts";
import { Words } from "../src/ask/words.ts";
import { type Library, openLibrary } from "../src/library.ts";
import type { SongFile } from "../src/types.ts";

const root = path.join(import.meta.dirname, "../.."), json = (file: string) => JSON.parse(readFileSync(path.join(root, file), "utf8"));
const { version } = json("site/public/data/version.json") as { version: string }, folder = path.join(root, "ask", version);
let lib: Library, tools: Tools;
beforeAll(async () => {
  lib = await openLibrary(json(`site/public/data/${version}/songs.json`) as SongFile);
  const graph = openGraph(async () => smallGraph(graphOf(folder)), () => lib.file.songs.map(([, title]) => title), (title) => tools.names.song(title));
  tools = new Tools(lib, moodsAndVoices(folder) as MoodFile, new Words().finish(), null, async () => {}, graph.walk, new Set(SEARCHES), graph.load);
}, 60_000);

const row = (title: string, singer: string) => {
  const at = lib.file.songs.findIndex(([, t, , who]) => t === title && who.some((k) => lib.file.singers[k] === singer));
  expect(at, title).toBeGreaterThanOrEqual(0);
  return at;
};
const ask = async (plan: Partial<Plan>) => { const want = tools.understand({ ...EMPTY, ...plan }, []); return { want, found: await tools.find(want, null) }; };

it("no old recording is said to be from the year of a newer film", async () => {
  const { want, found } = await ask({ singers: ["Kishore Kumar"], from: 2020 }), bekasi = row("Bekasi", "Kishore Kumar");
  expect(found.rows).toContain(bekasi);
  expect(found.doubt.get(bekasi)).toEqual(["years"]);
  for (const one of shown(tools, want, found, [])) expect(one.reasons.map((r) => r.is)).not.toContain("years");
  expect(whyOf(lib, bekasi, tools.reasons(bekasi, want), ["years"])).toBe("With Kishore Kumar · The recording may be older");
});

it("but nobody gets one for a time in which it can't have been made, and it may come for the time of the old voice", async () => {
  const bekasi = row("Bekasi", "Kishore Kumar");
  for (const [from, to, there] of [[2031, 2031, false], [1935, 1935, false], [1995, 2010, false], [1970, 1979, true]] as const) {
    const { found } = await ask({ singers: ["Kishore Kumar"], from, to });
    expect([from, found.doubt.has(bekasi)]).toEqual([from, there]);
  }
});

it("a song whose year we do not know at all still says that", () => {
  const none = lib.file.songs.findIndex(([, , , , year]) => !year);
  if (none >= 0) expect(whyOf(lib, none, [], ["years"])).toBe("Year not known");
});

it("who asks for years alone gets no song of which we do not even know that", async () => {
  expect(lib.file.songs.some(([, , , , year]) => !year)).toBe(true);
  for (const [from, to] of [[2031, 2031], [1905, 1905]] as const) {
    const { want, found } = await ask({ from, to });
    expect([from, shown(tools, want, found, [])]).toEqual([from, []]);
  }
  // Beside another fact that fits it may come, and the card says what we do not know
  expect((await ask({ singers: ["Nusrat Fateh Ali Khan"], from: 1905, to: 1995 })).found.doubt.size).toBeGreaterThan(0);
});

it("such a year is no start for 'same year', no answer to a question, and no middle for older and newer", () => {
  const bekasi = row("Bekasi", "Kishore Kumar"), want = tools.understand({ ...EMPTY, like: "Bekasi", same: ["year"] }, []);
  expect([want.like, want.from, want.to, want.unknown]).toEqual([bekasi, 0, 0, ["year"]]);
  const p = answers(tools, bekasi, { is: "years", choices: [{ is: "years", of: [0, 1989] }, { is: "years", of: [2010, 0] }] });
  expect(p[0]).toBe(p[1]);
  expect(changes(tools, { plan: { ...EMPTY }, near: [], hidden: [] } as unknown as Parameters<typeof changes>[1], [bekasi]).map((c) => c.says)).not.toContain("Older");
});

it("new songs keep their year: another singer of the same name, and new records with an old voice", async () => {
  for (const [title, singer, year] of [["Dandiya India", "Mukesh", 2011], ["Preethse Preethse", "Hemanth Kumar", 2000], ["Lut Gaye", "Nusrat Fateh Ali Khan", 2021]] as const) {
    const { found } = await ask({ singers: [singer], from: year, to: year }), at = row(title, singer);
    expect([title, found.rows.includes(at), found.doubt.has(at)]).toEqual([title, true, false]);
  }
});

it("the steps through the music graph, and the texts for the models do not say it either", async () => {
  const { found } = await ask({ steps: [{ from: "singer", is: "Kishore Kumar" }, { to: "songs" }, { keep: "years", after: 2001 }] as Plan["steps"], singers: ["Kishore Kumar"] });
  const [ladki, bekasi] = [row("Ek Ladki Bheegi Bhagi Si", "Kishore Kumar"), row("Bekasi", "Kishore Kumar")];
  expect(found.rows.filter((r) => r === ladki || r === bekasi)).toEqual([]);
  const { texts } = json(`ask/${version}/texts.json`) as { texts: string[] }, ours = textsOf(folder);
  expect(texts[bekasi]).toContain(". From 2026, the 2020s");
  expect(ours[bekasi]).toBe(texts[bekasi]!.replace(". From 2026, the 2020s", ""));
  expect(ours[row("Lut Gaye", "Jubin Nautiyal")]).toContain("From 2021");
});
