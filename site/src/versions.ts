// Which songs are versions of another one: remixes, covers, live recordings and so on. bring.ts reads pasted lists with these words, and the
// song finder leaves such songs out when the visitor wants that. A title is all that we have to go by.
import type { Library } from "./library.ts";

/** Words that tell a version from the original. Two songs with different ones are never taken for the same */
const VERSIONS: [RegExp, string][] = [
  [/remix|mashup|^mix(es|ed)?$|^(flip|bootleg|dj|edit|medley|jhankar|trap|edm|club|house|dance|lounge|afrobeat)$/, "remix"],
  [/^(cover|covers|rendition|tribute|recreated|recreation|rebirth|revival|revisited|trending)$/, "cover"],
  [/^(live|concert|session|sessions|cokestudio|encore)$/, "live"], [/^(unplugged|acoustic|stripped)$/, "unplugged"],
  [/lofi|^(slowed|reverb|sped|nightcore|8d|chill)$/, "lofi"],
  [/^(instrumental|karaoke|bgm|theme|score|flute|piano|guitar|violin|sitar|veena|saxophone|interlude|intro|outro)$/, "instrumental"],
  [/^(reprise|reprised)$/, "reprise"], [/^female$/, "female"], [/^male$/, "male"], [/^duet$/, "duet"], [/^sad$/, "sad"], [/^happy$/, "happy"],
  [/^(i{2,3}|iv|vi{0,3})$/, "a later part"],
  [/^(rap|rock|qawwali|ghazal|folk|classical|hiphop|sufi|jazz|romantic|kids|children|extended|short|version|part|pt|vol|chapter)$/, "version"],
];
const LANGUAGES = /^(hindi|tamil|telugu|malayalam|kannada|bengali|bangla|marathi|punjabi|gujarati|urdu|haryanvi|bhojpuri|odia|assamese|rajasthani|english|sinhala|nepali|arabic|spanish)$/;
export const wordsOf = (text: string): string[] => text.toLowerCase().replace(/\blo[- ]?fi\b/g, "lofi").replace(/\bcoke studio\b/g, "cokestudio").replace(/\bhip[- ]?hop\b/g, "hiphop").split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
/** What the words say about the version: "remix", or "in tamil". A number belongs to it as well: "Part 2" */
export const versionOf = (words: string[]): Set<string> =>
  new Set(words.flatMap((word) => (LANGUAGES.test(word) ? [`in ${word === "bangla" ? "bengali" : word}`] : VERSIONS.filter(([kind]) => kind.test(word)).map(([, name]) => name))));

/** What stands behind the title itself: "(From …)", "- Remix" */
export const behind = (title: string): string => {
  const cuts = [" (", " [", " - ", " | "].map((sign) => title.indexOf(sign)).filter((i) => i > 0);
  return cuts.length ? title.slice(Math.min(...cuts)) : "";
};
/** These words stand in the middle of a title only when it is a version: "Kesariya Lofi Flip". The others may be a part of its name: "Dance Pe Chance" */
const PLAIN = /remix|mashup|lofi|^(unplugged|reprise|karaoke|instrumental|nightcore|slowed)$/;
/** Behind a title these say nothing by themselves: a part of a longer work, a studio where new songs begin too, "Come Dance With Me" */
const NONE = /^(part|pt|vol|chapter|i{2,3}|iv|vi{0,3}|cokestudio|session|sessions|theme|score|intro|outro|interlude|title|bonus|house|dance|club|lounge|chill|folk|rap)$/;
const KIND = /^(?!in |a later part)/;

/**
 * Is this song a version of another one? Its title says so, or it has the same title as a better-known song of the same singer or film
 * and something more behind it: "Pasoori (1 Min Music)".
 */
export function isVersion({ shop }: Pick<Library, "shop">, row: number, twins: (base: string) => number[]): boolean {
  const { title, singers, film } = shop.song(row);
  const words = wordsOf(title);
  const more = wordsOf(behind(title)).filter((word) => !NONE.test(word));
  if (words.slice(1).some((word) => PLAIN.test(word)) || [...versionOf(more)].some((kind) => KIND.test(kind))) return true;
  if (!more.length || /\d/.test(more.join())) return false;
  return twins(shop.base(row)).some((other) => {
    const song = shop.song(other);
    return other < row && !behind(song.title) && ((film >= 0 && song.film === film) || song.singers.some((k) => singers.includes(k)));
  });
}
