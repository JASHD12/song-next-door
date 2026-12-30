// What a wish says about the years beside a song: "from the same year as …" and "like … but older". The plans are those that the real model gave on
// 30 December 2026 on the test copy, where it wrote "film" for the year and "up to 1990" for "older". The lists are the real ones.
import { beforeAll, describe, expect, it } from "vitest";
import { type Call, cleanPlan, EMPTY, type Plan } from "../../site/src/ask/shapes.ts";
import { SEARCHES, type Tools } from "../../site/src/ask/tools.ts";
import { type Asked, type Happening, turn } from "../../site/src/ask/turn.ts";
import { besideIn, signed } from "../../site/src/ask/beside.ts";
import { standIn } from "../../worker/test/stand-in.ts";
import { openAll, server } from "./exam.ts";

const SAME_YEAR: Partial<Plan> = { languages: ["ta"], from: 2013, to: 2013, like: "Tum Hi Ho", same: ["film"] };
const OLDER: Partial<Plan> = { to: 1990, like: "Kesariya", taste: true };
const KESARIYA = 1635014240;

let tools: Tools, texts: string[];
beforeAll(async () => { ({ tools, texts } = await openAll(new Set(SEARCHES))); }, 60_000);

/** A server that answers with this plan and leaves the choice to our own order: also what one with an old kept plan does */
const ask = async (asked: Asked, plan: Partial<Plan>) => {
  const all: Happening[] = [], calls: Call[] = [], send = async (call: Call) => {
    calls.push(call);
    return new Response([...(call.step === "plan" ? [{ is: "plan", plan: { ...EMPTY, ...plan }, vector: "", model: "" }] : []), { is: "end", calls: 1, ms: 1, units: 1 }].map((l) => `${JSON.stringify(l)}\n`).join(""));
  };
  for await (const h of turn(asked, { tools, send, sid: "6f1c2f5e-3f0b-4a55-9d53-0d6b1c1f7a11" })) all.push(h);
  const songs = all.flatMap((h) => (h.is === "songs" ? h.songs : [])), end = all.at(-1);
  return { songs, facts: songs.map(({ row }) => tools.lib.shop.song(row)), sorry: all.find((h) => h.is === "sorry"), talk: end?.is === "end" ? end.talk : null, calls };
};

describe("the same year as a song", () => {
  it.each([
    "tamil songs from the same year as Tum Hi Ho", "Tamil songs that came out the year Tum Hi Ho was released", "tamil songs, same release year as Tum Hi Ho",
    "tum hi ho jis saal aaya us saal ke tamil gaane", "Tum Hi Ho wale saal ke tamil gaane", "usi saal ke tamil gaane jab Tum Hi Ho aaya tha", "same year ke tamil gaane jaise Tum Hi Ho",
    "तुम ही हो वाले साल के तमिल गाने", "जिस साल तुम ही हो आया, उसी साल के तमिल गाने",
  ])("%s", async (wish) => {
    const { facts, sorry } = await ask({ wish }, SAME_YEAR);
    expect(sorry).toBeUndefined();
    expect(facts.map((s) => [s.language, s.year])).toEqual(Array(5).fill(["ta", 2013]));
  });

  it("the year is that of our list, whatever a model thinks, and the film stays if the wish says it too", async () => {
    expect((await ask({ wish: "tamil songs from the same year as Tum Hi Ho" }, { ...SAME_YEAR, from: 0, to: 2011 })).facts.map((s) => s.year)).toEqual(Array(5).fill(2013));
    expect((await ask({ wish: "songs of the same film and the same year as Tum Hi Ho" }, { ...SAME_YEAR, languages: [] })).talk?.plan.same).toEqual(["film", "year"]);
    expect((await ask({ wish: "same singer and year as Tum Hi Ho" }, { ...SAME_YEAR, languages: [], same: ["singer"] })).talk?.plan.same).toEqual(["singer", "year"]);
    expect((await ask({ wish: "tamil film songs from the same year as Tum Hi Ho" }, SAME_YEAR)).talk?.plan.same).toEqual(["year"]);
  });
});

describe("older than a song", () => {
  it.each([
    "like Kesariya but older", "older songs like Kesariya", "something like Kesariya, only a bit older", "songs that go with Kesariya but came out earlier",
    "Kesariya jaisa but purana", "kesariya jaise gaane par thode purane", "Kesariya se purane gaane, waise hi", "kesariya jaisa kuch, magar older",
    "केसरिया जैसा पर पुराना", "केसरिया से पुराने, वैसे ही गाने", "केसरिया जैसे गाने, लेकिन उससे पहले के",
  ])("%s", async (wish) => {
    const { songs, facts } = await ask({ wish }, OLDER);
    expect(songs).toHaveLength(5);
    for (const [i, s] of facts.entries()) {
      expect(s.year, s.title).toBeGreaterThan(0);
      expect(s.year, s.title).toBeLessThan(2022);
      expect(songs[i]?.reasons.some((r) => r.is === "often played with" && r.of === KESARIYA), s.title).toBe(true);
    }
  });

  it("newer in the same way", async () => {
    for (const wish of ["like Tum Hi Ho but newer", "Tum Hi Ho se naye gaane, waise hi", "तुम ही हो से नए, वैसे ही गाने"]) {
      const { songs, facts } = await ask({ wish }, { like: "Tum Hi Ho", from: 2020, taste: true });
      expect(facts.map((s) => s.year > 2013)).toEqual(Array(5).fill(true));
      expect(songs.filter((s) => s.reasons.some((r) => r.is === "often played with")).length, wish).toBeGreaterThanOrEqual(4);
    }
  });

  it("a further wish: the song is the one of the wish before, and older still is what the model says", async () => {
    const first = await ask({ wish: "like Kesariya" }, { like: "Kesariya", taste: true }), then = first.talk ?? undefined;
    const second = await ask({ wish: "but older", ...(then ? { talk: then } : {}) }, OLDER);
    expect(second.talk?.plan.to).toBe(2021);
    const third = await ask({ wish: "even older", ...(second.talk ? { talk: second.talk } : {}) }, { ...OLDER, to: 1999 });
    expect(third.talk?.plan.to).toBe(1999);
  });

  it("a year that we do not know is said, not guessed", async () => {
    const row = tools.lib.file.songs.findIndex(([, title], i) => i < tools.lib.shop.shipped && tools.year(i) === 0 && title.length > 5 && tools.names.song(title) === i), title = tools.lib.shop.song(row).title;
    expect((await ask({ wish: `like ${title} but older` }, { ...OLDER, like: title })).sorry).toMatchObject({ why: "unknown" });
  });
});

