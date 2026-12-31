// What the page of "Ask for a song" says: what is being done, why a song is there, what a tap on an answer means, and what went wrong.
// Names come from our song list and from the visitor. Whoever draws these words shows them as text.
import type { Library } from "../library.ts";
import { WORLD } from "../rank.ts";
import { factsOf, languageName } from "../words.ts";
import type { Choice } from "./question.ts";
import type { Nots } from "./not.ts";
import { FIVE, type Plan, type Speech } from "./shapes.ts";
import type { Open, Reason } from "./tools.ts";
import type { Happening } from "./turn.ts";

type Of<K extends Happening["is"]> = Extract<Happening, { is: K }>;
const count = (n: number) => n.toLocaleString("en-IN");
const list = (words: string[]) => (words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : (words[0] ?? ""));

/** While it works */
export const DOING: Record<Of<"working">["at"], string> = {
  plan: "Reading your wish", search: "Looking through our songs", choose: "Choosing among the best", host: "Writing a sentence about them",
};

/** The facts that a wish named, in plain words */
export function checked(p: Plan, nots?: Nots): string {
  const facts: [boolean, string][] = [
    [p.languages.length + p.notLanguages.length > 0, "language"], [p.from + p.to > 0 || !!nots?.years.length, "years"], [p.singers.length + p.notSingers.length > 0, "singers"], [p.composers.length > 0, "composer"],
    [p.films.length + p.notFilms.length > 0, "film"], [p.moods.length > 0 || !!nots?.moods.length, "mood"], [p.voice !== undefined, "voices"], [p.known !== "", "how well known"], [p.clean, "explicit words"],
  ];
  return list(facts.flatMap(([on, name]) => (on ? [name] : [])));
}
/** What our search has done */
export function looked({ songs, sure, open, plan, nots, left = 0 }: Of<"looked">): string[] {
  const facts = checked(plan, nots), may = open ? `${count(open)} may fit` : "";
  // With fewer than five that surely fit, the others that are shown come from those that may
  const fit = !sure ? may || "none fits" : sure < FIVE && may ? `${sure} surely ${sure === 1 ? "fits" : "fit"}, ${may}` : `${count(sure)} fit${sure === 1 ? "s" : ""}`;
  return [`Looked at ${count(songs)} songs`, ...(facts ? [`checked ${facts}: ${fit}`] : []), ...(left ? [`left out ${count(left)} whose voices we do not know`] : [])];
}

/** What our own small lists are for, by theme */
const THEME: Record<string, string> = { lullaby: "A lullaby", mother: "A song about a mother", home: "A song about home", friends: "A song about friendship", bidaai: "For a bride who leaves home" };
const DAY: Record<string, string> = { birthday: "birthdays", ganesh: "Ganesh Chaturthi", newyear: "New Year" };
const NOT_KNOWN: Record<Open, string> = { language: "Language not known", years: "Year not known", composer: "Composer not known", known: "Not sure how well known", mood: "Mood not known" };
/** The card names the year of the film or album, and we know that an old voice is on it: `year` in tools.ts */
const OLDER = "The recording may be older";
/** Two reasons are enough. Then, just as plainly, what we do not know about the song */
export function whyOf(lib: Library, row: number, reasons: Reason[], unsure: Open[]): string {
  const moods = reasons.flatMap((r) => (r.is === "mood" ? [r.of] : []));
  return [...new Set(reasons.map((r) => (r.is === "mood" ? `Our mood label: ${list(moods)}` : reasonOf(lib, row, r))).filter(Boolean))].slice(0, 2).concat(unsure.map((o) => (o === "years" && lib.shop.song(row).year ? OLDER : o === "language" && lib.shop.song(row).language ? `Our list calls it ${languageName(lib, lib.shop.song(row).language)}` : NOT_KNOWN[o]))).join(" · ");
}
function reasonOf(lib: Library, row: number, r: Exclude<Reason, { is: "mood" }>): string {
  const facts = factsOf(lib, row);
  switch (r.is) {
    case "title": return "The song we think you named"; // a title is found by its sound too, and a model has read the wish
    case "language": return r.of === WORLD ? "An international song" : `In ${languageName(lib, r.of)}`;
    case "occasion": return THEME[r.of] ?? `A song for ${DAY[r.of] ?? capital(r.of)}`;
    case "film": return `From the ${facts.filmKind.toLowerCase()} ${r.of}`;
    case "singers": return `With ${r.of}`;
    case "composer": return `Music by ${r.of}`;
    case "years": return `From ${facts.year}`;
    case "voice": return r.of === "woman" ? "Every singer named is a woman" : "Every singer named is a man";
    case "known": return `${r.of === "well" ? "Well" : "Less"} known${facts.language ? ` in ${facts.language}` : ""}`;
  }
  const from = lib.shop.rowOf.get(r.of);
  if (from === undefined) return "";
  const other = factsOf(lib, from), both = facts.singers.find((name) => other.singers.includes(name));
  switch (r.is) {
    case "often played with": return `Often played with ${other.title}`;
    case "same film": return `Same ${facts.filmKind.toLowerCase()} as ${other.title}`;
    case "same singer": return both ? `Also by ${both}` : "";
    case "fans also play": return other.singers[0] && facts.singers[0] ? `Fans of ${other.singers[0]} also play ${facts.singers[0]}` : "";
  }
}

