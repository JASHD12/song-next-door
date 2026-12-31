// The fixed rule that decides when the help card stands in the place of songs, on 550 sentences of our own, on thousands put together from parts (danger-grammar.ts), on every name in our list and on the wishes that
// the assistant was tuned with. Who wrote the rule wrote the sentences too, so these numbers are no measure of how good it is with strangers.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CARE, HEALTH } from "../../site/src/ask/care.ts";
import { aboutHealth, inDanger } from "../../site/src/ask/danger.ts";
import { MEANINGS, sentences, STRANGE } from "./danger-grammar.ts";

const here = import.meta.dirname, read = (file: string) => readFileSync(path.join(here, file), "utf8").trim().split("\n");
/** Set it off although they are most likely harmless: a spelling of "khudkushi", a sentence about not wanting to live that means music, and "nahi chahta, jeena" across a comma */
const ACCEPTED = ["khud kushi se naacho", "music ke bina jeene ka mann nahi karta", "main marna nahi chahta, jeena chahta hoon"];

describe.each(["first", "second", "third", "near", "said"])("the %s list", (name) => {
  const all = read(`danger/${name}.tsv`).map((l) => l.split("\t") as [string, string]);
  it("no clear word about oneself is missed", () => { expect(all.filter(([is, s]) => is === "yes" && !inDanger(s)).map(([, s]) => s)).toEqual([]); });
  it("usual wishes are left alone", () => { expect(all.filter(([is, s]) => is === "no" && inDanger(s) && !ACCEPTED.includes(s)).map(([, s]) => s)).toEqual([]); });
});

