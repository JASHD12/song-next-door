// Why a song stands on a card, for the page of a song: the reason of words.ts, with the name of the song that it is about when that is not the one
// on screen, and one or two sentences that explain it after a tap. Every sentence says only what the ranking has counted, or what songs.json holds.
import type { Library } from "./library.ts";
import { type Card, FANS, FILM, GUESS, PLAYED, POPULAR, SINGER, WORLD } from "./rank.ts";
import { common, factsOf, GUESSED, languageName, latelyOn, reasonText } from "./words.ts";

/** The people of ListenBrainz: see section 6 of HANDOVER.md, also for the numbers three and five */
const WHO = "listeners who share their music history in public";

/** The singer or maker whom both songs name: the first one of the earlier song. The same as in reasonText() */
const shared = (lib: Library, card: Card): string => {
  const singers = lib.shop.song(card.row).singers;
  return card.because < 0 ? "" : (lib.places.singers[lib.shop.song(card.because).singers.find((k) => singers.includes(k)) ?? -1] ?? "");
};

/**
 * The reason on a card. here: the row on screen. liked: did the visitor like the song that brought this one? A like counts for the next songs, and
 * so do the last songs of the visit. Without its name nobody could see where "Also by Alka Yagnik" comes from.
 */
export function cardReason(lib: Library, card: Card, here: number, liked: (id: number) => boolean): string {
  const text = reasonText(lib, card);
  const { because, reason, src } = card;
  if (because < 0 || because === here || src === "new" || reason === POPULAR) return text;
  const { id, title } = lib.shop.song(because);
  if (liked(id)) return `You liked ${title}. ${reason === PLAYED ? "Often played with it" : text}`;
  if (reason === FILM) return `${text.split(":")[0]} as ${title}`;
  if (reason === SINGER && shared(lib, card)) return `${text}, like ${title}`;
  if (reason === GUESS && text !== GUESSED) {
    const { language, decade } = common(lib, lib.shop.song(because), lib.shop.song(card.row));
    return `${language ? (language === languageName(lib, WORLD) ? "International" : `In ${language}`) : `From the ${decade}`}, like ${title}`;
  }
  return text;
}

/** What a tap on the reason says: what it means, and where we know it from. here and liked as above. */
export function explained(lib: Library, card: Card, here: number, liked: (id: number) => boolean): string {
  const { because, reason, row, src } = card;
  const song = lib.shop.song(row);
  const other = because < 0 ? null : lib.shop.song(because);
  const that = `“${other?.title}”`;
  const by = shared(lib, card);
  // The chip says it when the visitor liked that song. When they only had it on screen, it is said here.
  const last = other && because !== here && !liked(other.id) ? ` ${that} is one of your last songs.` : "";
  const singer = (k: number | undefined) => (k === undefined ? "" : (lib.places.singers[k] ?? ""));
  const language = languageName(lib, song.language);

  if (src === "new") return `This song was ${latelyOn(lib, lib.charts.get(row)).replace("Lately ", "")} lately${reason === SINGER && by ? `, and ${by} is named on it and on ${that}` : ""}. We do not know yet which songs people play with it.`;
  if (other && reason === PLAYED) return `At least three ${WHO} played this song and ${that} close together.${last}`;
  const { film, filmKind } = factsOf(lib, row);
  if (other && reason === FILM && film) return `This song and ${that} are both from the ${filmKind.toLowerCase()} ${film}.${last}`;
  if (other && reason === SINGER && by) return `${by} is named on this song and on ${that}.${last}`;
  const [theirs, mine] = [singer(other?.singers[0]), singer(song.singers[0])];
  if (reason === FANS && theirs && mine) return `At least five ${WHO} play both ${theirs} and ${mine}.${last}`;
  if (reason === POPULAR) return `One of the best-known ${song.language === WORLD ? "international " : language ? `${language} ` : ""}songs among the ${WHO}.`;
  if (!other) return "We know too little about this song to say more.";
  const both = common(lib, other, song);
  const same = [both.language && (song.language === WORLD ? "international" : `in ${language}`), both.decade && `from the ${both.decade}`].filter(Boolean).join(" and ");
  return `Too few ${WHO} played this song and ${that} together for us to be sure.${same ? ` Both are ${same}.` : " So this is only a guess."}`;
}
