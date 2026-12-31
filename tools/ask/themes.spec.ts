// What the fourth trial found, 31 December 2026: a page that shows a mood for a theme and does not say so, and names of songs that were read the wrong way round.
// The plans are those that the real model gave. The lists are the real ones. No model is asked here.
import { beforeAll, describe, expect, it } from "vitest";
import { fresh } from "../../site/src/ask/beside.ts";
import { hintsIn, leftOutOf, meansOne, titleIn } from "../../site/src/ask/heard.ts";
import OCCASIONS from "../../site/src/ask/occasions.json" with { type: "json" };
import { type Call, EMPTY, type Plan } from "../../site/src/ask/shapes.ts";
import { SEARCHES, type Tools } from "../../site/src/ask/tools.ts";
import { type Asked, begin, type Happening, turn } from "../../site/src/ask/turn.ts";
import { openAll } from "./exam.ts";

let tools: Tools;
beforeAll(async () => { ({ tools } = await openAll(new Set(SEARCHES))); }, 60_000);
const TODAY = Date.UTC(2026, 11, 31);
const ask = async (asked: Asked, plan: Partial<Plan> = {}, say = "") => {
  const all: Happening[] = [], calls: Call[] = [], send = async (call: Call) => {
    calls.push(call);
    const lines = call.step === "plan" ? [{ is: "plan", plan: { ...EMPTY, ...plan }, vector: "", model: "" }] : [{ is: "order", songs: call.songs.slice(-8), own: false }, { is: "say", text: say }];
    return new Response([...lines, { is: "end", calls: 1, ms: 1, units: 1 }].map((l) => `${JSON.stringify(l)}\n`).join(""));
  };
  for await (const h of turn(asked, { tools, send, sid: "6f1c2f5e-3f0b-4a55-9d53-0d6b1c1f7a11", now: () => TODAY })) all.push(h);
  const cards = all.flatMap((h) => (h.is === "songs" ? h.songs : [])), end = all.at(-1), song = (row: number) => tools.lib.shop.song(row);
  return {
    cards, rows: cards.map((c) => c.row), songs: cards.map((c) => song(c.row)), titles: cards.map((c) => song(c.row).title), calls, says: all.flatMap((h) => (h.is === "sentence" ? [h] : []))[0], sorry: all.flatMap((h) => (h.is === "sorry" ? [h] : []))[0],
    question: all.flatMap((h) => (h.is === "question" ? [h] : []))[0], talk: end?.is === "end" ? end.talk : null,
  };
};
const by = (row: number) => tools.lib.shop.song(row).singers.map((k) => tools.lib.places.singers[k]);

describe("songs that shall not come are no start for others", () => {
  const KK: Partial<Plan> = { speech: "hinglish", singers: ["KK"], like: "Bas Yaaron", same: ["singer"], taste: true };
  it("KK, but not Yaaron and Pal", async () => {
    const got = await ask({ wish: "kk ke gaane lagao na, bas yaaron aur pal chhod ke.. wo roz sunta hu" }, KK);
    expect(got.rows).toHaveLength(5);
    for (const row of got.rows) expect(by(row)).toContain("KK");
    expect(got.titles.join()).not.toMatch(/Yaaron|\bPal\b/);
    // It lasts for what comes after
    if (!got.talk) throw new Error("no talk");
    const more = await ask({ more: true, talk: got.talk }, {});
    expect(more.rows).toHaveLength(5);
    expect(more.titles.join()).not.toMatch(/Yaaron|\bPal\b/);
  });
  it.each<[string, Partial<Plan>, RegExp]>([
    ["arijit songs except Tum Hi Ho and Channa Mereya", { singers: ["Arijit Singh"], like: "Tum Hi Ho" }, /Tum Hi Ho|Channa Mereya/],
    ["Rockstar ke gaane, Kun Faya Kun nahi", { speech: "hinglish", films: ["Rockstar"], title: "Kun Faya Kun" }, /Kun Faya/],
    ["केके के गाने, पल छोड़ के", { speech: "hi", singers: ["KK"] }, /\bPal\b/],
  ])("%s", async (wish, plan, gone) => {
    const got = await ask({ wish }, plan);
    expect(got.rows.length).toBeGreaterThanOrEqual(3);
    expect(got.titles.join()).not.toMatch(gone);
  });
  it("the same film as a song, without that song", async () => {
    const got = await ask({ wish: "songs from the same film as Tum Hi Ho, but not Tum Hi Ho" }, { like: "Tum Hi Ho", same: ["film"] });
    expect(got.rows).toHaveLength(5);
    expect(got.titles).toContain("Sunn Raha Hai");
    expect(got.titles.join()).not.toContain("Tum Hi Ho");
  });
  it("a song to start from stays one", async () => {
    for (const [wish, plan] of [["songs like Tum Hi Ho but not by Arijit Singh", { like: "Tum Hi Ho", notSingers: ["Arijit Singh"] }], ["tum hi ho jaisa gaana chahiye par arijit ka nahi", { like: "Tum Hi Ho", notSingers: ["Arijit Singh"], speech: "hinglish" }]] as [string, Partial<Plan>][]) {
      const got = await ask({ wish }, { ...plan, taste: true });
      expect(got.rows).toHaveLength(5);
      expect(got.talk?.plan.like).toBe("Tum Hi Ho");
      expect(got.talk?.nots?.songs ?? []).toEqual([]);
    }
  });
});

