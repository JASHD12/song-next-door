// "Save a copy" and bringing it back. Only "Your songs" needs this, so it is not in mine.ts, which every visit loads.
import { has, KEY, type Mine, MOST, type Own, type Saved, thingsFrom, tidy } from "./mine.ts";

/** Stands under our name in the file for a new phone. Goes up when that file gets a new shape */
const FILE = 1;

/** Adds those that are not there yet, as long as there is room. Those that are there all stay. */
function join(songs: Saved[], more: Saved[], most: number): Saved[] {
  const added = more.filter(({ id }) => !has(songs, id)).slice(0, Math.max(0, most - songs.length));
  return added.length ? [...songs, ...added] : songs;
}
const newestFirst = (songs: Saved[]) => songs.toSorted((a, b) => b.at - a.at);

/** Everything as one file, for a new phone. Without the settings, but with the usual app: the notice of YouTube's player has to be read on each device. */
export function fileOf({ mine: { likes, lately, seen, lists, usual } }: { mine: Pick<Mine, "likes" | "lately" | "seen" | "lists" | "usual"> }): string {
  return JSON.stringify({ [KEY]: FILE, made: new Date().toISOString(), likes, lately, seen, lists, usual }); // JSON leaves out what there is none of
}

/** The file for a new phone. The day stands in its name, so that the visitor finds the latest one. */
export function saveCopy(own: Own): void {
  const url = URL.createObjectURL(new Blob([fileOf(own)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `song-next-door-${new Date().toLocaleDateString("sv-SE")}.json`; // Swedish dates look like 2026-12-24
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000); // some browsers ask first where to put it
}

/** Only adds, as long as there is room. Returns how many different songs came in, how many lists, and the usual app if there was none here. null: not our file, and nothing has changed */
export function restore(own: Pick<Own, "renumber" | "look" | "mine" | "change">, text: string): { songs: number; lists: number; usual?: string } | null {
  let x: Record<string, unknown> = {};
  try {
    if (text.length <= MOST.file) x = Object(JSON.parse(text));
  } catch { /* no file of ours */ }
  if (x[KEY] !== FILE) return null;
  const { likes, lately, seen = [], lists } = own.renumber(thingsFrom(x));
  const app = tidy(x.usual, MOST.name);
  own.look();
  const before = own.mine;
  own.change((mine) => {
    const was = mine.seen ?? [];
    const [moreLikes, moreLately, moreSeen] = [join(mine.likes, likes, MOST.likes), join(mine.lately, lately, MOST.lately), join(was, seen, MOST.seen)];
    // A list that is here already, because the file comes from this phone or is read for the second time, gets the songs that it lacks.
    const longer = mine.lists.map((list) => {
      const songs = join(list.songs, lists.find(({ id }) => id === list.id)?.songs ?? [], MOST.songs);
      return songs === list.songs ? list : { ...list, songs };
    });
    const more = lists.filter(({ id }) => !mine.lists.some((list) => list.id === id)).slice(0, MOST.lists - mine.lists.length);
    const usual = mine.usual || app;
    const same = usual === (mine.usual ?? "") && moreLikes === mine.likes && moreLately === mine.lately && moreSeen === was && !more.length && longer.every((list, i) => list === mine.lists[i]);
    return same ? mine : { ...mine, likes: newestFirst(moreLikes), lately: newestFirst(moreLately), ...(moreSeen.length && { seen: newestFirst(moreSeen) }), lists: [...longer, ...more], ...(usual && { usual }) };
  }, true);
  const now = own.mine;
  const added = (songs: Saved[], was: Saved[] = []) => songs.filter(({ id }) => !has(was, id)).map(({ id }) => id);
  const came = [added(now.likes, before.likes), added(now.lately, before.lately), added(now.seen ?? [], before.seen), ...now.lists.map((list) => added(list.songs, before.lists.find(({ id }) => id === list.id)?.songs))];
  return { songs: new Set(came.flat()).size, lists: now.lists.length - before.lists.length, ...(!before.usual && now.usual && { usual: now.usual }) };
}
