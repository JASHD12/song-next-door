// Our own artwork: for songs without a cover, and for languages, decades, singers and mixes. The colour is that of the film (wall.ts), the pattern
// that of the decade, and in the calm corner stands a letter or a name. The patterns are drawn by hand in public/art.svg. Nothing comes from outside.
import type { ComponentChildren } from "preact";
import { placed } from "./folder.ts";
import type { Shown } from "./page.ts";

/** Most songs are from these decades, so there are more patterns for them, or a shelf would look all the same */
const MORE: Record<number, number> = { 2010: 2, 2020: 3 };

/** The pattern of a year: one for each decade from the 1950s to the 2020s. Without a year: the doors of this site. id: of the song, which keeps its pattern everywhere */
export function patternOf(year: number | string, id = 0): string {
  const y = Number(year);
  if (!y) return "door";
  const decade = Math.min(Math.max(y - (y % 10), 1950), 2020);
  const one = id % (MORE[decade] ?? 1);
  return `t${decade}${one ? `-${one}` : ""}`;
}

const SCRIPTS: [RegExp, string][] = [[/\p{Script=Devanagari}/u, "hi"], [/\p{Script=Tamil}/u, "ta"], [/\p{Script=Telugu}/u, "te"], [/\p{Script=Malayalam}/u, "ml"], [/\p{Script=Kannada}/u, "kn"], [/\p{Script=Bengali}/u, "bn"], [/\p{Script=Gurmukhi}/u, "pa"], [/\p{Script=Gujarati}/u, "gu"], [/\p{Script=Arabic}/u, "ur"], [/\p{Script=Oriya}/u, "or"]];
/** The language that a text in Indian letters is probably in, so that the browser takes the right font. undefined for Latin letters */
export const langOf = (text: string): string | undefined => (/^[\0-\u024f]*$/.test(text) ? undefined : SCRIPTS.find(([script]) => script.test(text))?.[1]);

/** The first letter that can be read, as a large one */
export const letterOf = (text: string): string => [...text.normalize("NFC").replace(/[^\p{L}\p{N}]/gu, "")][0]?.toUpperCase() ?? "♪";

/**
 * A name under a narrow tile. A word of eleven letters or more may be divided near its middle, before a consonant with a vowel, with a hyphen that
 * shows only when it is needed: "Balasubrah-manyam". Otherwise its last letter would stand alone on the next line.
 */
export function dividable(name: string): string {
  return name.replace(/[a-z]{11,}/gi, (word) => {
    const places = [...word.matchAll(/(?<=..)(?:(?<![bcdfgkpst])[hlry]|[b-dfgjkmnp-qstv-xz])(?=[aeiou].)/gi)].map(({ index }) => index);
    const best = places.sort((a, b) => Math.abs(a - word.length / 2) - Math.abs(b - word.length / 2))[0];
    return best ? `${word.slice(0, best)}\u00ad${word.slice(best)}` : word;
  });
}

interface Props {
  /** 0 to 5, as in wall.ts */
  colour: number;
  /** The year of the song or decade, 0 for none */
  year?: number | string;
  /** The number of the song */
  id?: number | undefined;
  /** Another form: "round" for singers, "arch" for decades, "script" for a square with a name. Without one it is a square */
  form?: "round" | "arch" | "script" | "";
  /** What stands in the calm corner */
  children?: ComponentChildren;
}

/** A drawn tile. It is as wide as its place, and only to look at: what it stands for is written beside it. */
export const Art = ({ colour, year = 0, id = 0, form = "", children }: Props) => (
  <span class={`art c${colour} ${form}`} aria-hidden="true">
    <svg><use href={`${placed("/art.svg")}#${patternOf(year, id)}`} /></svg>
    {children && <b>{children}</b>}
  </span>
);

/** The tile of a song: its colour, its decade and its first letter */
export const SongArt = ({ song }: { song: Shown }) => <Art colour={song.colour} year={song.facts.year} id={song.id}>{letterOf(song.facts.title)}</Art>;