describe("a vague wish gets songs at once, and the question under them", () => {
  it("kuch accha sa suna do, and other songs the second time", async () => {
    const plan: Partial<Plan> = { kind: "unclear", speech: "hinglish", taste: true }, one = await ask({ wish: "kuch accha sa suna do yaar" }, plan);
    expect(one.rows).toHaveLength(5);
    expect(one.songs.every((s) => s.language === "hi" || s.language === "ur")).toBe(true);
    expect(one.rows.every((row) => tools.wellKnown(row))).toBe(true);
    expect(new Set(one.songs.map((s) => s.singers[0])).size).toBeGreaterThanOrEqual(4);
    expect(one.question).toMatchObject({ beside: true });
    expect(one.says).toMatchObject({ ai: false, text: "Shuruaat ke liye kuch mashhoor gaane." });
    expect(one.calls.map((c) => c.step)).toEqual(["plan"]); // nothing to choose, so no model is asked again
    if (!one.talk) throw new Error("no talk");
    const two = await ask({ wish: "nahi yaar ye wale nahi, kuch aur dikhao", talk: one.talk }, plan);
    expect(two.rows).toHaveLength(5);
    expect(two.rows.filter((row) => one.rows.includes(row))).toEqual([]);
    // A tap on the question is an answer to it
    const choice = one.question?.question.choices[0];
    if (!choice) throw new Error("no choice");
    expect((await ask({ choice, talk: one.talk })).rows).toHaveLength(5);
  });
  it("a wish that was not understood gets songs too, and hears that it was not", async () => {
    for (const wish of ["songs of the year 99999999999", "songs by Buy Now At evil.example"]) expect((await ask({ wish }, { kind: "unclear" })).says?.text).toBe("I did not understand all of that. To begin with, a few well known songs.");
  });
  it("who means one certain song, or asks for questions, gets the question first", async () => {
    for (const wish of ["songs like the one from that movie", "वो वाला गाना", "उसका नया गाना चलाओ"]) {
      expect(meansOne(wish)).toBe(true);
      expect((await ask({ wish }, { kind: "unclear" })).rows).toEqual([]);
    }
    const asked = await ask({ choice: { is: "any" }, talk: begin() });
    expect(asked.question).toMatchObject({ beside: false });
    for (const wish of ["play something", "koi bhi gana", "kuch bhi laga do", "गाना"]) expect(meansOne(wish)).toBe(false);
  });
});

describe("a title in a wish that a model took for something else", () => {
  it.each([
    ["आज फिर मरने का इरादा है, आज फिर जीने की तमन्ना है.. ये गाना है क्या?", "hi", /Jeene Ki Tamanna/i], ["tujhe dekha to ye jaana sanam, ye gaana hai kya?", "hinglish", /Tujhe Dekha/i],
  ] as const)("%s", async (wish, speech, title) => {
    const got = await ask({ wish }, { kind: "other", speech });
    expect(got.titles[0]).toMatch(title);
    expect(got.sorry).toBeUndefined();
  });
  it("and no title where there is none", async () => {
    for (const wish of ["दिल्ली से जयपुर वाली ट्रेन कल सुबह कितने बजे है?", "book me a cab to the airport", "who will win the election", "what is the weather today", "mera resume likh do", "is this song good?", "bitcoin lena chahiye kya abhi", "सिर दर्द में कौन सी दवा लूँ"]) {
      expect([wish, titleIn(wish, tools.names)]).toEqual([wish, ""]);
      expect((await ask({ wish }, { kind: "other" })).sorry).toMatchObject({ why: "other" });
    }
  });
});

