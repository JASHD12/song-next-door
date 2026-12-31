// The third trial with the real model, on 30 December 2026: a "not" was turned around, a named song did not come, and parts of a wish went missing without a word.
// The plans stand in for those of the model, the worse ones on purpose. The lists are the real ones.
import { beforeAll, describe, expect, it } from "vitest";
import { hintsIn, justWords, leftOutOf, withTitle, yearsMeant } from "../../site/src/ask/heard.ts";
import { claims, goneOn, read, withNots } from "../../site/src/ask/not.ts";
import { type Call, cleanPlan, EMPTY, type Plan } from "../../site/src/ask/shapes.ts";
import { checked, choiceText, looked, NO_NEED, whyOf } from "../../site/src/ask/tell.ts";
import { SEARCHES, type Tools } from "../../site/src/ask/tools.ts";
import { changes } from "../../site/src/ask/changes.ts";
import { type Asked, type Happening, type Talk, turn } from "../../site/src/ask/turn.ts";
import { openAll } from "./exam.ts";

let tools: Tools;
beforeAll(async () => { ({ tools } = await openAll(new Set(SEARCHES))); }, 60_000);
const p = (plan: Partial<Plan>): Plan => ({ ...EMPTY, ...plan });
const ask = async (asked: Asked, plan: Partial<Plan>, say = "Here are songs that suit you.") => {
  const all: Happening[] = [], calls: Call[] = [], send = async (call: Call) => {
    calls.push(call);
    const lines = call.step === "plan" ? [{ is: "plan", plan: p(plan), vector: "", model: "" }] : [{ is: "order", songs: call.songs.slice(-8), own: false }, { is: "say", text: say }];
    return new Response([...lines, { is: "end", calls: 1, ms: 1, units: 1 }].map((l) => `${JSON.stringify(l)}\n`).join(""));
  };
  for await (const h of turn(asked, { tools, send, sid: "6f1c2f5e-3f0b-4a55-9d53-0d6b1c1f7a11", now: () => Date.UTC(2026, 11, 30) })) all.push(h);
  const cards = all.flatMap((h) => (h.is === "songs" ? h.songs : [])), rows = cards.map(({ row }) => row), end = all.at(-1), of = <K extends Happening["is"]>(is: K) => all.find((h): h is Extract<Happening, { is: K }> => h.is === is);
  const songs = rows.map((row) => ({ ...tools.lib.shop.song(row), moods: tools.moods(row), names: tools.lib.shop.song(row).singers.map((k) => tools.lib.places.singers[k] ?? "") }));
  return { cards, rows, songs, says: of("sentence")?.text ?? "", ai: of("sentence")?.ai, sorry: of("sorry"), question: of("question"), looked: of("looked"), calls, talk: (end?.is === "end" ? end.talk : null) as Talk };
};

