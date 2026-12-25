// The history, as the visitor sees it: one list. The record has two (mine.ts), because a song that was chosen or played says more than a page that
// was only looked at. Both lists, the last songs on the start page, "Where you stopped" and the search box speak of the same songs, so a song that
// is taken out here goes everywhere, and "Put back" brings it back everywhere.
import type { LeftVisit } from "./going-on.ts";
import { type Mine, MOST, type Saved } from "./mine.ts";

const newestFirst = (songs: Saved[]) => songs.toSorted((a, b) => b.at - a.at);

/** Every song that was open or played, newest first, each once */
export function pastOf({ lately, seen = [] }: Pick<Mine, "lately" | "seen">): Saved[] {
  const all = new Map<number, Saved>();
  for (const song of newestFirst([...lately, ...seen])) if (!all.has(song.id)) all.set(song.id, song);
  return [...all.values()];
}

/** Songs in their old order, those of `ids` among them again. What has come in meanwhile stands last */
export const again = <T>(was: readonly T[], now: readonly T[], ids: readonly number[], idOf: (one: T) => number): T[] => {
  const [there, before] = [new Set(now.map(idOf)), new Set(was.map(idOf))];
  return [...was.filter((one) => there.has(idOf(one)) || ids.includes(idOf(one))), ...now.filter((one) => !before.has(idOf(one)))];
};
const numberOf = ({ id }: { id: number }) => id;

/** What the record held of a song before it was taken out, so that it can go back to where it stood. visit: "Where you stopped" as it was */
export type Gone = Map<number, { lately?: Saved | undefined; seen?: Saved | undefined; visit?: LeftVisit | null | undefined }>;

/** The record without these songs in its history. gone: gets what went */
export function withoutPast(mine: Mine, ids: ReadonlySet<number>, gone: Gone): Mine {
  const { lately, seen = [], going, ...rest } = mine;
  const visit = going?.visit;
  const others = <T extends { id: number }>(songs: T[]) => songs.filter(({ id }) => !ids.has(id));
  const [chosen, looked, last] = [others(lately), others(seen), others(visit?.songs ?? [])];
  if (chosen.length === lately.length && looked.length === seen.length && last.length === (visit?.songs.length ?? 0)) return mine;
  for (const id of ids) {
    // "Clear history" takes out all, also those that went before, one by one: of these the first note is the right one
    if ([...lately, ...seen, ...(visit?.songs ?? [])].some((song) => song.id === id)) gone.set(id, { lately: lately.find((song) => song.id === id), seen: seen.find((song) => song.id === id), visit });
  }
  const now = going && { queue: going.queue, visit: visit && last.length ? { ...visit, songs: last } : null };
  return { ...rest, lately: chosen, ...(looked.length && { seen: looked }), ...(now && (now.queue || now.visit) && { going: now }) };
}

/** The record with these songs in its history again. What has come in meanwhile stays */
export function withPast(mine: Mine, ids: readonly number[], gone: Gone): Mine {
  const back = (now: Saved[], which: "lately" | "seen") => {
    const more = ids.flatMap((id) => { const song = gone.get(id)?.[which]; return song && !now.some((other) => other.id === id) ? [song] : []; });
    return more.length ? newestFirst([...now, ...more]).slice(0, MOST[which]) : now;
  };
  const [lately, seen] = [back(mine.lately, "lately"), back(mine.seen ?? [], "seen")];
  const { queue = null, visit = null } = mine.going ?? {};
  // The oldest note of the visit has the most songs
  const was = ids.map((id) => gone.get(id)?.visit).filter((one) => one?.songs.some(({ id }) => ids.includes(id))).sort((a, b) => (b?.songs.length ?? 0) - (a?.songs.length ?? 0))[0];
  const last = was && again(was.songs, visit?.songs ?? [], ids, numberOf).slice(-was.songs.length);
  return { ...mine, lately, ...(seen.length && { seen }), ...(last && { going: { queue, visit: { ...(visit ?? was), songs: last } } }) };
}