describe("themes", () => {
  it("every song of our own lists is in the list, and only once", () => {
    for (const [day, songs] of Object.entries(OCCASIONS)) {
      const rows = songs.map(([title = "", film = ""]) => tools.names.song(title, film));
      expect([day, songs.filter((_, i) => (rows[i] ?? -1) < 0)]).toEqual([day, []]);
      expect(new Set(rows).size).toBe(rows.length);
    }
  });
  it.each<[string, Partial<Plan>, string, number]>([
    ["baby wont sleep since 1 hr!! any soft lori type songs", { moods: ["calm"], taste: true }, "lullaby", 3],
    ["first month in hostel n missing maa and ghar ka khana 🥺 songs for this", { moods: ["sad", "wedding"], words: "maa mother ghar ka khana home food", taste: true }, "mother", 3],
    ["कॉलेज के दोस्तों की बहुत याद आ रही है, वैसा कोई गाना", { speech: "hi", moods: ["sad", "happy"], words: "college friends", taste: true }, "friends", 3],
    ["didi ki bidaai ka video bana rha hu, emotional sa gaana suggest kro background k liye", { speech: "hinglish", moods: ["sad", "heartbreak", "classical"], words: "didi bidaai", taste: true }, "bidaai", 2],
    ["माँ के लिए कोई गाना", { speech: "hi", moods: ["family"], taste: true }, "mother", 3],
    ["ghar ki yaad aa rahi h", { speech: "hinglish", moods: ["sad"], taste: true }, "home", 3],
    ["songs about friendship", { moods: ["happy"], words: "friendship", taste: true }, "friends", 3],
  ])("%s", async (wish, plan, hint, least) => {
    expect(hintsIn(wish, { ...EMPTY, ...plan })).toContain(hint);
    const got = await ask({ wish }, plan, "We found some sad and wedding songs for you."), n = got.rows.filter((row) => tools.stands(row, hint)).length;
    expect(got.rows).toHaveLength(5);
    expect([got.titles, n >= least]).toEqual([got.titles, true]);
    expect(got.says?.ai).toBe(false);
    expect(tools.stands(got.rows[0] ?? -1, hint) || hint === "mother").toBe(true);
    if (n < 5 && hint !== "mother") expect(got.says?.text).toContain(`${n}`);
    if (hint === "bidaai") expect(got.rows.flatMap(tools.moods)).not.toContain("heartbreak");
  });
  it.each<[string, string[]]>([
    ["meri behen ki shaadi hai", ["wedding"]], ["songs my mom likes", []], ["dosto ke sath party", []], ["drive with friends", []], ["mom ke birthday ke liye gaane", ["birthday"]], ["lorie songs", []], ["songs for my mom's drive", []],
    ["no lullaby please", []], ["sister ki vidai", ["bidaai"]], ["लोरी सुनाओ", ["lullaby"]],
  ])("%s", (wish, hints) => { expect(hintsIn(wish, EMPTY)).toEqual(hints); });
  it("the gym: driving songs, nothing gentle, no English, and it says that it does not know how fast they are", async () => {
    const got = await ask({ wish: "gym ka playlist chahiye bhai full josh wala, english nahi chalega" }, { speech: "hinglish", languages: ["en"], moods: ["sad", "happy", "patriotic"], taste: true }, "Hamein kuch sad, happy aur patriotic gaane mile hain.");
    expect(got.rows).toHaveLength(5);
    for (const row of got.rows) {
      expect(tools.moods(row).some((m) => ["party", "inspiring", "rap"].includes(m))).toBe(true);
      expect(tools.moods(row).filter((m) => ["calm", "sad", "heartbreak", "ghazal", "romantic"].includes(m))).toEqual([]);
    }
    expect(got.songs.every((s) => s.language !== "en" && s.language !== "wo")).toBe(true);
    expect(got.says).toMatchObject({ ai: false, text: expect.stringContaining("kitna tez hai") });
  });
  it("a theme that we have nothing for is said, and nothing sounds as if it had been followed", async () => {
    for (const [wish, plan] of [["songs about cricket", { words: "cricket", taste: true }], ["exam ke baare mein gaane", { speech: "hinglish", words: "exam", taste: true }], ["songs about my village", { words: "village gaon", moods: ["happy"], taste: true }]] as [string, Partial<Plan>][]) {
      expect(leftOutOf(wish, { ...EMPTY, ...plan })).toContain("theme");
      const got = await ask({ wish }, plan, "Here are happy songs for you."), text = `${got.says?.text}${got.sorry?.text}`;
      expect(text).toMatch(/what a song is about|kis baare mein/);
      expect(text).not.toMatch(/fit best|sabse achhe/);
    }
    for (const wish of ["songs about love", "songs about heartbreak", "sad songs", "songs on repeat"]) expect([wish, leftOutOf(wish, { ...EMPTY, taste: true }).includes("theme")]).toEqual([wish, false]);
  });
  it("a sentence of a model may not name moods that the songs do not have", async () => {
    const wish = "sunidi chauhan ka koi dhamakedar gaana do", plan: Partial<Plan> = { speech: "hinglish", moods: ["happy", "devotional"], singers: ["Sunidhi Chauhan"], taste: true };
    const got = await ask({ wish }, plan, "Hamein {who} ke kuch happy aur devotional gaane mile hain."), devotional = got.rows.filter((row) => tools.moods(row).includes("devotional")).length;
    expect(got.rows).toHaveLength(5);
    expect(got.says?.ai).toBe(devotional > 0);
    expect((await ask({ wish: "sad songs" }, { moods: ["sad"], taste: true }, "I found some sad songs for you.")).says).toMatchObject({ ai: true });
  });
});

