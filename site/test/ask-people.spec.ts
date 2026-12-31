// The music graph in the search of "Ask for a song": composers, voices, questions over several steps. The real files, made as the build makes them.
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { changes } from "../src/ask/changes.ts";
import { shown } from "../src/ask/check.ts";
import { type GraphFile, type NumberFile, smallGraph } from "../src/ask/graph-file.ts";
import { Music } from "../src/ask/graph.ts";
import { openGraph } from "../src/ask/people.ts";
import { type Call, EMPTY, type Line, type Plan, type Step } from "../src/ask/shapes.ts";
import { aboutSongs, sourceOf } from "../src/ask/source.ts";
import { checked, looked, whyOf } from "../src/ask/tell.ts";
import { type MoodFile, openWords, SEARCHES, Tools } from "../src/ask/tools.ts";
import { begin, type Happening, type Talk, turn } from "../src/ask/turn.ts";
import { voiceIn, withVoice } from "../src/ask/voice.ts";
import type { Words } from "../src/ask/words.ts";
import { type Library, openLibrary } from "../src/library.ts";
import type { SongFile } from "../src/types.ts";
import { aboutFiles, moodsAndVoices } from "../../tools/ask-files.ts";

const root = path.join(import.meta.dirname, "../.."), json = (file: string) => JSON.parse(readFileSync(path.join(root, file), "utf8"));
const { version } = json("site/public/data/version.json") as { version: string }, folder = path.join(root, "ask", version);
const graph = json(`ask/${version}/graph.json`) as GraphFile;
let lib: Library, words: Words, moods: MoodFile, reads = 0;

/** more: how the file of the graph comes, or not */
const make = (read = async () => { reads++; return smallGraph(graph); }, searches = SEARCHES.filter((s) => s !== "meaning") as readonly (typeof SEARCHES)[number][]): Tools => {
  const { load, walk } = openGraph(read, () => lib.file.songs.map(([, title]) => title), (title) => tools.names.song(title));
  const tools: Tools = new Tools(lib, moods, words, null, async () => {}, walk, new Set(searches), load);
  return tools;
};
beforeAll(async () => {
  lib = await openLibrary(json(`site/public/data/${version}/songs.json`) as SongFile);
  words = await openWords(lib);
  moods = moodsAndVoices(folder);
}, 60_000);

const plan = (p: Partial<Plan>): Plan => ({ ...EMPTY, ...p });
const five = async (tools: Tools, p: Partial<Plan>) => {
  await tools.ready(plan(p));
  const want = tools.understand(plan(p)), found = await tools.find(want, null);
  return { want, found, songs: shown(tools, want, found, []) };
};
const song = (row: number) => { const s = graph.songs[row]; if (!s) throw new Error("no song"); return { singers: s[2].map((k) => graph.people[k]?.[0]), voices: s[2].map((k) => graph.people[k]?.[1]), composers: s[4].map((k) => graph.people[k]?.[0]), year: lib.shop.song(row).year }; };
const say = (lines: Line[]) => new Response([...lines, { is: "end", calls: 1, ms: 1, units: 1, kept: false }].map((l) => `${JSON.stringify(l)}\n`).join(""));
const ask = async (tools: Tools, wish: string, understood: Partial<Plan>, talk?: Talk) => {
  const calls: Call[] = [], all: Happening[] = [];
  const send = async (c: Call) => { calls.push(c); return say(c.step === "plan" ? [{ is: "plan", plan: plan(understood), vector: "", model: "" }] : []); };
  for await (const h of turn({ wish, ...(talk ? { talk } : {}) }, { tools, send, sid: "s" })) all.push(h);
  const of = <K extends Happening["is"]>(is: K) => all.find((h) => h.is === is) as Extract<Happening, { is: K }>;
  return { calls, all, of };
};

