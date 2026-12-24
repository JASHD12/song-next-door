// Some songs had a wrong Apple number until it was corrected: `moved` in songs.json. What a visitor kept before still has it.
// This is a file of its own, loaded together with the songs, because the first view does not need it.
import type { Going } from "./going-on.ts";
import type { OwnList, Saved } from "./mine.ts";

export interface Things { likes: Saved[]; lately: Saved[]; lists: OwnList[]; going?: Going }
export type Renumber = <T extends Things>(things: T) => T;

/** The same things under the numbers that the songs have now. If both numbers of a song were there, it stays once, at its first place. */
export const renumber = (moved: ReadonlyMap<number, number>): Renumber => (things) => {
  const now = <S extends { id: number }>(songs: S[]): S[] => songs.map((song) => ({ ...song, id: moved.get(song.id) ?? song.id }));
  const once = (songs: Saved[]): Saved[] => {
    const seen = new Set<number>();
    return now(songs).filter(({ id }) => !seen.has(id) && seen.add(id));
  };
  const { likes, lately, lists, going } = things;
  const out = { ...things, likes: once(likes), lately: once(lately), lists: lists.map((list) => ({ ...list, songs: once(list.songs) })) };
  if (going) out.going = { queue: going.queue && { ...going.queue, songs: now(going.queue.songs) }, visit: going.visit && { ...going.visit, songs: now(going.visit.songs) } };
  return out;
};
