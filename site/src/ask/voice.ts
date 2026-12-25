// "Only women's voices": what a wish says about who sings. Plain rules read it, no model does: the form that the contest measured has no such field.
// What we know about a voice is what Wikidata states about the person. It is never guessed, not from a name and not by ear.
import type { Plan, Voice } from "./shapes.ts";

const WHO: Record<Voice, string> = {
  woman: "wom[ae]n|females?|lad(?:y|ies)|girls?|mahila(?:on)?|aurat(?:on)?|ladki(?:yon)?|महिला(?:ओं)?|औरत(?:ों)?|लड़की|लड़कियों|स्त्री",
  man: "m[ae]n|males?|gents|boys?|mard(?:on)?|purush(?:on)?|ladk[ae]|ladkon|पुरुष(?:ों)?|मर्द(?:ों)?|लड़के|लड़कों",
};
const VOICE = "voices?|singers?|vocals?|vocalists?|awa+[zj](?:on|en)?|aawa+[zj](?:on|en)?|gayak(?:on)?|gayika(?:on|yen)?|आवाज़?(?:ें|ों)?|गायक(?:ों)?|गायिका(?:ओं|एं|एँ)?";
const START = "(?<![\\p{L}\\p{M}\\p{N}])", END = "(?![\\p{L}\\p{M}\\p{N}])";
const said = (who: string, itself: string) => new RegExp(
  `${START}(?:(?:${who})(?:['’]?s)?['’]?\\s+(?:(?:ki|ke|ka|की|के|का)\\s+)?(?:${VOICE})|(?:sung|singing)\\s+by\\s+(?:only\\s+|just\\s+)?(?:an?\\s+|the\\s+)?(?:${who})${itself ? `|${itself}` : ""})${END}`, "giu");
const SAID: Record<Voice, RegExp> = { woman: said(WHO.woman, "gayika(?:on|yen)?|गायिका(?:ओं|एं|एँ)?"), man: said(WHO.man, "") };
/** "Male and female singers" */
const BOTH = (["woman", "man"] as const).map((one) => new RegExp(`${START}(?:${WHO[one]})\\s*(?:and|or|aur|ya|&|\\/|,|और|या)\\s*(?:${WHO[one === "man" ? "woman" : "man"]})${END}`, "iu"));
const NOT = /(?<![\p{L}\p{M}])(no|not|non|without|except|avoid|never|don['’]?t|bina|nahi|nahin|mat|na|बिना|नहीं|मत|न)(?![\p{L}\p{M}])/iu;

/** The voice that a wish asks for. null: it says nothing about voices. "": it does, but both, or a "not" stands near: better no filter than the wrong one */
export function voiceIn(wish: string): Voice | "" | null {
  const found = (["woman", "man"] as const).filter((v) => [...wish.matchAll(SAID[v])].length);
  const [one] = found;
  if (!one) return null;
  if (found.length > 1 || BOTH.some((both) => both.test(wish))) return "";
  for (const { 0: words, index } of wish.matchAll(SAID[one])) {
    const before = wish.slice(0, index).split(/[,.;!?।]|\s(?:but|and|or|aur|lekin|और|लेकिन)\s/u).at(-1) ?? "", after = wish.slice(index + words.length).trimStart().split(/\s+/).slice(0, 3).join(" ");
    if (NOT.test(before.trim().split(/\s+/).slice(-4).join(" ")) || NOT.test(after)) return "";
  }
  return one;
}

const ONLY_THAT = new RegExp(`${START}(?:${WHO.woman}|${WHO.man}|${VOICE}|sung|singing|only|by|a|the|['’]s)${END}`, "giu");
const rest = (text: string) => text.replace(ONLY_THAT, " ").replace(/['’]s?(?=\s|$)/g, " ").replace(/\s+/g, " ").trim();
/** The plan with this voice. A model that has no field for it puts the words where they do not belong: into a title or the name of a singer */
export function withVoice(plan: Plan, voice: Voice): Plan {
  return { ...plan, voice, kind: plan.kind === "other" ? "other" : "songs", words: rest(plan.words), singers: plan.singers.filter(rest), notSingers: plan.notSingers.filter(rest) };
}