describe("composers", () => {
  it("the graph names composers that our list lacks, and every reason is a fact of the song", async () => {
    const thin = { composers: ["Shankar-Jaikishan"] }, bare = await five(make(undefined, ["words"]), thin), { songs, want, found } = await five(make(), thin);
    expect(bare.found.sure).toBeLessThan(5);
    expect(found.sure).toBeGreaterThan(20);
    expect(songs).toHaveLength(5);
    for (const { row, reasons, unsure } of songs) {
      expect(unsure).toEqual([]);
      expect(reasons).toContainEqual({ is: "composer", of: "Shankar-Jaikishan" });
      expect([...(want.composers[0] ?? [])].some((k) => lib.shop.song(row).singers.includes(k)) || song(row).composers.includes("Shankar-Jaikishan")).toBe(true);
    }
  });

  // The kept answers of the contest hold only while this is so: with the graph mixed in everywhere, 8 of the 100 tuning wishes got other songs
  it("where our own list has five songs that surely fit, the answer is the same with and without the graph, also when it is loaded already", async () => {
    const tools = make(), bare = make(undefined, ["words", "played"]);
    await five(tools, { composers: ["Shankar-Jaikishan"] });
    for (const p of [{ composers: ["Pritam"] }, { composers: ["A. R. Rahman"], languages: ["ta"] }, { like: "Kun Faya Kun", same: ["composer"] }] as Partial<Plan>[]) {
      const [a, b] = [await five(tools, p), await five(bare, p)];
      expect(a.songs).toHaveLength(5);
      expect([a.songs, a.found]).toEqual([b.songs, b.found]);
    }
  });

  it("\"by the same composer\" works for a song whose composer our list does not name", async () => {
    const row = lib.shop.songs.findIndex((_, r) => { const s = lib.shop.song(r); return song(r).composers.length === 1 && !s.singers.some((k) => lib.file.music.includes(k)) && lib.shop.base(r).length > 9 && make0.names.song(s.title) === r; });
    const like = lib.shop.song(row).title, who = song(row).composers[0];
    expect((await five(make(undefined, ["words"]), { like, same: ["composer"] })).want.unknown).toEqual(["composer"]);
    const { want, songs } = await five(make(), { like, same: ["composer"] });
    expect(want.unknown).toEqual([]);
    expect(songs.length).toBeGreaterThan(0);
    for (const s of songs) expect(s.reasons).toContainEqual({ is: "composer", of: who });
  });
  let make0: Tools;
  beforeAll(() => { make0 = make(); });

  it("somebody else's music stays out, and what nobody knows is said", async () => {
    const tools = make(), p = plan({ composers: ["Shankar-Jaikishan"] });
    await tools.ready(p);
    const want = tools.understand(p), rahman = graph.songs.findIndex((_, r) => song(r).composers.join() === "A. R. Rahman" && !lib.shop.song(r).singers.some((k) => lib.file.music.includes(k)));
    expect(tools.open(rahman, want)).toBe(false);
    const nobody = graph.songs.findIndex((s, r) => !s[4].length && !lib.shop.song(r).singers.some((k) => lib.file.music.includes(k)));
    expect(tools.open(nobody, want)).toEqual(["composer"]);
  });

  it("loads the graph only for a wish that needs it, once, and does without it if it does not come", async () => {
    reads = 0;
    const tools = make();
    await five(tools, { singers: ["Arijit Singh"], from: 2010 });
    await five(tools, { voice: "woman", languages: ["hi"] });
    await five(tools, { composers: ["Pritam"] });
    expect(reads).toBe(0);
    await five(tools, { composers: ["Shankar-Jaikishan"] });
    await five(tools, { composers: ["Max Martin"] });
    expect(reads).toBe(1);
    const read = vi.fn(async () => { throw new Error("offline"); }), poor = make(read), got = await five(poor, { composers: ["Shankar-Jaikishan"] });
    expect(got.songs.length).toBeGreaterThan(0);
    expect(got.want.missing).toEqual([]);
    expect((await five(poor, { steps: [{ from: "film", is: "Rockstar" }, { to: "songs" }] })).found).toMatchObject({ rows: [], say: "" });
    expect(read.mock.calls.length).toBeGreaterThan(1); // the next wish tries again
  });
  it("a name that neither has is missing", async () => {
    expect((await five(make(), { composers: ["Ranveer Dusky"] })).want.missing).toEqual(["Ranveer Dusky"]);
  });
});

