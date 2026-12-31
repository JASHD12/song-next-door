// What the fifth trial found, 31 December 2026: a film that only says which song is meant, a "not" that hit the singer in place of the title, a mood that nobody
// named, a day whose songs did not come, and two films with one name. The plans are those that the real model gave. The lists are the real ones. No model is asked here.
import { beforeAll, describe, expect, it } from "vitest";
import { type Call, EMPTY, type Plan } from "../../site/src/ask/shapes.ts";
import { SEARCHES, type Tools } from "../../site/src/ask/tools.ts";
import { type Asked, type Happening, turn } from "../../site/src/ask/turn.ts";
import { openAll } from "./exam.ts";

let tools: Tools;
beforeAll(async () => { ({ tools } = await openAll(new Set(SEARCHES))); }, 60_000);
const ask = async (asked: Asked, plan: Partial<Plan> = {}, say = "") => {
  const all: Happening[] = [], calls: Call[] = [], send = async (call: Call) => {
    calls.push(call);
    const lines = call.step === "plan" ? [{ is: "plan", plan: { ...EMPTY, ...plan }, vector: "", model: "" }] : [{ is: "order", songs: call.songs.slice(-8), own: false }, { is: "say", text: say }];
    return new Response([...lines, { is: "end", calls: 1, ms: 1, units: 1 }].map((l) => `${JSON.stringify(l)}\n`).join(""));
  };
  for await (const h of turn(asked, { tools, send, sid: "6f1c2f5e-3f0b-4a55-9d53-0d6b1c1f7a11", now: () => Date.UTC(2026, 11, 31) })) all.push(h);
  const cards = all.flatMap((h) => (h.is === "songs" ? h.songs : [])), end = all.at(-1), { shop, places } = tools.lib, songs = cards.map((c) => shop.song(c.row));
  const talk = end?.is === "end" ? end.talk : null;
  if (!talk) throw new Error("no talk");
  return {
    cards, songs, talk, plan: talk.plan, titles: songs.map((s) => s.title), films: songs.map((s) => places.films[s.film] ?? ""), by: songs.map((s) => s.singers.map((k) => places.singers[k] ?? "")),
    moods: cards.map((c) => tools.moods(c.row)), says: all.flatMap((h) => (h.is === "sentence" ? [h.text] : []))[0] ?? "",
  };
};

describe("a film beside a song may only say which song is meant", () => {
  const T: Partial<Plan> = { like: "Tum Se Hi", by: "Jab We Met", same: ["film"] };
  it.each<[string, Partial<Plan>]>([
    ["songs like Tum Se Hi from Jab We Met", T], ["something like Tum Se Hi from the film Jab We Met", T], ["songs similar to Tum Se Hi of Jab We Met", T], ["more with the vibe of Tum Se Hi from the movie Jab We Met", T], ["songs like Tum Se Hi (Jab We Met)", T],
    ["Jab We Met ke Tum Se Hi jaise gaane", T], ["Jab We Met ka Tum Se Hi jaisa kuch", T], ["jab we met wala tum se hi jaisa gaana sunao", T], ["film Jab We Met ke gaane Tum Se Hi jaisa", T], ["Tum Se Hi from Jab We Met jaise gaane", T],
    ["जब वी मेट के तुम से ही जैसे गाने", T], ["फ़िल्म जब वी मेट के गाने तुम से ही जैसा कुछ सुनाओ", T],
    ["songs like Tum Se Hi from Jab We Met", { like: "Tum Se Hi", films: ["Jab We Met"] }],
  ])("%s", async (wish, plan) => {
    const got = await ask({ wish }, plan);
    expect(got.plan).toMatchObject({ like: "Tum Se Hi", by: "Jab We Met", same: [], films: [] });
    expect(got.songs).toHaveLength(5);
    expect(new Set(got.films).size).toBeGreaterThan(1);
  });
  it.each<[string, Partial<Plan>]>([
    ["songs from the same film as Tum Se Hi", T], ["more from the same movie as Tum Se Hi from Jab We Met", T], ["songs like Tum Se Hi from Jab We Met, from the same film", T], ["other songs from Jab We Met, like Tum Se Hi", T], ["Tum Se Hi wali film ke aur gaane", T],
    ["Tum Se Hi jis film mein hai uske gaane", T], ["Jab We Met ke gaane, Tum Se Hi jaise", T], ["usi film ke gaane jisme Tum Se Hi hai", T], ["तुम से ही वाली फ़िल्म के और गाने", T], ["songs of the film with Tum Se Hi", T],
    ["songs from Jab We Met like Tum Se Hi", T], ["Jab We Met songs like Tum Se Hi", { like: "Tum Se Hi", films: ["Jab We Met"] }],
  ])("the same film is meant: %s", async (wish, plan) => { expect(new Set((await ask({ wish }, plan)).films)).toEqual(new Set(["Jab We Met"])); });
});