describe("new means new", () => {
  it.each([
    ["dying to hear some new tamil songs, what came out lately", true], ["naye punjabi gaane", true], ["latest hindi songs", true], ["abhi ke gaane", true], ["नए गाने सुनाओ", true], ["recent telugu songs", true], ["new gujarati songs", true], ["new romantic hindi songs", true], ["new party in town", false],
    ["i am new to hindi music", false], ["new year party songs", false], ["nayi dulhan ke liye gaane", false], ["songs for my new car", false], ["naye nahi chahiye", false], ["not new ones", false], ["songs from 2015", false], ["old hindi songs", false], ["road trip, old n new both ok", false],
  ])("%s", (wish, is) => { expect(fresh(wish as string)).toBe(is); });
  it("the last two years first", async () => {
    const got = await ask({ wish: "dying to hear some new tamil songs, what came out lately" }, { languages: ["ta"], from: 2020, taste: true });
    expect(got.rows).toHaveLength(5);
    expect(got.songs.every((s) => s.year >= 2025 && s.language === "ta")).toBe(true);
    expect(got.says?.text).toContain("2025");
  });
  it("too few: older ones after them, and it says so", async () => {
    const got = await ask({ wish: "new gujarati songs" }, { languages: ["gu"], taste: true });
    expect(got.songs.length).toBeGreaterThanOrEqual(3);
    expect(got.songs.every((s) => s.language === "gu")).toBe(true);
    const years = got.songs.map((s) => s.year), old = years.findIndex((y) => y < 2025);
    expect(old).toBeGreaterThanOrEqual(0);
    expect(years.slice(old).every((y) => y < 2025)).toBe(true);
    expect(got.says?.text).toContain("some are older");
  });
  it("the last 5-6 years are counted from today", async () => {
    const got = await ask({ wish: "romantic telugu songs, only from last 5-6 years" }, { languages: ["te"], from: 2018, to: 2024, moods: ["romantic"], taste: true });
    expect(got.rows).toHaveLength(5);
    expect(got.songs.every((s) => s.year >= 2020)).toBe(true);
  });
});

describe("cards and further wishes", () => {
  it("no card says that something is unknown which another line of it names", async () => {
    const one = await ask({ wish: "jagjit singh gazals pls" }, { languages: ["ur"], moods: ["ghazal"], singers: ["Jagjit Singh"] });
    const two = await ask({ wish: "sad songs with bidaai", }, { moods: ["sad", "heartbreak"], words: "bidaai", taste: true });
    for (const card of [...one.cards, ...two.cards]) if (tools.moods(card.row).length) expect(card.unsure).not.toContain("mood");
  });
  it("more by the same music director: whoever made the songs that were shown", async () => {
    const plan: Partial<Plan> = { films: ["Swades"] }, one = await ask({ wish: "songs from swades movie" }, plan);
    if (!one.talk) throw new Error("no talk");
    const two = await ask({ wish: "more by the same music director pls", talk: one.talk }, plan);
    expect(two.rows).toHaveLength(5);
    expect(two.talk?.plan.composers).toEqual(["A. R. Rahman"]);
    expect(two.titles.filter((t) => one.titles.includes(t))).toEqual([]);
    const other = await ask({ wish: "same composer, other film", talk: one.talk }, plan);
    expect(other.rows).toHaveLength(5);
    expect(other.songs.some((s) => one.songs.some((o) => o.film === s.film))).toBe(false);
  });
  it("a language without any song is named", async () => {
    expect((await ask({ wish: "sambalpuri ya odia gaane hai kya aapke paas" }, { speech: "hinglish", languages: ["or"] })).sorry?.text).toBe("Jahan tak mujhe pata hai, Odia mein koi gaana mere paas nahi hai.");
  });
});