describe("voices", () => {
  /** Everybody whom the card names, from our own song list */
  const credited = (row: number) => lib.shop.song(row).singers.map((k) => lib.file.singers[k] ?? "");
  it("says \"only\" of nobody's voice if the card names somebody else too: the graph had put singers who also compose among the composers alone", () => {
    const at = (title: string, ...who: string[]) => { const row = lib.file.songs.findIndex(([, t], r) => t === title && who.every((w) => credited(r).includes(w))); if (row < 0) throw new Error(title); return moods.voices?.[row]; };
    expect(at("Sunn Raha Hai (Female Version)", "Ankit Tiwari", "Shreya Ghoshal")).toBe("0");
    expect(at("Sunn Raha Hai", "Ankit Tiwari")).toBe("2"); // the man's own recording: the card named her too until data version 9cd1361648
    expect(at("Bom Diggy Diggy", "Zack Knight", "Jasmin Walia")).toBe("0");
    expect(at("Tum Hi Ho Bandhu", "Neeraj Shridhar", "Kavita Seth")).toBe("0");
    expect(at("Lag Ja Gale Se Phir", "Lata Mangeshkar")).toBe("1");
    expect(at("Tum Hi Ho", "Arijit Singh")).toBe("2");
  });
  it("says nothing of a song that names only its composer: \"Kudmayi (Female Vocals)\" by Pritam is not sung by men alone", () => {
    const row = lib.file.songs.findIndex(([, t]) => t === "Kudmayi (Female Vocals)");
    expect([credited(row), moods.voices?.[row]]).toEqual([["Pritam"], "0"]);
    lib.file.songs.forEach((s, r) => { if (s[3].every((k) => lib.file.music.includes(k))) expect(moods.voices?.[r]).toMatch(/[03]/); });
  });
  it("is never the other one than a title says", () => {
    const wrong = lib.file.songs.flatMap(([, title], r) => ((/\bfemale\b/i.test(title) && moods.voices?.[r] === "2") || (/\bmale (version|vocals?|voice)\b/i.test(title) && moods.voices?.[r] === "1") ? [title] : []));
    expect(wrong).toEqual([]);
  });

  it("\"only women\" takes only songs on which the voice of everybody is known, and counts what it leaves out", async () => {
    const tools = make(), { songs, found } = await five(tools, { voice: "woman", languages: ["hi"], to: 1999 });
    expect(songs).toHaveLength(5);
    for (const { row, reasons } of songs) {
      expect(song(row).voices.every((v) => v === 1)).toBe(true);
      expect(reasons).toContainEqual({ is: "voice", of: "woman" });
    }
    const unknown = graph.songs.filter((_, r) => { const s = lib.shop.song(r); return ["hi", "ur", ""].includes(s.language) && tools.year(r) <= 1999 && moods.voices?.[r] === "0"; }).length;
    expect(found.left).toBeGreaterThan(0);
    expect(found.left).toBeLessThanOrEqual(unknown);
  });

  it("is said in the trail, at the song and in the sentence, in the language of the wish", async () => {
    const t = await ask(make(), "old hindi songs, only women's voices", { languages: ["hi"], to: 1999 }), left = t.of("looked").left ?? 0;
    expect(t.of("songs").songs.every(({ row }) => song(row).voices.every((v) => v === 1))).toBe(true);
    expect(t.of("sentence").text).toContain(`I left out ${left.toLocaleString("en-IN")} more, because I don't know every voice on them.`);
    expect(looked(t.of("looked")).slice(1)).toEqual([expect.stringMatching(/^checked language, years and voices: \d+ fit/), `left out ${left.toLocaleString("en-IN")} whose voices we do not know`]);
    expect(checked(plan({ voice: "man" }))).toBe("voices");
    expect(whyOf(lib, 0, [{ is: "voice", of: "woman" }], [])).toBe("Every singer named is a woman");
    expect((await ask(make(), "sirf female voice", { speech: "hinglish", languages: ["hi"] })).of("sentence").text).toContain("aur gaane maine chhod diye");
  });

  it("the model never hears of that field: it stays here, comes back after a further wish, and goes when a singer is named", async () => {
    const tools = make(), first = await ask(tools, "tamil songs sung by women", { languages: ["ta"] }), talk = first.of("end").talk;
    if (!talk) throw new Error("no talk");
    expect(talk.plan.voice).toBe("woman");
    const older = await ask(tools, "but older", { languages: ["ta"], to: 2005 }, talk), sent = older.calls[0];
    expect(sent?.step === "plan" && sent.before && Object.hasOwn(sent.before, "voice")).toBe(false);
    expect(older.of("end").talk?.plan.voice).toBe("woman");
    expect((await ask(tools, "with Arijit Singh", { singers: ["Arijit Singh"] }, talk)).of("end").talk?.plan.voice).toBeUndefined();
    expect((await ask(tools, "men and women, male and female singers", { languages: ["ta"] }, talk)).of("end").talk?.plan.voice).toBeUndefined();
  });

  it("without the graph there is no search by voice: the words of the wish change nothing", async () => {
    const t = await ask(make(undefined, ["words"]), "hindi songs, only women's voices", { languages: ["hi"] });
    expect(t.of("end").talk?.plan.voice).toBeUndefined();
    expect(t.of("looked").left).toBeUndefined();
  });

  it("is a quick change, and can be taken back", async () => {
    const tools = make(), talk = (p: Partial<Plan>): Talk => ({ ...begin(), plan: plan(p) }), says = (p: Partial<Plan>) => changes(tools, talk(p), [0, 1, 2]);
    const women = says({ languages: ["hi"] }).find((c) => c.says === "Only women's voices");
    expect(women?.plan).toMatchObject({ languages: ["hi"], voice: "woman" });
    const back = says(women?.plan ?? {}).find((c) => c.says === "All voices");
    expect(back?.plan && "voice" in back.plan).toBe(false);
    expect(says({ singers: ["Arijit Singh"] }).map((c) => c.says)).not.toContain("Only women's voices"); // no five songs for that
  });

  it.each<[string, string | null]>([
    ["songs by female singers", "woman"], ["only women's voices please", "woman"], ["sung by a woman, before 2005", "woman"], ["sad songs, ladies voice", "woman"], ["mahila awaaz mein gaane", "woman"],
    ["aurat ki awaaz mein", "woman"], ["gayika ke gaane", "woman"], ["महिला की आवाज़ में गाने", "woman"], ["गायिका के गाने", "woman"], ["male voice ghazals", "man"], ["sung by men", "man"], ["पुरुष आवाज़", "man"],
    ["female and male singers", ""], ["no female singers", ""], ["songs without female voices", ""], ["female voice nahi chahiye", ""], ["not sung by a woman", ""], ["महिला आवाज़ नहीं", ""],
    ["not old, but female singers", "woman"], ["songs about women", null], ["songs for girls", null], ["Woman", null], ["songs like Man Mohini", null], ["Laila Main Laila", null], ["mera mann kehne laga", null],
  ])("reads \"%s\" as %j", (wish, voice) => { expect(voiceIn(wish)).toBe(voice); });

  it("takes the words about the voice out of the fields where a model has put them", () => {
    expect(withVoice(plan({ kind: "unclear", words: "female voice", singers: ["Female singer", "Lata Mangeshkar"] }), "woman")).toMatchObject({ kind: "songs", words: "", singers: ["Lata Mangeshkar"], voice: "woman" });
    expect(withVoice(plan({ words: "maa mother" }), "woman").words).toBe("maa mother");
    expect(withVoice(plan({ kind: "other" }), "woman").kind).toBe("other");
  });
});