describe("a \"not\" beside a title does not mean the singer", () => {
  const LUCKY: Partial<Plan> = { notSingers: ["Lucky Ali"] };
  it.each<string>([
    "lucky ali ke gaane laga do yaar, bas ek pal ka jeena mat lagana bahut sun liya", "Lucky Ali songs but not Ek Pal Ka Jeena, heard it too often", "play some songs by Lucky Ali, without Ek Pal Ka Jeena", "lucky ali's songs except Ek Pal Ka Jeena",
    "lucky ali ka koi gaana, ek pal ka jeena mat bajana", "लकी अली के गाने लगाओ, एक पल का जीना मत लगाना", "ek pal ka jeena mat lagao, lucky ali ke dusre gaane",
  ])("%s", async (wish) => {
    const got = await ask({ wish }, LUCKY);
    expect(got.plan).toMatchObject({ singers: ["Lucky Ali"], notSingers: [] });
    expect(got.songs).toHaveLength(5);
    for (const by of got.by) expect(by).toContain("Lucky Ali");
    expect(got.titles.join()).not.toMatch(/Ek Pal Ka Jeena/i);
  });
  it("one word of a name, a title of one word, and a film", async () => {
    const kk = await ask({ wish: "KK ke gaane lagao, Pal nahi" }, { notSingers: ["KK"] });
    expect([kk.plan.singers, /\bPal\b/.test(kk.titles.join())]).toEqual([["KK"], false]);
    const arijit = await ask({ wish: "arijit songs please but not tum hi ho" }, { notSingers: ["Arijit Singh"] });
    expect([arijit.plan.singers, /Tum Hi Ho/.test(arijit.titles.join())]).toEqual([["Arijit Singh"], false]);
    const film = await ask({ wish: "Rockstar ke gaane, Kun Faya Kun nahi" }, { notFilms: ["Rockstar"] });
    expect([new Set(film.films), /Kun Faya/.test(film.titles.join())]).toEqual([new Set(["Rockstar"]), false]);
  });
  it.each<[string, Partial<Plan>]>([
    ["songs like O Sanam but not by Lucky Ali", { like: "O Sanam" }], ["O Sanam jaise gaane, par Lucky Ali ke nahi", { like: "O Sanam" }], ["O Sanam jaisa kuch, lucky ali ke gaane mat lagana", { like: "O Sanam" }], ["ओ सनम जैसे गाने, लकी अली के नहीं", { like: "O Sanam" }],
    ["lucky ali ke gaane bahut sun liye, ab kuch aur", { moods: ["happy"] }], ["no Lucky Ali songs and not Ek Pal Ka Jeena", { moods: ["happy"] }], ["hindi songs, not O Sanam, not Lucky Ali", { languages: ["hi"] }], ["bored of lucky ali songs, and no ek pal ka jeena", { moods: ["happy"] }],
    ["lucky ali ke gaane bahut sun liye, ek pal ka jeena bhi mat lagana", { moods: ["happy"] }],
  ])("the singer is meant: %s", async (wish, plan) => {
    const got = await ask({ wish }, { ...plan, ...LUCKY });
    expect(got.plan).toMatchObject({ singers: [], notSingers: ["Lucky Ali"] });
    expect(got.by.flat()).not.toContain("Lucky Ali");
  });
});

