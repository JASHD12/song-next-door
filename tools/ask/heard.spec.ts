// What a second tester found on 30 December 2026: plans that left a part of the wish out, while the page acted as if it had followed all of it.
// The plans are those that the real model gave. The lists are the real ones.
import { beforeAll, describe, expect, it } from "vitest";
import { hintsIn, leftOutOf, withTitle } from "../../site/src/ask/heard.ts";
import { type Call, EMPTY, type Plan } from "../../site/src/ask/shapes.ts";
import { SEARCHES, type Tools } from "../../site/src/ask/tools.ts";
import { type Asked, type Happening, turn } from "../../site/src/ask/turn.ts";
import { openAll } from "./exam.ts";

let tools: Tools;
beforeAll(async () => { ({ tools } = await openAll(new Set(SEARCHES))); }, 60_000);
const ask = async (asked: Asked, plan: Partial<Plan>, say = "") => {
  const all: Happening[] = [], calls: Call[] = [], send = async (call: Call) => {
    calls.push(call);
    // The model takes songs from the end of the list
    const lines = call.step === "plan" ? [{ is: "plan", plan: { ...EMPTY, ...plan }, vector: "", model: "" }] : [{ is: "order", songs: call.songs.slice(-8), own: false }, { is: "say", text: say }];
    return new Response([...lines, { is: "end", calls: 1, ms: 1, units: 1 }].map((l) => `${JSON.stringify(l)}\n`).join(""));
  };
  for await (const h of turn(asked, { tools, send, sid: "6f1c2f5e-3f0b-4a55-9d53-0d6b1c1f7a11" })) all.push(h);
  const rows = all.flatMap((h) => (h.is === "songs" ? h.songs : [])).map(({ row }) => row), end = all.at(-1);
  return { rows, moods: rows.map((row) => tools.moods(row)), says: all.flatMap((h) => (h.is === "sentence" ? [h] : []))[0], sorry: all.flatMap((h) => (h.is === "sorry" ? [h] : []))[0], talk: end?.is === "end" ? end.talk : null };
};
const SAY = "Here are songs that suit you.";