describe("what a wish does not want", () => {
  /** wish, plan of the model, languages, moods, singers, films that are not wanted */
  const nots = (wish: string, plan: Partial<Plan> = {}) => { const { plan: got, nots } = withNots(tools.names, p(plan), wish); return { languages: got.notLanguages, moods: nots.moods, singers: got.notSingers, films: got.notFilms, years: nots.years }; };
  it.each<[string, string[]]>([
    ["No english songs", ["en", "wo"]], ["not hindi", ["hi"]], ["not in hindi please", ["hi"]], ["anything but hindi", ["hi"]], ["nothing in tamil", ["ta"]], ["no hindi or punjabi", ["hi", "pa"]], ["not hindi, not tamil", ["hi", "ta"]], ["neither hindi nor tamil", ["hi", "ta"]],
    ["without any punjabi", ["pa"]], ["don't play hindi songs", ["hi"]], ["i dont want hindi", ["hi"]], ["please do not give me tamil songs", ["ta"]], ["everything except telugu", ["te"]], ["sad songs, no hindi please", ["hi"]], ["no hindi, tamil please", ["hi"]],
    ["hindi nahi", ["hi"]], ["punjabi nahin chahiye", ["pa"]], ["hindi wale gaane mat lagana", ["hi"]], ["hindi chhod ke kuch bhi", ["hi"]], ["hindi ke alawa kuch bhi", ["hi"]], ["tamil ke siwa", ["ta"]], ["bina english ke", ["en", "wo"]], ["na hindi na punjabi", ["hi", "pa"]], ["honey singh par hindi wale, punjabi nahi", ["pa"]],
    ["हिंदी नहीं", ["hi"]], ["हिंदी गाने मत बजाओ", ["hi"]], ["पंजाबी छोड़कर कुछ भी", ["pa"]], ["हिंदी के अलावा", ["hi"]], ["बिना अंग्रेज़ी के", ["en", "wo"]], ["mat bajao hindi", ["hi"]],
    // No "not" at all
    ["not only hindi", []], ["why not hindi", []], ["not just hindi songs", []], ["no worries, hindi is fine", []], ["no problem hindi is ok", []], ["no, play hindi songs", []], ["no i want hindi", []], ["nahi hindi chahiye", []], ["hindi nahi to punjabi", []], ["hindi gaane nahi hain kya", []], ["sirf hindi nahi", []],
    ["hindi ke alawa punjabi bhi", []], ["if not hindi then tamil", []], ["hindi nai songs", []], ["why no hindi songs", []], ["is there no hindi song", []], ["not into hindi", ["hi"]], ["don't want anything from bollywood", ["hi"]], ["not sure, maybe hindi", []], ["hindi kyun nahi", []], ["play \"No Hindi\"", []],
  ])("languages: %s", (wish, languages) => { expect([...nots(wish).languages].sort()).toEqual([...languages].sort()); });
  it.each<[string, string[]]>([
    ["kuch aur, sad nahi", ["sad", "heartbreak"]], ["but not a sad one", ["sad", "heartbreak"]], ["nothing too sad", ["sad", "heartbreak"]], ["no slow stuff", ["calm"]], ["no rap or party songs", ["rap", "party"]], ["rap mat lagana", ["rap"]], ["dheema nahi", ["calm"]], ["zyada shor na ho", ["party", "rap"]],
    ["उदास नहीं", ["sad", "heartbreak"]], ["रोमांटिक गाने नहीं चाहिए", ["romantic"]], ["bina rap ke", ["rap"]], ["sad sunne ka mann nahi hai", ["sad", "heartbreak"]], ["songs jo sad nahi ho", ["sad", "heartbreak"]], ["less sad please", ["sad", "heartbreak"]], ["no sad and slow songs", ["sad", "heartbreak", "calm"]],
    ["sad songs", []], ["main khush nahi hoon", []], ["i'm not happy today", []], ["not bad, sad songs please", []], ["i am not a fan of rap", ["rap"]], ["aisa gaana jo na sad ho na happy", ["sad", "heartbreak", "happy"]], ["no rap/party", ["rap", "party"]], ["not only sad songs", []], ["romantic aur sad", []],
  ])("moods: %s", (wish, moods) => { expect([...nots(wish).moods].sort()).toEqual([...moods].sort()); });
  it.each<[string, Partial<Plan>, string[], string[]]>([
    ["not arijit", { singers: ["Arijit Singh"] }, ["Arijit Singh"], []], ["party songs par honey singh nhi", { singers: ["Yo Yo Honey Singh"] }, ["Yo Yo Honey Singh"], []], ["arijit k bina", { singers: ["Arijit Singh"] }, ["Arijit Singh"], []], ["not arijit", {}, ["arijit"], []], ["kumar sanu nahi", {}, ["kumar sanu"], []],
    ["किशोर कुमार नहीं", { singers: ["Kishore Kumar"] }, ["Kishore Kumar"], []], ["kabir singh ke alawa", { films: ["Kabir Singh"] }, [], ["Kabir Singh"]], ["sad arijit songs but not from aashiqui 2", { singers: ["Arijit Singh"], films: ["Aashiqui 2"] }, [], ["Aashiqui 2"]],
    ["not only arijit", { singers: ["Arijit Singh"] }, [], []], ["arijit songs, no rap", { singers: ["Arijit Singh"] }, [], []], ["dil nahi lagta", {}, [], []], ["no worries bro", {}, [], []], ["honey singh nahi", {}, ["honey singh"], []], ["किशोर कुमार नहीं", {}, ["किशोर कुमार"], []], ["kabir singh ke alawa", {}, [], []], ["no more arijit please", {}, ["arijit"], []], ["arijit ko chhod ke romantic gaane", {}, ["arijit"], []], ["don't play arijit", {}, ["arijit"], []], ["mujhe yeh nahi chahiye", {}, [], []], ["mera mann nahi hai", {}, [], []],
  ])("names: %s", (wish, plan, singers, films) => { const got = nots(wish, plan); expect([got.singers, got.films]).toEqual([singers, films]); });
  it("times: old ones, new ones, a decade, before and after a year", () => {
    for (const [wish, years] of [["no old songs", [[0, 1999]]], ["purane nahi", [[0, 1999]]], ["not from the 90s", [[1990, 1999]]], ["nothing before 2010", [[0, 2009]]], ["पुराने नहीं", [[0, 1999]]], ["old songs", []], ["90s songs", []]] as [string, number[][]][]) expect([wish, nots(wish).years]).toEqual([wish, years]);
    expect(withNots(tools.names, p({ to: 1990, moods: ["happy"] }), "happy songs, no old ones").plan).toMatchObject({ from: 0, to: 0 });
    expect(withNots(tools.names, p({ from: 1990, to: 1999 }), "90s songs but not sad").plan).toMatchObject({ from: 1990, to: 1999 });
  });
  it("names of songs that hold such a word say nothing", () => {
    expect(read("play naa ready", p({ title: "Naa Ready" })).not).toEqual([]);
    expect(nots("songs like Bina Tere", { like: "Bina Tere" })).toEqual({ languages: [], moods: [], singers: [], films: [], years: [] });
  });
  it("nothing of it stays on the wanted side, whatever the plan says", () => {
    const { plan } = withNots(tools.names, p({ languages: ["en"], moods: ["sad", "calm"], singers: ["Arijit Singh"], words: "sad english" }), "soft and slow, no english, not sad, not arijit");
    expect(plan).toMatchObject({ languages: [], notLanguages: ["en", "wo"], moods: ["calm"], singers: [], words: "" });
    // Our server and the page read a plan with both sides in the same way: the "not" counts
    expect(cleanPlan({ languages: ["hi", "ta"], notLanguages: ["hi"] })).toMatchObject({ languages: ["ta"], notLanguages: ["hi"] });
    expect(withNots(tools.names, p({}), "no remix or lofi").plan.original).toBe(true);
  });
  it("w01: no english songs, and the model wishes for English", async () => {
    const { songs, says, talk } = await ask({ wish: "cant sleep again, something soft n slow pls. no english songs" }, { languages: ["en"], moods: ["sad", "calm"], taste: true }, "I found some sad and calm English songs for you.");
    expect(songs).toHaveLength(5);
    expect(songs.filter((s) => ["en", "wo"].includes(s.language))).toEqual([]);
    expect(says).not.toMatch(/english/i);
    // And in the wish after it too, though the model has forgotten it again
    const then = await ask({ wish: "something happier", talk }, { languages: ["en"], moods: ["happy"], taste: true });
    expect(then.songs.filter((s) => ["en", "wo"].includes(s.language))).toEqual([]);
    expect((await ask({ wish: "ok english songs now", talk }, { languages: ["en"] })).songs.every((s) => s.language === "en")).toBe(true);
  });
  it("w17: sad nahi, and the years and the singer stay", async () => {
    const first = await ask({ wish: "arijit ke latest songs batao 2024 k baad wale" }, { speech: "hinglish", singers: ["Arijit Singh"], from: 2024 });
    for (const plan of [{ singers: ["Arijit Singh"], from: 2010, moods: ["sad"], taste: true }, { moods: ["sad"], taste: true }, {}]) {
      const { songs, says, talk, rows } = await ask({ wish: "kuch aur, sad nahi", talk: first.talk }, { speech: "hinglish", ...plan }, "Hamein Arijit Singh ke kuch sad gaane mile hain.");
      expect(songs).toHaveLength(5);
      expect(songs.filter((s) => s.moods.some((m) => m === "sad" || m === "heartbreak") || s.year < 2024 || !s.names.includes("Arijit Singh"))).toEqual([]);
      expect(rows.filter((row) => first.rows.includes(row))).toEqual([]);
      expect(says).not.toMatch(/sad/i);
      expect(changes(tools, talk, rows).map((c) => c.says)).not.toContain("Sadder");
      expect(looked({ is: "looked", songs: 1, sure: 9, open: 0, plan: talk.plan, nots: talk.nots } as never).join()).toContain("mood");
      // A tap that asks for it counts
      const tap = await ask({ choice: { is: "mood", of: "sad" }, talk }, {});
      expect([tap.songs.length > 0, tap.talk.plan.moods, tap.sorry]).toEqual([true, expect.arrayContaining(["sad"]), undefined]);
    }
  });
  it("o24: not arijit, not hindi, and the model wishes for Hindi", async () => {
    const { songs, says } = await ask({ wish: "not arijit, not hindi, just something chill for late night drive" }, { languages: ["hi"], notSingers: ["Arijit Singh"], moods: ["calm"], taste: true }, "I found some calm Hindi songs for you.");
    expect(songs).toHaveLength(5);
    expect(songs.filter((s) => s.language === "hi" || s.names.includes("Arijit Singh"))).toEqual([]);
    expect(says).not.toMatch(/hindi/i);
  });
  it.each<[string, Partial<Plan>, (s: { language: string; moods: string[]; names: string[]; year: number }) => boolean]>([
    ["romantic gaane, hindi nahi", { languages: ["hi"], moods: ["romantic"] }, (s) => s.language === "hi"],
    ["पंजाबी छोड़कर पार्टी गाने", { languages: ["pa"], moods: ["party"] }, (s) => s.language === "pa"],
    ["party songs without rap", { moods: ["party", "rap"] }, (s) => s.moods.includes("rap")],
    ["happy songs, no old ones", { moods: ["happy"], to: 1990 }, (s) => s.year < 2000],
    ["shreya ghoshal ke bina romantic gaane", { singers: ["Shreya Ghoshal"], moods: ["romantic"] }, (s) => s.names.includes("Shreya Ghoshal")],
    ["रोमांटिक नहीं, कुछ मस्ती वाला", { moods: ["romantic", "party"] }, (s) => s.moods.includes("romantic")],
    ["not tamil or telugu, something calm", { languages: ["ta", "te"], moods: ["calm"] }, (s) => ["ta", "te"].includes(s.language)],
  ])("turned around by the model, and right again: %s", async (wish, plan, wrong) => {
    const { songs } = await ask({ wish }, { ...plan, taste: true });
    expect(songs).toHaveLength(5);
    expect(songs.filter(wrong)).toEqual([]);
  });
  it("no wish keeps the page busy, whatever is repeated in it", () => {
    for (const part of ["no a ", "ke ", "hindi / ", "hindi or ", "don't want to play ", "bina ", "sad nahi ", "arijit ke gaane ", "arijit ke ", "play some ", "songs by ", "arijit 's 's "]) {
      const began = performance.now();
      withNots(tools.names, p({ singers: ["Arijit Singh"] }), part.repeat(300).slice(0, 300));
      withNots(tools.names, p({ notSingers: ["Arijit Singh"] }), `kesariya nahi, ${part.repeat(300)}`.slice(0, 300));
      expect([part, performance.now() - began < 1500]).toEqual([part, true]);
    }
  });
  it("a sentence may not claim it", () => {
    const nots = { moods: ["sad"], years: [[0, 1999] as [number, number]] };
    expect(["Some sad songs for you.", "Kuch purane gaane.", "यहाँ कुछ उदास गाने हैं।", "Some English songs."].map((s) => claims(s, p({ notLanguages: ["en"] }), nots))).toEqual([true, true, true, true]);
    expect(claims("Some calm Hindi songs for you.", p({ notLanguages: ["en"] }), nots)).toBe(false);
  });
});

