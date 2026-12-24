// What the visitor likes, lists and plays, in numbers. Worked out on their own device from what they keep there: nothing of it is sent.
// Only what is true and worth saying: at least ten songs stand behind every number, names that come up equally often are named
// together or not at all, and what we do not know is not counted, which the page says.
import { filmList, singerList } from "./address.ts";
import type { Library } from "./library.ts";
import type { Mine, Saved } from "./mine.ts";
import { WORLD } from "./rank.ts";
import { languageName } from "./words.ts";

/** So many songs must stand behind a number: fewer say nothing about what somebody likes */
export const ENOUGH = 10;
/** So many singers and films are named */
const NAMED = 5;
/** So many may share the first place. More of them, and it is no first place any more */
const SHARED = 3;
/** Nobody liked a song here before that. Such a time comes from a phone whose clock was never set */
const CLOCK = new Date(2000, 0).getTime();

/** A singer or a film, and how many of the visitor's songs belong to it */
export interface Named { name: string; songs: number; /** Its list on this site, "" if there is none */ page: string }
/** A song. row: its place in the library, -1 if we do not have it any more */
export interface Title { title: string; singer: string; row: number }
/** Songs of the same year */
export interface Year { year: number; songs: Title[] }
/** What the songs are made up of. unknown: so many of them are not counted */
export interface Share { counts: { /** Its code in songs.json, or its first year */ key: string; name: string; songs: number }[]; unknown: number }

/** null and empty lists: too few songs, or not worth saying */
export interface Numbers {
  /** Different songs: each counts once, in however many places it stands */
  songs: number;
  /** Most songs first. Equal numbers stand together */
  singers: Named[];
  /** The same. film: it is surely a film, otherwise we call it an album. row: one of its songs */
  films: (Named & { film: boolean; row: number })[];
  /** Most songs first */
  languages: Share | null;
  /** The earliest first, also those in between that have no song */
  decades: Share | null;
  oldest: Year | null;
  newest: Year | null;
  /** What stands in most of the visitor's own lists, and in how many */
  listed: { songs: Title[]; lists: number } | null;
  /** When the visitor liked most songs: the first day of each month, and how many songs in each */
  months: { from: Date[]; songs: number } | null;
}

/** The rule of ten. */
const enough = <T>(songs: T[]): T[] => (songs.length < ENOUGH ? [] : songs);

/** How often each key comes up. A song may have several: its singers. */
function tally<K>(songs: K[][]): Map<K, number> {
  const counts = new Map<K, number>();
  for (const keys of songs) for (const key of new Set(keys)) counts.set(key, (counts.get(key) ?? 0) + 1);
  return counts;
}

/** What comes up most, and more than once. Equals get a place together or not at all: if there are five places, a fifth and a sixth with the same number both get none. */
function most<K>(counts: Map<K, number>, places: number): [key: K, songs: number][] {
  const all = [...counts].filter(([, songs]) => songs > 1).sort((a, b) => b[1] - a[1]);
  const without = all[places]?.[1] ?? 0;
  return all.slice(0, places).filter(([, songs]) => songs > without);
}

/** Who shares the first place. Nobody if there are too many. */
function first<K>(counts: Map<K, number>): { keys: K[]; songs: number } | null {
  const best = most(counts, SHARED);
  const songs = best[0]?.[1];
  return songs === undefined ? null : { keys: best.filter(([, n]) => n === songs).map(([key]) => key), songs };
}