describe("a follow-up about time keeps the mood", () => {
  const first = "feeling low since morning but dont want sad songs, cheer me up", LOW: Partial<Plan> = { notLanguages: ["ur"], moods: ["happy", "classical"], taste: true };
  it.each<[string, string[]]>([
    ["something older maybe, 90s types", ["happy", "classical"]], ["something older maybe, 90s types", ["classical"]], ["aur purane, 90s ke", ["romantic"]], ["thoda purana", ["calm", "classical"]], ["कुछ और पुराना", ["classical"]], ["older", []],
  ])("%s, and the model says %j", async (wish, moods) => {
    const { talk } = await ask({ wish: first }, LOW), then = await ask({ wish, talk }, { ...LOW, to: 1999, moods });
    expect([talk.plan.moods, then.plan.moods]).toEqual([["happy"], ["happy"]]);
    expect(then.songs).toHaveLength(5);
    for (const [i, s] of then.songs.entries()) { expect(s.year).toBeLessThan(2000); expect(then.moods[i]?.length ? then.moods[i] : ["happy"]).toContain("happy"); }
  });
  it("whoever names a mood gets it, and classical music for the asking", async () => {
    const { talk } = await ask({ wish: first }, LOW), mood = async (wish: string, moods: string[]) => (await ask({ wish, talk }, { ...LOW, to: 1999, moods })).plan.moods;
    expect(await mood("something older, romantic", ["romantic"])).toEqual(["romantic"]);
    expect(await mood("something older and classical", ["happy", "classical"])).toEqual(["happy", "classical"]);
    expect(await mood("90s ke dard bhare", ["sad"])).toEqual(["sad"]);
    expect(await mood("older, to help me sleep", ["calm"])).toEqual(["calm"]);
    for (const wish of ["calm classical music", "raag based peaceful songs", "शांत शास्त्रीय संगीत", "carnatic songs, calm", "slow sitar music", "bharatanatyam practice, something calm"]) expect([wish, (await ask({ wish }, { moods: ["calm", "classical"], taste: true })).plan.moods]).toEqual([wish, ["calm", "classical"]]);
    // It is all that the model has understood, so it stays
    expect((await ask({ wish: "songs for my grandfather's concert" }, { moods: ["classical"], taste: true })).plan.moods).toEqual(["classical"]);
  });
});

describe("songs for a day come, whatever mood the model writes down", () => {
  const OURS = /Ganesh|Ganpati|Gajanana|Mourya|Moraya|Shambhu Sutaya/i;
  it.each<[string, Partial<Plan>]>([
    ["घर पे गणपति बिठाए हैं, नाचने वाले बप्पा के गाने लगाओ, आरती नहीं चाहिए", { speech: "hi", languages: ["hi"], notLanguages: ["ur"], moods: ["happy"], taste: true }],
    ["ganpati songs for dancing, no aarti", { moods: ["happy"], taste: true }], ["bappa ke gaane bajao, aarti nahi", { speech: "hinglish", moods: ["inspiring"], taste: true }], ["ganpati visarjan dance songs without aarti", { languages: ["hi"], moods: ["party"], taste: true }],
  ])("%s", async (wish, plan) => {
    const got = await ask({ wish }, plan);
    expect(got.songs).toHaveLength(5);
    for (const title of got.titles) expect(title).toMatch(OURS);
    expect(got.titles.join()).not.toMatch(/Aarti|Jai Ganesh Deva/);
    expect(got.says).not.toMatch(/गणपति वाल|Ganpati|Ganesh Chaturthi/);
  });
  it("for dancing the ones that our labels call party songs come first", async () => {
    const got = await ask({ wish: "घर पे गणपति बिठाए हैं, नाचने वाले बप्पा के गाने लगाओ, आरती नहीं चाहिए" }, { speech: "hi", languages: ["hi"], moods: ["happy"], taste: true });
    for (const moods of got.moods.slice(0, 3)) expect(moods).toContain("party");
  });
  it("the aarti comes for the asking, and other days work too", async () => {
    expect((await ask({ wish: "ganpati aarti" }, { moods: ["devotional"], taste: true })).titles.join()).toMatch(/Aarti/);
    const holi = await ask({ wish: "holi ke gaane" }, { speech: "hinglish", moods: ["romantic"], taste: true });
    expect(holi.cards.filter((c) => c.reasons.some((r) => r.is === "occasion"))).toHaveLength(5);
    // A mood that the wish itself names still counts
    expect((await ask({ wish: "sad holi songs" }, { moods: ["sad"], taste: true })).plan.moods).toEqual(["sad"]);
  });
});