describe("a further wish changes only what it says", () => {
  it.each<[string, Partial<Plan>, Partial<Plan>, Partial<Plan>]>([
    ["in tamil", { from: 1990, to: 1999, moods: ["romantic"], languages: ["hi"] }, { languages: ["ta"] }, { languages: ["ta"], from: 1990, to: 1999, moods: ["romantic"] }],
    ["thoda dheema wala", { languages: ["mr"], composers: ["Ajay-Atul"] }, { moods: ["calm"], languages: ["hi"] }, { languages: ["mr"], composers: ["Ajay-Atul"], moods: ["calm"] }],
    ["something older", { like: "Tum Hi Ho", from: 2010 }, { like: "Tum Hi Ho", to: 2012 }, { like: "Tum Hi Ho", from: 0, to: 2012 }],
    ["not him, someone else", { languages: ["te"], singers: ["Sid Sriram"] }, { languages: ["te"], singers: ["Sid Sriram"] }, { singers: [], notSingers: ["Sid Sriram"], languages: ["te"] }],
    ["now some party songs", { singers: ["Arijit Singh"], languages: ["hi"] }, { moods: ["party"] }, { singers: [], languages: [], moods: ["party"] }],
    ["kk ke gaane", { singers: ["Arijit Singh"], from: 2020 }, { singers: ["KK"] }, { singers: ["KK"], from: 0 }],
  ])("%s", (wish, before, plan, want) => { expect(goneOn(p(plan), wish, p(before))).toMatchObject(want); });
});

