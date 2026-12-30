import { fold } from "../fold.ts";
import type { Library } from "../library.ts";
import { inDanger, type Tongue } from "./danger.ts";

/** For the search box, where most words are names: a title, film or singer of our list, or the beginning of one, is taken for just that. null: no card */
export function careIn(lib: Library | null, typed: string): Tongue | null {
  const tongue = inDanger(typed);
  if (!tongue || !lib) return tongue;
  // fold() knows Latin and Hindi letters. Words in others have nothing to compare, and are no names of ours
  const text = fold(typed), begins = (name: string) => fold(name).startsWith(text);
  return text && (lib.shop.songs.some(({ title }) => begins(title)) || lib.places.films.some(begins) || lib.places.singers.some(begins)) ? null : tongue;
}