/** now: to leave out songs that were liked in the future, when the clock of the phone was wrong. */
export function numbers(lib: Library, { likes, lately, lists }: Pick<Mine, "likes" | "lately" | "lists">, now = Date.now()): Numbers {
  const { file, places, shop } = lib;
  const row = ({ id }: { id: number }) => shop.rowOf.get(id) ?? -1;
  const name = (singer: number) => places.singers[singer] ?? "";
  /** Each song once */
  const mine = new Map([...lately, ...lists.flatMap((list) => list.songs), ...likes].map((song) => [song.id, song]));
  /** Those that we have */
  const known = [...mine.values()].map((song) => shop.songs[row(song)]).filter((song) => song !== undefined);
  const titled = (song: Saved): Title => {
    const now = shop.songs[row(song)];
    return { title: now?.title ?? song.title, singer: now ? name(now.singers[0] ?? -1) : song.singer, row: row(song) };
  };

  // Our lists of singers end with those who mainly compose. As on the rest of the site they count as singers only where nobody else is named.
  const compose = new Set(file.music);
  const voices = (song: Saved): string[] => {
    const all = shop.songs[row(song)]?.singers;
    const sing = all?.filter((singer) => !compose.has(singer));
    return (all ? (sing?.length ? sing : all).map(name) : [song.singer]).filter(Boolean);
  };
  const singers = most(tally(enough([...mine.values()].map(voices).filter((all) => all.length))), NAMED);
  const films = most(tally(enough(known.filter((song) => song.film >= 0)).map((song) => [song.film])), NAMED);

  // "Classical" and "International" are in the list of languages, but they do not say in which one somebody sings.
  const spoken = enough(known.filter(({ language }) => language !== "cl" && language !== WORLD && languageName(lib, language)));
  const languages = [...tally(spoken.map((song) => [song.language]))].sort((a, b) => b[1] - a[1]);

  const dated = enough(known.filter((song) => song.year > 0));
  const decade = (year: number) => year - (year % 10);
  const decades = tally(dated.map((song) => [decade(song.year)]));
  const [from, to] = [Math.min(...dated.map((song) => song.year)), Math.max(...dated.map((song) => song.year))];
  const inYear = (year: number): Year | null => (from < to ? { year, songs: dated.filter((song) => song.year === year).map((song) => titled(mine.get(song.id)!)) } : null);
  const between: number[] = [];
  for (let d = decade(from); d <= to; d += 10) between.push(d);

  const inLists = tally(lists.map((list) => list.songs.map((song) => song.id)));
  const listed = inLists.size < ENOUGH ? null : first(inLists);

  const liked = enough(likes.map((song) => new Date(song.at)).filter((at) => at.getTime() >= CLOCK && at.getTime() <= now));
  const months = tally(liked.map((at) => [new Date(at.getFullYear(), at.getMonth()).getTime()]));
  const busiest = months.size > 1 ? first(months) : null; // one month alone has nothing to be compared with

  return {
    songs: mine.size,
    singers: singers.map(([singer, songs]) => ({ name: singer, songs, page: known.some((song) => song.singers.map(name).includes(singer)) ? singerList(singer) : "" })),
    films: films.map(([film, songs]) => {
      const one = known.find((song) => song.film === film)!;
      const title = places.films[film] ?? "";
      return { name: title, songs, page: filmList(title, one.id), film: file.films[film]?.[1] === 1, row: row(one) };
    }),
    languages: spoken.length ? { counts: languages.map(([key, songs]) => ({ key, name: languageName(lib, key), songs })), unknown: mine.size - spoken.length } : null,
    decades: dated.length ? { counts: between.map((d) => ({ key: String(d), name: `${d}s`, songs: decades.get(d) ?? 0 })), unknown: mine.size - dated.length } : null,
    oldest: inYear(from),
    newest: inYear(to),
    listed: listed && { songs: listed.keys.map((id) => titled(mine.get(id)!)), lists: listed.songs },
    months: busiest && { from: busiest.keys.sort((a, b) => a - b).map((month) => new Date(month)), songs: busiest.songs },
  };
}

/** One house of the street: what is painted on its wall, and what stands below. */
export interface Fact {
  about: "songs" | "singers" | "films" | "languages" | "decades" | "oldest" | "newest" | "lists" | "months";
  /** The line above the large words */
  over: string;
  /** The large words */
  big: string;
  /** The line below them */
  under: string;
  /** The list to which the large words lead, "" for none */
  page: string;
  /** Rows in the library of the songs in the large words. The house gets the colour of the first one */
  rows: number[];
  /** Singers or films with their numbers, but not the one that the large words name already */
  names: Named[];
  /** Languages or decades with their numbers */
  bars: Share["counts"];
  /** What is not counted, "" for nothing */
  note: string;
}