describe("rain and weddings", () => {
  it.each<[string, Partial<Plan>, "rain" | "wedding"]>([
    ["sad songs for rain", { moods: ["sad"], taste: true }, "rain"],
    ["barish me sunne wale purane gaane kishore kumar ke", { speech: "hinglish", to: 1990, moods: ["romantic"], singers: ["Kishore Kumar"], taste: true }, "rain"],
    ["बारिश वाले रोमांटिक गाने सुनाओ", { speech: "hi", languages: ["hi"], moods: ["romantic"], taste: true }, "rain"],
    ["haldi function dance songs for my sister's wedding", { moods: ["happy", "party"], taste: true }, "wedding"],
  ])("%s", async (wish, plan, mood) => {
    const { rows, moods, says, talk } = await ask({ wish }, plan, SAY);
    expect(rows).toHaveLength(5);
    const n = moods.filter((m) => m.includes(mood)).length;
    // As many as we have among the songs that fit, and otherwise it says how many
    if (n < 3) expect(says?.text).toMatch(/only|none|inmein|सिर्फ़|नहीं है/i); else expect(n).toBeGreaterThanOrEqual(3);
    expect(moods.every((m) => m.some((x) => x === mood || plan.moods?.includes(x)))).toBe(true); // and nothing that has neither
    // It lasts for the taps after it
    if (talk) expect((await ask({ more: true, talk }, plan, SAY)).talk?.prefer).toEqual([mood]);
  });
  it("a mood that the wish names stays the first thing: rain does not bring songs that are not sad, or not funny", async () => {
    for (const mood of ["sad", "funny"]) expect((await ask({ wish: `${mood} songs for a rainy day` }, { moods: [mood], taste: true })).moods.every((m) => m.includes(mood))).toBe(true);
  });
  it("names the wish no language, the word changes the order among the languages that would have come anyway, and brings no other one", async () => {
    const speech = (rows: number[]) => [...new Set(rows.map((row) => tools.lib.shop.song(row).language))];
    for (const [plain, wish, plan] of [
      ["dance songs for my sister", "haldi function dance songs for my sister's wedding", { moods: ["happy", "party"], taste: true }], ["sad songs", "sad songs for rain", { moods: ["sad"], taste: true }], ["romantic gaane", "baarish wale romantic gaane", { speech: "hinglish", moods: ["romantic"], taste: true }],
    ] as [string, string, Partial<Plan>][]) {
      const before = speech((await ask({ wish: plain }, plan)).rows), { rows, moods } = await ask({ wish }, plan);
      expect([wish, speech(rows).filter((l) => !before.includes(l))]).toEqual([wish, []]);
      expect(moods.filter((m) => m.includes("rain") || m.includes("wedding")).length).toBeGreaterThanOrEqual(3);
    }
    const haldi = await ask({ wish: "haldi function dance songs for my sister's wedding" }, { moods: ["happy", "party"], taste: true });
    expect(speech(haldi.rows)).toEqual(["hi"]);
    // A language that is named counts, whatever is known best
    const { rows, moods } = await ask({ wish: "tamil rain songs" }, { languages: ["ta"], moods: ["romantic"], taste: true });
    expect(speech(rows)).toEqual(["ta"]);
    expect(moods.filter((m) => m.includes("rain")).length).toBeGreaterThanOrEqual(3);
  });
  it("says it when hardly one of the songs has to do with rain", async () => {
    const { moods, says } = await ask({ wish: "funny songs for a rainy day" }, { moods: ["funny"], taste: true }, SAY), n = moods.filter((m) => m.includes("rain")).length;
    expect(n).toBeLessThan(3);
    expect(says).toMatchObject({ ai: false, text: expect.stringContaining(n ? `Only ${n} of them` : "None of them") });
  });
  it("beside a song that is named it only helps: songs like it stay", async () => {
    const { rows } = await ask({ wish: "songs like Kesariya for my brother's wedding" }, { like: "Kesariya", taste: true });
    expect(rows).toHaveLength(5);
  });
  it.each<[string, Partial<Plan>, string[]]>([
    ["songs like Baarish", { like: "Baarish" }, []], ["no rain songs please", {}, []], ["songs from the film Shaadi Mein Zaroor Aana", { films: ["Shaadi Mein Zaroor Aana"] }, []], ["rainbow songs", {}, []], ["shaadi ke gaane nahi chahiye", {}, []],
    ["monsoon evening", {}, ["rain"]], ["मेहंदी के गाने", {}, ["wedding"]], ["shadi me barsat", {}, ["rain", "wedding"]], ["music to dance", {}, []],
  ])("%s", (wish, plan, hints) => { expect(hintsIn(wish, { ...EMPTY, ...plan })).toEqual(hints); });
});

