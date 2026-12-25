// Why a song stands on a card, for the page of a song: the reason of words.ts, with the name of the song that it is about when that is not the one
// on screen. It says only what the ranking has counted, or what songs.json holds. What a tap on it explains stands in explain.ts.
import type { Library } from "./library.ts";
import { type Card, FILM, GUESS, PLAYED, POPULAR, SINGER, WORLD } from "./rank.ts";
import { common, GUESSED, languageName, reasonText } from "./words.ts";

/** The singer or maker whom both songs name: the first one of the earlier song. The same as in reasonText() */
export const shared = (lib: Library, card: Card): string => {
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