const many = (n: number, what: string) => `${n.toLocaleString("en-IN")} ${what}${n === 1 ? "" : "s"}`;
/** Up to three names in one, if that does not get too long to be painted in large letters. Otherwise only how many there are. */
function together(names: string[], what: string): string {
  const all = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? "");
  return names.length === 1 || (names.length <= SHARED && all.length <= 60) ? all : many(names.length, what.replace(" or ", "s and "));
}
const missing = (n: number, what: string) => (n ? `${many(n, "song")} ${n === 1 ? "is" : "are"} not counted: we do not know ${n === 1 ? "its" : "their"} ${what}.` : "");
/** Those with the highest number */
const top = <T extends { songs: number }>(all: T[]): T[] => { const best = Math.max(...all.map(({ songs }) => songs)); return all.filter(({ songs }) => songs === best); };

/** The street that the numbers make, in words. me: said by the visitor, on the picture that they share. Otherwise said to the visitor. */
export function facts(n: Numbers, me = false): Fact[] {
  const [my, My, I] = me ? ["my", "My", "I"] : ["your", "Your", "You"];
  const house = (about: Fact["about"], over: string, big: string, under: string, more: Partial<Fact> = {}): Fact => ({ about, over, big, under, page: "", rows: [], names: [], bars: [], note: "", ...more });

  /** Singers or films. The large words lead to the list of the best one. When several share the first place, all of them stand below. */
  const best = (about: "singers" | "films", over: string, all: Named[], what: string, rows: number[] = []): Fact[] => {
    const winners = top(all);
    const [one] = winners;
    if (!one) return [];
    const alone = winners.length === 1;
    return [house(about, over, together(winners.map(({ name }) => name), what), `${many(one.songs, "song")}${alone ? "" : " each"}, more than ${about === "films" ? "from" : "by"} any other ${what}`,
      { page: alone ? one.page : "", names: alone ? all.slice(1) : all, rows })];
  };
  /** Languages or decades. The bars say the rest. */
  const share = (about: "languages" | "decades", over: string, all: Share | null, what: string, before: string, note: string): Fact[] => {
    const some = all?.counts.filter(({ songs }) => songs) ?? [];
    const [one] = some;
    if (!all || !one) return [];
    const winners = top(some).map(({ name }) => before + name);
    if (some.length === 1) return [house(about, over, before + one.name, all.unknown ? `all whose ${note} we know` : "all of them", { note: missing(all.unknown, note) })];
    return [house(about, over, many(some.length, what), winners.length > SHARED ? "" : `most of all ${about === "decades" ? "from " : ""}${together(winners, what)}`, { bars: all.counts, note: missing(all.unknown, note) })];
  };
  const songs = (all: Title[]): Partial<Fact> => ({ rows: all.length > SHARED ? [] : all.map(({ row }) => row).filter((row) => row >= 0) });
  const titles = (all: Title[]) => together(all.map(({ title }) => title), "song");
  const edge = (about: "oldest" | "newest", at: Year | null): Fact[] => {
    if (!at) return [];
    const [one] = at.songs;
    const from = at.songs.length > 1 ? `${at.songs.length === 2 ? "both" : "all"} from ${at.year}` : [`from ${at.year}`, one?.singer && `by ${one.singer}`].filter(Boolean).join(", ");
    return [house(about, `The ${about} on ${my} street`, titles(at.songs), from, songs(at.songs))];
  };

  const [film] = top(n.films);
  const kinds = new Set(top(n.films).map(({ film }) => film));
  return [
    house("songs", `On ${my} street stand`, many(n.songs, "song"), "liked, kept in a list or chosen lately"),
    ...best("singers", `At home on ${my} street`, n.singers, "singer"),
    ...share("languages", `${My} songs speak`, n.languages, "language", "", "language"),
    ...best("films", "A house full of songs", n.films, kinds.size > 1 ? "film or album" : film?.film ? "film" : "album", film ? [film.row] : []),
    ...share("decades", `${My} songs come from`, n.decades, "decade", "the ", "year"),
    ...edge("oldest", n.oldest),
    ...edge("newest", n.newest),
    ...(n.listed ? [house("lists", `In ${n.listed.lists} of ${my} lists stand${n.listed.songs.length > 1 ? "" : "s"}`, titles(n.listed.songs), "no other song is in as many", songs(n.listed.songs))] : []),
    ...(n.months ? [house("months", `${I} liked the most songs in`, together(n.months.from.map((at) => at.toLocaleDateString("en-IN", { month: "long", year: "numeric" })), "month"), `${many(n.months.songs, "song")}${n.months.from.length > 1 ? " each" : ""}`)] : []),
  ];
}