describe("what we cannot search for is said, in our own words", () => {
  it.each<[string, Partial<Plan>, RegExp]>([
    ["Shah Rukh Khan ke romantic gane", { speech: "hinglish", moods: ["romantic"], taste: true }, /Actor/],
    ["allu arjun mass songs telugu", { languages: ["te"], moods: ["happy"], taste: true }, /can't search by actor yet/],
    ["allu arjun mass songs telugu", { languages: ["te"], singers: ["Allu Arjun"], taste: true }, /can't search by actor yet/],
    ["japanese city pop from 1985", { languages: ["wo"], from: 1985, to: 1985 }, /language or country/],
  ])("%s", async (wish, plan, words) => {
    const { rows, says, talk } = await ask({ wish }, plan, SAY);
    expect(rows.length).toBeGreaterThan(0);
    expect(says).toMatchObject({ ai: false, text: expect.stringMatching(words) });
    expect(says?.text).not.toMatch(/fit best|sabse achhe/);
    if (talk) expect((await ask({ more: true, talk }, plan, SAY)).says?.text).toMatch(words);
  });
  it("and if nothing else is left of the wish, no songs come", async () => {
    for (const plan of [{ kind: "unclear" as const }, { singers: ["Allu Arjun"] }]) expect((await ask({ wish: "Allu Arjun" }, plan)).sorry).toMatchObject({ why: "missing", text: expect.stringContaining("by actor") });
  });
  it.each<[string, Partial<Plan>, string[]]>([
    ["songs like Arabic Kuthu", { like: "Arabic Kuthu" }, []], ["Om Shanti Om songs with Shah Rukh Khan", { films: ["Om Shanti Om"] }, []], ["songs by French Montana", { singers: ["French Montana"] }, []], ["SRK 90s", {}, ["actor"]],
    ["K-pop for studying", {}, ["tongue"]], ["nepali songs", {}, ["tongue"]], ["शाहरुख खान के गाने", {}, ["actor"]], ["hindi songs", {}, []], ["Kumar Sanu", {}, []], ["songs for my latin class", {}, []],
  ])("%s", (wish, plan, left) => { expect(leftOutOf(wish, { ...EMPTY, ...plan })).toEqual(left); });
});

describe("a film that we have, and a singer who is not on it", () => {
  it.each<[string, Partial<Plan>, string]>([
    ["gilli movie songs vijay", { languages: ["ta"], singers: ["Vijay"], films: ["Gilli"] }, "illi"], ["ghilli songs trisha", { singers: ["Trisha"], films: ["Ghilli"] }, "illi"], ["rockstar songs by kishore kumar", { singers: ["Kishore Kumar"], films: ["Rockstar"] }, "Rockstar"],
  ])("%s", async (wish, plan, film) => {
    const { rows, says } = await ask({ wish }, plan, "Songs from {film} with {who}.");
    expect(rows.length).toBeGreaterThanOrEqual(4);
    for (const row of rows) expect(tools.lib.places.films[tools.lib.shop.song(row).film]).toContain(film);
    expect(says).toMatchObject({ ai: false, text: "I don't find that singer in this film. These songs are from the film." });
  });
  it("two spellings of one film are one film, and two films with nearly one name stay two", () => {
    const names = (film: string) => [...new Set(tools.names.film(film).map((f) => tools.lib.places.films[f]))].sort();
    expect([names("Gilli"), names("ghilli"), names("Kadhalan")]).toEqual([["Ghilli", "Gilli"], ["Ghilli", "Gilli"], ["Kaadhalan", "Kadhalan"]]);
    expect([names("Lagaan"), names("Singham"), names("Pokiri"), names("Dhoom"), names("Use Your Illusion I")]).toEqual([["Lagaan"], ["Singham"], ["Pokiri"], ["Dhoom"], ["Use Your Illusion I"]]);
  });
});

describe("a song that somebody describes comes first", () => {
  it("wo gaana jisme …", async () => {
    const { rows, sorry } = await ask({ wish: "wo gaana jisme aata hai pehla nasha pehla khumar" }, { speech: "hinglish", like: "Pehla Nasha", taste: true });
    expect(sorry).toBeUndefined();
    expect(tools.lib.shop.song(rows[0] ?? -1).title).toMatch(/^Pehla Nasha/);
    expect(rows).toHaveLength(5);
  });
  it.each<[string, boolean]>([
    ["the song that goes pehla nasha pehla khumar", true], ["वो गाना जिसमें आता है पहला नशा", true], ["song with the words pehla nasha", true], ["goes something like pehla nasha", true],
    ["songs like Pehla Nasha", false], ["Pehla Nasha jaisa gaana jisme guitar ho", false], ["Pehla Nasha", true], ["pehla nasha wala gaana", true], ["aur gaane jaise Pehla Nasha", false],
  ])("%s", (wish, is) => { expect(withTitle({ ...EMPTY, like: "Pehla Nasha" }, wish).title !== "").toBe(is); });
});

it("a short title that others go on from means the far better known song, and a full title means itself", () => {
  const got = (title: string) => { const s = tools.lib.shop.song(tools.names.song(title)); return [s.title, s.year]; };
  expect(got("Lag Ja Gale")).toEqual(["Lag Ja Gale Se Phir", 1964]);
  expect(got("lagja gale")).toEqual(["Lag Ja Gale Se Phir", 1964]);
  expect(got("lag jaa gale")).toEqual(["Lag Ja Gale Se Phir", 1964]);
  expect(got("Bom Diggy")).toEqual(["Bom Diggy Diggy", 2018]);
  expect([got("Kesariya")[0], got("Phir Se")[0], got("Tum Hi Ho")[0], got("Tere Bina")[1], got("Pehla Nasha")[0], got("Roja")[0]]).toEqual(["Kesariya", "Phir Se", "Tum Hi Ho", 2006, "Pehla Nasha", "Roja"]);
});
