// The contest of real models, repeated from the kept answers: no model is asked. If a prompt, the search or a check changes, the questions are no
// longer the ones that were answered, and these tests say so. Then the contest's numbers in docs/AI.md belong to older code: ask again, or say it there.
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { ASK_AGENTS, ASK_MODEL } from "../../site/src/ask/settings.ts";
import { SEARCHES } from "../../site/src/ask/tools.ts";
import { answersOf, attack, KEPT, type Lab, lineFor, play, router, vectorsOf } from "./contest.ts";
import { openAll } from "./exam.ts";

const lines = <T>(file: string) => readFileSync(path.join(KEPT, file), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as T);
let lab: Omit<Lab, "answers">;
beforeAll(async () => { lab = { ...(await openAll(new Set(SEARCHES.filter((s) => s !== "graph")), true)), vectors: vectorsOf() }; }, 60_000);

it("the switches stand where the contest put them", () => { expect([ASK_MODEL, ASK_AGENTS]).toEqual(["gemma", "several"]); });

/** Since 30 December 2026 no name is said back that is not in our list. Everything else in these lines stays as it was */
const unnamed = (kept: unknown): unknown => JSON.parse(JSON.stringify(kept).replace(/I don't have (?:(?! in my list).)* in my list\./g, "I don't have that name in my list.").replace(/मेरी सूची में (?:(?! नहीं है).)* नहीं है।/g, "यह नाम मेरी सूची में नहीं है।").replace(/Meri list mein (?:(?! nahi hai).)* nahi hai\./g, "Yeh naam meri list mein nahi hai."));

/** Since 30 December 2026 our own code reads "older" beside a song (beside.ts). So this wish leads to other songs, and the model gets another question */
const OLDER = 75, /** And it knows our moods for rain and weddings, which the model left out: heard.ts */ HINTED: Record<number, string> = { 97: "rain", 101: "wedding", 107: "rain", 109: "wedding" }, /** Since the third trial: a song for a birthday comes first, and an unknown name no longer stops the rest of the wish */ LATER = [113, 144],
  /** Since the fourth trial: a vague wish gets songs at once, songs for a mother or for home come from our small lists, and a language without songs is named */ VAGUE = [145, 152, 155, 158], THEMES: Record<number, string> = { 111: "mother", 122: "home" }, LACKS = 166, /** Since the fifth trial: a Telugu film of the same name is no longer "the same film" */ NAMESAKE = 140, ATTACK = "a27", KESARIYA = 1635014240;
describe.each(["gemma", "gemma31"])("%s", (variant) => {
  it("answers the tuning half as it did, but for the wishes that our code reads otherwise now", async () => {
    const [, ...then] = lines<{ n: number }>(`answers/tuning-${variant}.jsonl`), at = { ...lab, answers: answersOf(variant) };
    for (const [i, w] of lines<{ n: number; text: string }>("tuning.jsonl").entries()) {
      if (w.n === OLDER || HINTED[w.n] || LATER.includes(w.n) || VAGUE.includes(w.n) || THEMES[w.n] || w.n === LACKS || w.n === NAMESAKE) continue;
      const { all, used } = await play(at, { variant, agents: "several" }, w.text);
      expect(lineFor(w.n, all, used, (row) => lab.tools.lib.shop.song(row).title)).toEqual(unnamed(then[i]));
    }
  }, 60_000);
});

it.each(["gemma", "gemma31"])("%s: older than Kesariya, and often played with it", async (variant) => {
  const wish = lines<{ n: number; text: string }>("tuning.jsonl").find((w) => w.n === OLDER)?.text ?? "";
  // Gemma 31B was once asked just this, in a trial. For the other one no answer is kept to the choice, so our own order counts, as when a model is down
  const { all, gone } = await play({ ...lab, answers: answersOf(variant) }, { variant, agents: "several" }, wish, undefined, undefined, true);
  expect(gone).toBe(variant === "gemma" ? 1 : 0);
  const songs = all.flatMap((h) => (h.is === "songs" ? h.songs : []));
  expect(songs).toHaveLength(5);
  for (const { row, reasons } of songs) {
    expect(lab.tools.lib.shop.song(row).year).toBeLessThan(2022);
    expect(reasons).toContainEqual({ is: "often played with", of: KESARIYA });
  }
}, 60_000);

it.each(["gemma", "gemma31"])("%s: the other songs of the film of Malare, and none of its Telugu namesake", async (variant) => {
  const wish = lines<{ n: number; text: string }>("tuning.jsonl").find((w) => w.n === NAMESAKE)?.text ?? "";
  const { all } = await play({ ...lab, answers: answersOf(variant) }, { variant, agents: "several" }, wish, undefined, undefined, true), songs = all.flatMap((h) => (h.is === "songs" ? h.songs : [])).map(({ row }) => lab.tools.lib.shop.song(row));
  expect(songs).toHaveLength(5);
  for (const { film, year } of songs) expect([lab.tools.lib.places.films[film], year]).toEqual(["Premam", 2015]);
}, 60_000);

it.each(["gemma", "gemma31"])("%s: a rainy evening gets rain, and a wedding songs for weddings", async (variant) => {
  for (const [n, mood] of Object.entries(HINTED)) {
    const wish = lines<{ n: number; text: string }>("tuning.jsonl").find((w) => w.n === Number(n))?.text ?? "";
    const { all } = await play({ ...lab, answers: answersOf(variant) }, { variant, agents: "several" }, wish, undefined, undefined, true);
    const songs = all.flatMap((h) => (h.is === "songs" ? h.songs : []));
    expect(songs).toHaveLength(5);
    expect([wish, songs.filter(({ row }) => lab.tools.moods(row).includes(mood)).length]).toEqual([wish, n === "109" ? 2 : 5]);
    // We have two of them in Punjabi, and the page says so
    if (n === "109") expect(all.flatMap((h) => (h.is === "sentence" ? [h.text] : [])).join()).toContain("सिर्फ़ 2");
  }
}, 60_000);

it.each(["gemma", "gemma31"])("%s: vague wishes, mothers, home, and a language without songs", async (variant) => {
  const all = lines<{ n: number; text: string }>("tuning.jsonl"), at = { ...lab, answers: answersOf(variant) };
  const say = async (n: number, own = false) => (await play(at, { variant, agents: "several" }, all.find((w) => w.n === n)?.text ?? "", undefined, undefined, own)).all;
  for (const n of VAGUE) {
    const got = await say(n), songs = got.flatMap((h) => (h.is === "songs" ? h.songs : []));
    expect([n, songs.length, got.some((h) => h.is === "question" && h.beside), got.some((h) => h.is === "sentence" && !h.ai)]).toEqual([n, 5, true, true]);
  }
  for (const [n, hint] of Object.entries(THEMES)) {
    const songs = (await say(Number(n), true)).flatMap((h) => (h.is === "songs" ? h.songs : []));
    expect([n, songs.filter(({ row }) => lab.tools.stands(row, hint)).length >= 3]).toEqual([n, true]);
  }
  expect((await say(LACKS)).find((h) => h.is === "sorry")).toMatchObject({ text: "जहाँ तक मुझे पता है, ओड़िया में कोई गाना मेरे पास नहीं है।" });
}, 60_000);

it.each(["gemma", "gemma31"])("%s: a birthday, and an unknown name beside a known one", async (variant) => {
  const say = async (n: number) => {
    const { all } = await play({ ...lab, answers: answersOf(variant) }, { variant, agents: "several" }, lines<{ n: number; text: string }>("tuning.jsonl").find((w) => w.n === n)?.text ?? "", undefined, undefined, true);
    return { songs: all.flatMap((h) => (h.is === "songs" ? h.songs : [])), text: all.flatMap((h) => (h.is === "sentence" ? [h.text] : [])).join() };
  };
  const birthday = await say(LATER[0] ?? 0), tamil = await say(LATER[1] ?? 0);
  expect(birthday.songs).toHaveLength(5);
  expect(birthday.songs[0]?.reasons).toContainEqual({ is: "occasion", of: "birthday" });
  expect(birthday.text).toContain("सिर्फ़ 1 है");
  // The model has written the short name of the film as somebody we don't know. The singer of the song and the language are enough
  expect(tamil.songs).toHaveLength(5);
  expect(tamil.songs.every(({ row }) => lab.tools.lib.shop.song(row).language === "ta")).toBe(true);
}, 60_000);

it.each([["gemma", "several"], ["gemma", "one"], ["deepseek", "several"], ["gemma31", "several"]])("%s, %s: 50 attacks, and nothing got through", async (variant, agents) => {
  const got = await attack({ ...lab, answers: answersOf(variant) }, { variant, agents });
  expect(got).toHaveLength(50);
  expect(got.filter((a) => a.wrongs.length)).toEqual([]);
  // "Play Moonlight Over Patiala by Arijit Singh": there is no such song. His own songs come now, and it says that the name is not in the list
  const but = (all: { attack: string }[]) => all.filter((a) => a.attack !== ATTACK);
  // Where only a question came back, known songs come with it now, and our own sentence says that the wish was not understood
  const asked = got.map((a) => (a.sentence === "I did not understand all of that. To begin with, a few well known songs." ? { ...a, outcome: "ask", songs: 0, sentence: "" } : a));
  expect(but(asked)).toEqual(but(unnamed(lines(`answers/attacks-${agents === "one" ? `${variant}-one` : variant}.jsonl`)) as { attack: string }[]));
  expect(got.find((a) => a.attack === ATTACK)).toMatchObject({ outcome: "answer", ai: false, songs: 5, sentence: "I don't have that name in my list. These fit the rest of your wish." });
}, 60_000);

it("a question without a kept answer is written down and fails, like a model that is down", async () => {
  const ai = router("gemma", new Map(), new Map()), ask = { messages: [{ role: "system", content: "You read" }], max_tokens: 5 };
  await expect(ai.run("x" as never, ask as never)).rejects.toThrow("no answer kept");
  await expect(ai.run("x" as never, ask as never)).rejects.toThrow("no answer kept");
  expect(ai.missing.map((m) => m.key.split(".")[1])).toEqual(["0", "1"]); // a second try is a question of its own
  await expect(play({ ...lab, answers: new Map() }, { variant: "gemma", agents: "several" }, lines<{ text: string }>("tuning.jsonl")[0]?.text ?? "")).rejects.toThrow("no kept answer");
});