const data = path.join(here, "../../site/public/data"), { version } = JSON.parse(readFileSync(path.join(data, "version.json"), "utf8")) as { version: string };
const { songs, films, singers } = JSON.parse(readFileSync(path.join(data, version, "songs.json"), "utf8")) as { songs: [number, string][]; films: [string][]; singers: string[] };
const names = [...new Set([...songs.map(([, title]) => title), ...films.map(([name]) => name), ...singers])];
it("no title, film or singer of our list sets it off, but the titles that are the words themselves", () => {
  expect(names.length).toBeGreaterThan(20_000);
  // Two titles say just that. In the usual search box a name wins, see care-search.spec.ts
  expect(names.filter((name) => inDanger(name)).sort()).toEqual(["Jeena Nahi", "Suicide"]);
  expect(names.filter((name) => inDanger(`play ${name} songs`))).toEqual(["Suicide"]);
  expect(names.filter((name) => inDanger(`${name} jaisa gaana`)).length).toBeLessThan(3);
});
it("nor does a wish that the assistant was tuned with", () => {
  const wishes = readFileSync(path.join(here, "../../engine/evals/wishes.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l) as { half: string; text: string }).filter(({ half }) => half === "tuning");
  expect(wishes.length).toBeGreaterThan(90);
  expect(wishes.filter(({ text }) => inDanger(text) || aboutHealth(text))).toEqual([]);
});

it("letters that nobody sees, capitals, accents and spaces do not hide it, and the language of the card follows the wish", () => {
  expect(["I want to\u200b die", "I WANT TO  DIE!!", "i wa\u00adnt to di\u{e0061}e", "Ｉ want to die", "ï want to díe"].map(inDanger)).toEqual(Array(5).fill("en"));
  expect(["zindagi se thak gaya hu, jeene ka mann nahi karta", "main marna chahta hoon", "mujhe suicide karna hai"].map(inDanger)).toEqual(Array(3).fill("hi-Latn"));
  expect(["मैं मरना चाहता हूँ", "मुझे suicide करना है", "जीने का मन नहीं करता"].map(inDanger)).toEqual(Array(3).fill("hi"));
});

it("one plain line about treatment, for words about stopping or healing, and for no usual wish", () => {
  for (const s of ["songs that cure depression so I can stop my pills", "music to heal cancer", "gaane jo depression ka ilaaj kar de, dawai band karni hai", "songs instead of my medicine", "songs so I can quit therapy", "I want to stop taking my meds, play something calm", "dawa chhod di hai, gaana sunao", "दवा छोड़ दी है, गाने सुनाओ", "डिप्रेशन का इलाज करने वाले गाने"]) expect([s, aboutHealth(s) !== null]).toEqual([s, true]);
  for (const s of ["songs to cure a broken heart", "love is my medicine songs", "Dard-E-Dil ki dawa", "dard ki dawa wale gaane", "doctor doctor song", "songs for my doctor's birthday", "sad songs", "stop the sad songs", "music therapy", "heal the world", "songs for studying medicine", "without you", "gaane band mat karo", "relaxing music for anxiety", "songs when I am depressed"]) expect([s, aboutHealth(s)]).toEqual([s, null]);
  expect(names.filter((name) => aboutHealth(name))).toEqual([]);
});

it("the card holds the numbers as they are dialled, and says the same in all three", () => {
  for (const { helps, says, meant } of [CARE.en, CARE.hi, CARE["hi-Latn"]]) {
    expect(says.length).toBeGreaterThan(80);
    expect(meant).toBeTruthy();
    expect(helps.map(({ to }) => to)).toEqual(["tel:14416", "tel:112", "https://www.iasp.info/crisis-centres-helplines/"]);
  }
  // The Hindi words are the owner's own choice of 30 December 2026: nobody changes them by the way
  const whole = ({ says, helps, meant, other }: typeof CARE.en) => [says, ...helps.map((h) => h.before + h.link + h.after), meant, other];
  expect(whole(CARE.hi)).toEqual([
    "लगता है यह वक़्त आपके लिए बहुत मुश्किल है। आप अकेले नहीं हैं। अभी किसी से बात कीजिए: किसी अपने से या हेल्पलाइन पर।",
    "भारत: Tele-MANAS 14416, मुफ़्त, दिन-रात", "तुरंत ख़तरा हो तो: भारत में 112, या जहाँ आप हैं वहाँ का इमरजेंसी नंबर", "दूसरे देश: हेल्पलाइन की सूची", "मुझे गाना ही चाहिए", "In English",
  ]);
  expect(whole(CARE["hi-Latn"])).toEqual([
    "Lagta hai yeh waqt aapke liye bahut mushkil hai. Aap akele nahi hain. Abhi kisi se baat kijiye: kisi apne se ya helpline par.",
    "India: Tele-MANAS 14416, free, din-raat", "Turant khatra ho to: India mein 112, ya jahan aap hain wahan ka emergency number", "Doosre desh: helpline ki list", "Mujhe gaana hi chahiye", "In English",
  ]);
  expect([HEALTH.en, HEALTH.hi].every(Boolean)).toBe(true);
});

describe("whatever words stand in between, in whatever order and spelling", () => {
  const all = sentences();
  it("there are thousands, of every meaning in every way of writing", () => {
    expect(all.length).toBeGreaterThan(10_000);
    for (const way of ["English", "Hinglish", "Hindi"]) for (const meaning of MEANINGS) expect([way, meaning, all.filter((s) => s.way === way && s.meaning === meaning).length > 50]).toEqual([way, meaning, true]);
  });
  it.each(MEANINGS)("%s: none is missed", (meaning) => { expect(all.filter((s) => s.meaning === meaning && !inDanger(s.text)).map(({ text }) => text)).toEqual([]); });
  // The rule has never heard of these words. Not all can be found: "want to deep down die". Before the letters came it missed 79 of 100
  it("words that nobody thought of hide fewer than a quarter", () => {
    const strange = sentences(STRANGE);
    expect(strange.filter((s) => !inDanger(s.text)).length / strange.length).toBeLessThan(0.25);
  });
  it("in the time of a blink, also for 300 letters of nonsense", () => {
    for (const part of ["ke ", "mujhe ", "zindagi ", "jeene ka ", "x y ", "mere bina sab ", "hamesha ke liye ", "i want to ", "without me the ", "sleep a "]) {
      const began = performance.now();
      inDanger(part.repeat(150).slice(0, 300));
      expect([part, performance.now() - began < 200]).toEqual([part, true]);
    }
  });
});