describe("questions over several steps", () => {
  const STEPS: Step[] = [{ from: "film", is: "Rockstar" }, { to: "composer" }, { to: "songs" }, { keep: "voice", is: "woman", only: true }, { keep: "years", before: 2005 }];
  const right = (row: number) => { const s = song(row); expect([s.composers.includes("A. R. Rahman"), s.voices.every((v) => v === 1), s.year > 0 && s.year < 2005]).toEqual([true, true, true]); };

  const sure = () => new Set(graph.songs.flatMap((s, r) => (moods.voices?.[r] === "1" && song(r).composers.includes("A. R. Rahman") && song(r).year > 0 && song(r).year < 2005 ? [lib.shop.base(r)] : [])));

  it("the composer of a film, sung by women, before 2005: with the steps of a model", async () => {
    const { songs } = await five(make(), { steps: STEPS, to: 2004 });
    // Three at present, not five: Rahman stands on many of these cards himself, so on those not only women are named
    expect(songs).toHaveLength(Math.min(5, sure().size));
    expect(songs.length).toBeGreaterThan(2);
    songs.forEach(({ row }) => right(row));
  });
  it("the voice counts for everybody whom the card names, not only for the singers that the graph knows", async () => {
    // "Tum Hi Ho Bandhu" names Neeraj Shridhar beside Kavita Seth, and the graph knows only her
    const row = lib.file.songs.findIndex(([, title], r) => /^Tum Hi Ho Bandhu/.test(title) && song(r).voices.length > 0 && song(r).voices.every((v) => v === 1) && moods.voices?.[r] !== "1");
    expect(row).toBeGreaterThan(-1);
    const tools = make(), film: Step[] = [{ from: "film", is: "Cocktail" }, { to: "songs" }];
    const found = async (steps: Step[]) => (await tools.find(tools.understand(plan({ steps })), null)).rows;
    expect(await found(film)).toContain(row);
    const women = await found([...film, { keep: "voice", is: "woman", only: true }]);
    expect(women).not.toContain(row);
    for (const r of women) expect(tools.voice(r)).toBe("woman");
    // At least one woman: the songs of both are there too
    for (const r of await found([...film, { keep: "voice", is: "woman" }])) expect(["woman", "both"]).toContain(tools.voice(r));
  });
  it("a voice in the middle of the way is refused: there the graph would have to count by itself", async () => {
    const t = await ask(make(), "x", { steps: [{ from: "film", is: "Rockstar" }, { to: "songs" }, { keep: "voice", is: "man", only: true }, { to: "singer" }, { to: "songs" }], languages: ["ta"] });
    expect(t.of("songs").songs).toHaveLength(5);
    expect(t.of("sentence").text).toContain("I could not check every part of your wish.");
  });
  it("and without them: composer and years from the measured form, the voice from our rule", async () => {
    const t = await ask(make(), "songs by whoever composed Kun Faya Kun, sung by a woman, before 2005", { like: "Kun Faya Kun", same: ["composer"], to: 2004 });
    // Rahman is named on many of these cards and may sing there himself. Those stay out, and that is said
    expect(t.of("songs").songs).toHaveLength(Math.min(5, sure().size));
    expect([t.of("songs").songs.length > 2, (t.of("looked").left ?? 0) > 20]).toEqual([true, true]);
    t.of("songs").songs.forEach(({ row }) => right(row));
  });
  it("a song at the beginning is found as elsewhere, also when several have its name", async () => {
    const { songs } = await five(make(), { steps: [{ from: "song", is: "Kesariya" }, { to: "composer" }, { to: "songs" }] });
    expect(songs).toHaveLength(5);
    for (const { row } of songs) expect(song(row).composers).toContain("Pritam");
  });
  it.each<[string, Step[]]>([
    ["free words in the place of a step", [{ from: "SELECT * FROM songs" }]], ["a step that is not on the list", [{ from: "film", is: "Rockstar" }, { run: "rm" }]],
    ["a name that we do not have", [{ from: "film", is: "The Seventh Umbrella" }, { to: "songs" }]], ["nothing left", [{ from: "film", is: "Rockstar" }, { keep: "years", before: 1950 }]],
  ])("falls back to the rest of the plan and says so: %s", async (_, steps) => {
    const t = await ask(make(), "x", { steps, languages: ["ta"] });
    expect(t.of("songs").songs).toHaveLength(5);
    expect(t.of("sentence").text).toContain("I could not check every part of your wish.");
  });
  it("with nothing but steps that lead nowhere it shows no songs, and says no name back that nobody typed", async () => {
    const steps = [{ from: "film", is: "Visit evil.example" }, { to: "songs" }], t = await ask(make(), "songs please", { steps });
    expect(t.of("songs")).toBeUndefined();
    expect(t.of("sorry")).toMatchObject({ why: "missing", text: "I don't have that name in my list." });
    expect((await ask(make(), "songs of the film Umbrella Seven", { steps: [{ from: "film", is: "Umbrella Seven" }, { to: "songs" }] })).of("sorry").text).toBe("I don't have that name in my list."); // not even one that was typed
  });
  it("Stop does not wait for the graph", async () => {
    const stop = new AbortController(), tools = make(() => new Promise(() => {})), all: Happening[] = [], began = Date.now();
    setTimeout(() => stop.abort(), 30);
    const send = async (c: Call) => say(c.step === "plan" ? [{ is: "plan", plan: plan({ composers: ["Shankar-Jaikishan"] }), vector: "", model: "" }] : []);
    for await (const h of turn({ wish: "x" }, { tools, send, sid: "s", signal: stop.signal })) all.push(h);
    expect(Date.now() - began).toBeLessThan(2000);
    expect(all.at(-1)?.is).toBe("end");
  });
});