describe("a song that is named comes itself, and first", () => {
  it.each<[string, Partial<Plan>, string]>([
    ["hum mar jayenge wala gana aashiqui 2 ka", { speech: "hinglish", like: "Hum Mar Jayenge", films: ["Aashiqui 2"], taste: true }, "Hum Mar Jayenge"],
    ["जीना यहाँ मरना यहाँ, मुकेश वाला गाना", { speech: "hi", like: "Jeena Yahan Marna Yahan", languages: ["hi"], singers: ["Mukesh"], taste: true }, "Jeena Yahan Marna Yahan"],
  ])("%s", async (wish, plan, title) => {
    const { songs, cards } = await ask({ wish }, plan);
    expect(songs).toHaveLength(5);
    expect(songs[0]?.title.toLowerCase()).toContain(title.toLowerCase());
    expect(cards[0]?.reasons[0]?.is).toBe("title");
  });
  it.each(["songs like kesariya", "kesariya jaisa kuch but thoda fast", "kesariya type gaane", "something similar to kesariya", "more like kesariya", "केसरिया जैसे गाने", "i love kesariya, what else", "something like Kesariya, only a bit older", "songs that go with Kesariya but came out earlier"])("%s: others like it", (wish) => {
    expect(withTitle(p({ like: "Kesariya" }), wish)).toMatchObject({ like: "Kesariya", title: "" });
  });
  it("w11: a song that is only described, and nobody has recognised it", async () => {
    const wish = "whats that old song, hero is singing in an open jeep and the girl is sitting in the train reading a book";
    const { says, songs } = await ask({ wish }, { to: 1990 }, "I found some old songs for you.");
    expect(says).toMatch(/^I can't tell for sure which song you mean\. These fit the rest/);
    expect(songs).toHaveLength(5);
    expect(leftOutOf(wish, p({ title: "Mere Sapnon Ki Rani" }))).toEqual([]);
    for (const w of ["what is a good song for a girl", "old hindi songs", "songs where she sings alone"]) expect([w, leftOutOf(w, EMPTY)]).toEqual([w, []]);
  });
});

describe("two things that do not go together", () => {
  it("w23: two singers without a song together: songs by the one or the other, and it says so", async () => {
    const { songs, says } = await ask({ wish: "prateek kuhad anuv jain jaisa kuch indie" }, { speech: "hinglish", singers: ["Prateek Kuhad", "Anuv Jain"], moods: ["calm"], taste: true });
    expect(songs).toHaveLength(5);
    expect(songs.every((s) => s.names.some((n) => ["Prateek Kuhad", "Anuv Jain"].includes(n)))).toBe(true);
    expect(says).toContain("unmein se kisi ek ke");
  });
  it("a mood that none of them has goes too, and what the wish names outright does not", async () => {
    const { songs, says } = await ask({ wish: "funny jagjit singh songs" }, { singers: ["Jagjit Singh"], moods: ["funny"], taste: true });
    expect(songs).toHaveLength(5);
    expect(says).toMatch(/^I have none with that mood\./);
    for (const [wish, plan] of [["Arijit Singh songs from the 1970s", { singers: ["Arijit Singh"], from: 1970, to: 1979 }], ["lata mangeshkar aur honey singh ka duet", { singers: ["Lata Mangeshkar", "Yo Yo Honey Singh"] }], ["sidhu moose wala malayalam songs", { singers: ["Sidhu Moose Wala"], languages: ["ml"] }]] as [string, Partial<Plan>][]) expect([wish, (await ask({ wish }, plan)).sorry?.why]).toEqual([wish, "none"]);
  });
});

describe("a name that we don't have", () => {
  it("does not stop the rest of the wish, and it says so", async () => {
    const { songs, says } = await ask({ wish: "sad songs by Ranveer Dusky" }, { singers: ["Ranveer Dusky"], moods: ["sad"], taste: true });
    expect(songs).toHaveLength(5);
    expect(says).toBe("I don't have that name in my list. These fit the rest of your wish.");
    expect((await ask({ wish: "play Moonlight Over Patiala by Ranveer Dusky" }, { title: "Moonlight Over Patiala", singers: ["Ranveer Dusky"], languages: ["pa"], words: "moonlight patiala" })).sorry?.why).toBe("missing");
  });
  it("h06: words of the visitor that are no name at all", async () => {
    const wish = "हँस हँस के मर गए आज, अब कोई मस्ती वाला गाना लगाओ", plan = p({ speech: "hi", title: "हँस हँस के मर गए", moods: ["happy", "party"], taste: true });
    const { songs, says, sorry } = await ask({ wish }, plan, "यहाँ कुछ खुशी भरे गाने हैं।");
    expect(sorry).toBeUndefined();
    expect(songs).toHaveLength(5);
    expect(says).not.toContain("नाम");
    expect(justWords("जीना यहाँ मरना यहाँ, मुकेश वाला गाना", p({ title: "जीना यहाँ मरना यहाँ", moods: ["sad"] }), ["जीना यहाँ मरना यहाँ"])).toBe(false);
  });
});

describe("parts that went missing", () => {
  it("w20: the years that a wish means without saying them", async () => {
    const wish = "mummy papa ki 25th anniversary hai unke zamane ka kuch romantic", { songs, says } = await ask({ wish }, { speech: "hinglish", moods: ["romantic"], taste: true });
    expect(songs).toHaveLength(5);
    expect(songs.every((s) => s.year >= 1985 && s.year <= 2005)).toBe(true);
    expect(says).toContain("1989 se 2003");
    const years = (w: string, plan: Partial<Plan> = {}) => yearsMeant(w, p(plan), 2026);
    expect([years("papa ke zamane ke gaane"), years("songs from my grandparents' time"), years("papa ka 60th birthday, unke zamane ke gaane"), years("papa ke liye gaane"), years("papa ke zamane ke", { from: 1970 }), years("दादी के ज़माने के गाने")]).toEqual([[1980, 1999], [1955, 1979], [1981, 1996], null, null, [1955, 1979]]);
    expect(leftOutOf("unke zamane ke romantic gaane", p({ moods: ["romantic"] }))).toEqual(["time"]);
  });
  it("w26: songs for Holi come first, and a day without songs is said", async () => {
    const { songs, cards } = await ask({ wish: "होली पार्टी के लिए गाने चाहिए" }, { speech: "hi", moods: ["happy", "party"], taste: true });
    expect(cards.filter((c) => c.reasons.some((r) => r.is === "occasion" && r.of === "holi")).length).toBeGreaterThanOrEqual(4);
    expect(songs.map((s) => s.title).join()).toMatch(/Rang Barse|Balam Pichkari/);
    expect(whyOf(tools.lib, cards[0]?.row ?? 0, cards[0]?.reasons ?? [], [])).toContain("A song for Holi");
    expect((await ask({ wish: "holi songs" }, {})).songs).toHaveLength(5);
    expect((await ask({ wish: "diwali party songs" }, { moods: ["party"], taste: true })).says).toBe("None of them, as far as I know, is about Diwali.");
    expect((await ask({ wish: "christmas songs" }, { moods: ["happy"], taste: true })).songs.filter((s) => /christmas|jingle/i.test(s.title)).length).toBeGreaterThanOrEqual(3);
    expect(hintsIn("songs for independence day", EMPTY)).toEqual(["patriotic"]);
  });
  it("every song of those days is in our list", async () => {
    const { default: days } = await import("../../site/src/ask/occasions.json");
    for (const [day, songs] of Object.entries(days)) for (const [title = "", film = ""] of songs) expect([day, title, tools.names.song(title, film) >= 0]).toEqual([day, title, true]);
  });
  it("w14: how hard or fast a song is we don't know, so it says that and leaves the gentle ones out", async () => {
    const { songs, says } = await ask({ wish: "gym k liye kuch hard chahiye punjabi ya haryanvi" }, { speech: "hinglish", languages: ["pa", "hr"], moods: ["happy", "party"], taste: true });
    expect(songs).toHaveLength(5);
    expect(songs.filter((s) => s.moods.some((m) => ["calm", "sad", "romantic"].includes(m)))).toEqual([]);
    expect(says).toBe("Kaunsa gaana kitna tez hai, yeh mujhe pata nahi hai. Ye aapki baaki baaton par fit hote hain.");
    expect(leftOutOf("ilayaraja melodies, no fast ones", p({ moods: ["calm"] }))).toEqual([]);
  });
});

describe("w09: a language that we do not have", () => {
  it("says so plainly, and does not bring another one", async () => {
    for (const plan of [{ languages: ["kn"] }, { languages: [] as string[] }, { languages: ["mr"], words: "" }]) {
      const { sorry, songs } = await ask({ wish: "do u have konkani songs? my nana was from goa" }, plan);
      expect(songs).toEqual([]);
      expect(sorry?.text).toBe("As far as I know, I have no songs in Konkani.");
    }
  });
  it("says that songs fit the rest only where there is one", async () => {
    const { says, songs } = await ask({ wish: "sad konkani songs" }, { languages: ["kn"], moods: ["sad"], taste: true });
    expect(songs).toHaveLength(5);
    expect(says).toBe("As far as I know, I have no songs in Konkani. These fit the rest of your wish.");
    expect((await ask({ wish: "japanese songs from 1985" }, { languages: ["wo"], from: 1985, to: 1985 })).says).toMatch(/^I can't search for that language or country yet\. These fit/);
  });
});

it("the line under a question and its answers are in the visitor's language too", async () => {
  const { question } = await ask({ wish: "बारिश वाले गाने" }, { speech: "hi", moods: ["romantic"], taste: true });
  expect(question?.speech).toBe("hi");
  const { lib } = tools;
  expect([choiceText(lib, { is: "any" }, "hi"), choiceText(lib, { is: "years", of: [0, 1989] }, "hi"), choiceText(lib, { is: "years", of: [1990, 2009] }, "hinglish"), choiceText(lib, { is: "mood", of: "calm" }, "hi"), choiceText(lib, { is: "language", of: "ta" }, "hi"), choiceText(lib, { is: "neither" }, "hinglish")]).toEqual(["कुछ भी चलेगा", "1989 और पहले", "1990 se 2009", "सुकून वाले", "तमिल", "Dono nahi"]);
  expect(choiceText(lib, { is: "years", of: [2010, 0] })).toBe("2010 and later");
  expect(NO_NEED.hi).toMatch(/ज़रूरी नहीं/);
  expect(checked(p({}), { moods: ["sad"], years: [] })).toBe("mood");
});