it.each<[ReturnType<typeof besideIn>, string[]]>([
  ["same", ["same year as Kesariya", "the year Kesariya came out", "Kesariya ke saal ke gaane", "केसरिया जिस साल आया", "एक ही साल के गाने जैसे केसरिया"]],
  ["older", ["songs from before Kesariya came out", "Kesariya se pehle ke gaane", "केसरिया से पहले के गाने", "kesariya jaisa, usse thoda purana", "older than Kesariya", "like Kesariya, but a little older please"]],
  ["newer", ["newer than Kesariya", "songs from after Kesariya", "Kesariya ke baad ke gaane", "केसरिया के बाद के गाने", "like Kesariya but more recent"]],
  ["new", ["Kesariya jaisa par naya", "केसरिया जैसा लेकिन कुछ नया"]],
  [null, ["Kesariya", "Kesariya ke baad kya sunu", "what should I play after Kesariya", "something to hear before Kesariya", "sone se pehle Kesariya jaise gaane", "older version of Kesariya", "the song I heard earlier, like Kesariya",
    "Kesariya aur purane gaane", "Kesariya jaise gaane, usi film se", "like Kesariya for older people", "Kesariya jaisa, purana nahi", "Kesariya se purane nahi", "केसरिया जैसा, पर पुराना नहीं", "इस साल के गाने, केसरिया जैसे", "pichle saal ke gaane, Kesariya jaise",
    "like Kesariya but older, from the nineties", "केसरिया जैसा पर पुराना, नब्बे के दशक का", "do saal purana gaana Kesariya jaisa"]],
])("%s", (is, wishes) => { for (const wish of wishes) expect([wish, besideIn(signed(wish, { ...EMPTY, like: "Kesariya" }))]).toEqual([wish, is]); });

it("a plan that our server has kept from before is as good: the page reads the years anew each time", async () => {
  const ai = standIn({ plan: () => OLDER }), send = server(ai, texts), years: number[][] = [];
  for (let i = 0; i < 2; i++) {
    for await (const h of turn({ wish: "like Kesariya but older" }, { tools, send, sid: "6f1c2f5e-3f0b-4a55-9d53-0d6b1c1f7a11" })) if (h.is === "songs") years.push(h.songs.map(({ row }) => tools.lib.shop.song(row).year));
  }
  expect(ai.asked.filter((a) => a.agent === "plan")).toHaveLength(1);
  expect(years).toHaveLength(2);
  for (const five of years) expect(five.length === 5 && five.every((y) => y > 1990 && y < 2022), String(five)).toBe(true);
});

describe("everything else stays as the model read it", () => {
  it.each<[string, Partial<Plan>]>([
    ["like Kesariya but from before 2005", { ...OLDER, to: 2004 }], ["like Kesariya but older than 2010", { ...OLDER, to: 2009 }], ["old songs like Kesariya", OLDER], ["purane gaane jaise Kesariya", OLDER],
    ["पल पल दिल के पास जैसा कुछ, पर नए ज़माने का", { like: "Pal Pal Dil Ke Paas", from: 2020 }], ["Kesariya jaisa par purane zamane ka", OLDER], ["wo lamhe wo baatein jaisa but naya, 2015 ke baad", { like: "Woh Lamhe Woh Baatein", from: 2016 }],
    ["songs like Kesariya for my older brother", { like: "Kesariya" }], ["like Kesariya, not older", { like: "Kesariya" }], ["is saal ke gaane, Kesariya jaise", { like: "Kesariya", from: 2026, to: 2026 }],
    ["same film as Tum Hi Ho", { like: "Tum Hi Ho", same: ["film"] }], ["same singer as Tum Hi Ho, from last year", { like: "Tum Hi Ho", same: ["singer"], from: 2025, to: 2025 }],
    ["older tamil songs", { languages: ["ta"], to: 1990 }], ["Purani Jeans jaise gaane", { like: "Purani Jeans" }], ["like Kesariya but not from the same year", { like: "Kesariya" }],
  ])("%s", async (wish, plan) => { expect((await ask({ wish }, plan)).talk?.plan).toEqual(cleanPlan({ ...EMPTY, ...plan })); });
});