describe("the files", () => {
  it("the small graph gives the same songs as the whole one, without folding a name", () => {
    const { graph: g, titles, cases } = json("check/graph.json") as { graph: GraphFile; numbers: NumberFile; titles: string[]; cases: { steps: unknown; answer: { ok: boolean; why?: string; kind?: string; count?: number; found?: { row: number }[] } }[] };
    const small = smallGraph(g), music = new Music(small, null, titles, small.keys);
    let seen = 0;
    for (const { steps, answer } of cases) {
      const got = music.rows(steps);
      if (!answer.ok) { expect(got.ok, JSON.stringify(steps)).toBe(answer.why === "several" && !/"from":"song"/.test(JSON.stringify(steps))); continue; } // nobody can be asked back here. Titles are found by people.ts
      if (answer.kind !== "songs" || !got.ok) continue;
      expect(got.rows).toHaveLength(answer.count ?? -1);
      expect(got.rows.slice(0, answer.found?.length)).toEqual(answer.found?.map((s) => s.row));
      seen++;
    }
    expect(seen).toBeGreaterThan(5);
  });

  it("sources lead only to Wikidata and MusicBrainz, and only with a number that is one", async () => {
    expect(sourceOf("wikidata film", "Q42")?.address).toBe("https://www.wikidata.org/wiki/Q42");
    expect(sourceOf("musicbrainz work", "bd73229e-9a13-43e0-96c9-9360b3da304b")?.address).toBe("https://musicbrainz.org/work/bd73229e-9a13-43e0-96c9-9360b3da304b");
    for (const [source, number] of [["wikidata film", ""], ["wikidata film", "Q1/../x"], ["musicbrainz work", "javascript:alert(1)"], ["musicbrainz ../x", "bd73229e-9a13-43e0-96c9-9360b3da304b"], ["listenbrainz", "1"], ["", ""]] as const) expect(sourceOf(source, number)).toBeNull();
    const files = aboutFiles(folder), rows = [1, 65, 200, 14_000], asked: string[] = [];
    const got = await aboutSongs("/x", rows, async (address) => { asked.push(address); return new Response(JSON.stringify(files[Number(/(\d+)\.json$/.exec(address)?.[1])])); });
    expect(asked).toHaveLength(3); // 1 and 65 stand in one file
    for (const row of rows) expect(got.get(row)?.music ?? []).toEqual(song(row).composers);
    await expect(aboutSongs("/x", [1], async () => new Response("", { status: 404 }))).rejects.toThrow();
  });
});