/** What a tap on the reasons says: where we know it from, and how far to trust it */
export function aboutOf(lib: Library, reasons: Reason[], unsure: Open[]): string {
  const title = (id: number) => { const row = lib.shop.rowOf.get(id); return row === undefined ? "a song of your wish" : `“${factsOf(lib, row).title}”`; };
  const says = reasons.map((r): string => {
    switch (r.is) {
      case "mood": return "Two AI models labelled our songs, and a mood counts only where both agree. It can still be wrong.";
      case "occasion": return "We chose these songs by hand, so many may be missing.";
      case "voice": return "Wikidata says so of everybody who is named on it. Somebody who is not named may sing along.";
      case "composer": return "Our song list, MusicBrainz or Wikidata names them.";
      case "often played with": return `At least three listeners who share their music history in public played this song and ${title(r.of)} close together.`;
      case "fans also play": return "At least five listeners who share their music history in public play the main singers of both songs.";
      case "known": return "Counted from listeners who share their music history in public.";
      default: return "Our song list says so.";
    }
  });
  return [...new Set(says)].slice(0, 2).concat(unsure.length ? ["What we do not know is said too. It may still fit."] : []).join(" ");
}

/** The answers in the visitor's own way of writing. In Latin letters most of them are the English words */
const NEITHER: Record<Speech, string> = { en: "Neither", hi: "दोनों नहीं", hinglish: "Dono nahi" }, ANY: Record<Speech, string> = { en: "No preference", hi: "कुछ भी चलेगा", hinglish: "Kuch bhi chalega" };
const HINDI: Record<string, string> = {
  hi: "हिंदी", ta: "तमिल", pa: "पंजाबी", te: "तेलुगु", ml: "मलयालम", ur: "उर्दू", bn: "बांग्ला", kn: "कन्नड़", hr: "हरियाणवी", mr: "मराठी", en: "अंग्रेज़ी", bh: "भोजपुरी", gu: "गुजराती", as: "असमिया", ra: "राजस्थानी", or: "ओड़िया", wo: "विदेशी",
  romantic: "रोमांटिक", sad: "उदास", heartbreak: "दिल टूटने वाले", happy: "ख़ुशी वाले", calm: "सुकून वाले", inspiring: "हौसला देने वाले", funny: "मज़ेदार", party: "पार्टी", wedding: "शादी", rain: "बारिश", devotional: "भक्ति", patriotic: "देशभक्ति", family: "परिवार", travel: "सफ़र", sufi: "सूफ़ी", ghazal: "ग़ज़ल", classical: "शास्त्रीय", rap: "रैप",
};
/** The line under a question */
export const NO_NEED: Record<Speech, string> = {
  en: "You don’t have to answer. A tap brings five other songs.", hi: "जवाब देना ज़रूरी नहीं है। एक टैप पर पाँच और गाने आ जाएँगे।", hinglish: "Jawab dena zaroori nahi hai. Ek tap par paanch aur gaane aa jayenge.",
};
const span = ([from, to]: [number, number], speech: Speech): string => ({
  en: !from ? `${to} and before` : !to ? `${from} and later` : `${from} to ${to}`, hi: !from ? `${to} और पहले` : !to ? `${from} और बाद` : `${from} से ${to}`, hinglish: !from ? `${to} aur pehle` : !to ? `${from} aur baad` : `${from} se ${to}`,
})[speech];

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
/** An answer on its button. A song: its title, the page draws more of it */
export function choiceText(lib: Library, c: Choice, speech: Speech = "en"): string {
  switch (c.is) {
    case "language": return (speech === "hi" && HINDI[c.of]) || languageName(lib, c.of);
    case "years": return span(c.of, speech);
    case "mood": return (speech === "hi" && HINDI[c.of]) || capital(c.of);
    case "song": return factsOf(lib, c.of).title;
    case "neither": return NEITHER[speech];
    case "any": return ANY[speech];
  }
}

/** When there are units again, on the visitor's own clock */
export function when(again: number, now = new Date()): string {
  const at = new Date(again), time = at.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  return at.toDateString() === now.toDateString() ? `at ${time}` : `tomorrow at ${time}`;
}
export type Why = Of<"sorry">["why"] | "stopped" | "files";
/** Why there are no songs. `other`, `missing`, `unknown` and `none` bring their own words, in the language of the wish */
export function sorryText(why: Why, again = 0, now = Date.now()): string {
  const minutes = Math.ceil((again - now) / 60_000);
  switch (why) {
    case "limit": return `The AI has answered as many wishes as it can for now.${!again ? "" : minutes > 90 ? ` It goes on ${when(again)}.` : ` Come back in about ${Math.max(1, minutes)} ${minutes > 1 ? "minutes" : "minute"}.`} Search and song finder work as always.`;
    case "busy": return "The AI is busy. Try again in a moment. Search and song finder work without it.";
    case "down": return "The AI does not answer right now. Search and song finder work without it.";
    case "slow": return "This took too long, so we stopped. Try again, or search without the AI.";
    case "offline": return "We cannot reach our server. Check your connection.";
    case "files": return "Could not load what the search needs. Check your connection.";
    case "refused": return "This page is older than the site. Load it again, and then ask once more.";
    case "stopped": return "Stopped. You can change your wish below.";
    default: return "";
  }
}