describe("angry and loud is not funny", () => {
  it.each<[string, Partial<Plan>]>([
    ["boss pe itna gussa aa rha h, kuch zordar loud bajao", { speech: "hinglish", moods: ["funny"], taste: true }], ["so angry at my boss right now, play something", { moods: ["funny"], taste: true }], ["बॉस पर बहुत गुस्सा आ रहा है, कुछ ज़ोरदार बजाओ", { speech: "hi", moods: ["funny"], taste: true }],
    ["kuch zordar bajao yaar, full loud", { speech: "hinglish", moods: ["funny"], taste: true }],
    ["full gusse mein hu, koi loud gaana", { speech: "hinglish", taste: true }],
  ])("%s", async (wish, plan) => {
    const got = await ask({ wish }, plan);
    expect(got.plan.moods).toEqual(["party", "rap"]);
    expect(got.songs).toHaveLength(5);
    for (const moods of got.moods) { expect(moods.some((m) => m === "party" || m === "rap")).toBe(true); expect(moods.filter((m) => ["funny", "calm", "sad", "heartbreak", "ghazal", "romantic"].includes(m))).toEqual([]); }
    expect(got.says).not.toMatch(/funny|मज़ाक/i);
    expect(got.says).toMatch(/how fast or hard|kitna tez|कितना तेज़/);
  });
  it("loud by itself changes nothing, and nobody is told that we don't know it", async () => {
    const got = await ask({ wish: "loud rap songs" }, { moods: ["rap"], taste: true }, "Some rap songs for you.");
    expect([got.plan.moods, got.says]).toEqual([["rap"], "Some rap songs for you."]);
  });
  it("whoever wants to laugh, or to calm down, gets that", async () => {
    expect((await ask({ wish: "so angry, make me laugh" }, { moods: ["funny"], taste: true })).plan.moods).toEqual(["funny"]);
    expect((await ask({ wish: "gussa aa raha hai, kuch hasne wala sunao" }, { moods: ["funny"], taste: true })).plan.moods).toEqual(["funny"]);
    expect((await ask({ wish: "i am angry, calm me down" }, { moods: ["calm"], taste: true })).plan.moods).toEqual(["calm"]);
    expect((await ask({ wish: "funny songs, not too loud" }, { moods: ["funny"], taste: true })).plan.moods).toEqual(["funny"]);
  });
});

describe("the same film is more than the same name", () => {
  const row = (title: string, film: string) => tools.names.song(title, film);
  const reasons = async (a: number, b: number) => {
    const { title, film } = tools.lib.shop.song(b);
    await (tools as unknown as { next: (rows: number[]) => Promise<void> }).next([b]);
    return tools.reasons(a, tools.understand({ ...EMPTY, like: title, by: tools.lib.places.films[film] ?? "" })).map((r) => r.is);
  };
  it("Premam in Malayalam and Premam in Telugu are two", async () => {
    const like = row("Malare", "Premam"), evare = row("Evare", "Premam");
    expect([tools.lib.shop.song(like).language, tools.lib.shop.song(evare).language, tools.lib.shop.song(like).film === tools.lib.shop.song(evare).film]).toEqual(["ml", "te", true]);
    expect(await reasons(evare, like)).not.toContain("same film");
    expect([tools.oneFilm(evare, like), tools.oneFilm(row("Rockaankuthu", "Premam"), like)]).toEqual([false, true]); // a Tamil song in the Malayalam film, of the same year
    const got = await ask({ wish: "songs from the same film as Malare" }, { like: "Malare", by: "Premam", same: ["film"] });
    expect(got.titles).toHaveLength(5);
    expect(got.titles).not.toContain("Evare");
  });
  it("two films of one name and one language, many years apart", async () => {
    const of = (film: string, year: number) => { const r = tools.lib.shop.songs.findIndex((_, i) => { const s = tools.lib.shop.song(i); return tools.lib.places.films[s.film] === film && s.year === year; }); if (r < 0) throw new Error(`${film} ${year}`); return r; };
    expect(await reasons(of("Coolie No. 1", 1995), of("Coolie No. 1", 2020))).not.toContain("same film");
    expect(await reasons(of("Vikram", 1986), of("Vikram", 2022))).not.toContain("same film");
  });
});

it("no wish keeps the page busy with this, whatever is repeated in it", async () => {
  for (const part of ["Tum Se Hi from ", "Jab We Met ke ", "like Tum Se Hi film ", "gussa loud ", "ganpati aarti nahi ", "older maybe ", "film ke gaane "]) {
    const began = performance.now();
    await ask({ wish: part.repeat(300).slice(0, 300) }, { like: "Tum Se Hi", by: "Jab We Met", same: ["film"], moods: ["funny"], notSingers: ["Lucky Ali"] });
    expect([part, performance.now() - began < 2500]).toEqual([part, true]);
  }
});
