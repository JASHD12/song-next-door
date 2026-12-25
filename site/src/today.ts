// "Ten for today": ten songs a day that go with the visitor's likes, made on this device. Nothing is sent, and nothing plays by itself.
// They come from the mixes of the day (mixes.ts), a few from each. Whoever has too few likes for that, but has chosen singers (taste.ts), gets
// them from the mix of these singers. Once made they are kept in the visitor's record (mine.ts), so that they
// stay the same all day whatever is liked meanwhile. The page is today.tsx.
import type { Library } from "./library.ts";
import { type Mine, rowsOf } from "./mine.ts";
import { type Mix, mixes, mixSongs } from "./mixes.ts";
import type { Pick } from "./rank.ts";
import { mix, MOST, needed, type Taste } from "./taste.ts";
import type { Reason } from "./types.ts";
import { reasonText } from "./words.ts";

export const TEN = 10;
/** So many by one main singer, unless there are too few others */
const EACH = 2;

/** So many songs of the mix of chosen singers are looked at: enough for the songs of earlier days to stay away */
const FAR = 300;
/** So many songs that must not come back soon */
const GONE = 200;

/** The songs of a day, as they stand in the record */
export interface Ten {
  /** From mixDay() */
  day: string;
  /** Each with the reason that the ranking gave, and the number of the like that brought it, 0 for none */
  songs: [id: number, reason: number, because: number][];
  /** Songs of earlier days, and those that the visitor did not want. Newest first */
  gone: number[];
  /** The visitor had too few likes, so the songs come from these singers, in these languages. By name, because the places in our lists change */
  from?: { singers: string[]; languages: string[] };
}

const whole = (x: unknown, most: number): number => (typeof x === "number" && Number.isInteger(x) && x > 0 && x <= most ? x : 0);
const some = (x: unknown, most: number): unknown[] => (Array.isArray(x) ? x.slice(0, most) : []);
const number = (x: unknown) => whole(x, 999_999_999_999);

/** What of it makes sense. The record lies on the visitor's device, where anything may have happened to it */
export function tenOf({ ten }: { ten?: unknown }): Ten | undefined {
  const { day, songs, gone, from } = Object(ten);
  const words = (x: unknown, most: number, long: number) => some(x, most).filter((word): word is string => typeof word === "string" && word !== "" && word.length <= long);
  const singers = words(Object(from).singers, MOST, 200);
  if (typeof day !== "string" || !/^\d{4}-\d\d-\d\d$/.test(day)) return undefined;
  return {
    day,
    songs: some(songs, TEN).map((x): Ten["songs"][number] => { const [song, reason, because] = some(x, 3); return [number(song), whole(reason, 5), number(because)]; }).filter(([song]) => song),
    gone: some(gone, GONE).map(number).filter(Boolean),
    ...(singers.length && { from: { singers, languages: words(Object(from).languages, 20, 10) } }),
  };
}

/** seeds: rows of the likes whose next songs are needed, ten at most, each in a file of about 25 KB */
export interface Plan { mixes: Mix[]; seeds: number[]; /** Instead of mixes: the singers that the visitor has chosen */ taste?: Taste }

/** Those of a taste that we (still) have */
const tasteOf = ({ places, shop }: Library, from: Ten["from"]): Taste => ({
  singers: (from?.singers ?? []).map((name) => places.singers.indexOf(name)).filter((singer) => singer >= 0),
  languages: (from?.languages ?? []).filter((code) => shop.popular(code).length),
});
const nameThem = ({ places }: Library, { singers, languages }: Taste): NonNullable<Ten["from"]> => ({ singers: singers.map((singer) => places.singers[singer] ?? ""), languages });

/** What the ten of a day are made from. null: too few likes, and no singers. taste: what the visitor has chosen on this visit. last: the ten of before, which know what they chose then */
export function planOf(lib: Library, mine: Parameters<typeof mixes>[1], day: string, taste?: Taste, last?: Ten): Plan | null {
  const all = mixes(lib, mine, day);
  // The last one, "Something new", takes some of its seeds from every group of likes
  const seeds = all.at(-1)?.seeds ?? [];
  const some = all.map((mix): Mix => ({ ...mix, own: [], seeds: seeds.filter((row) => mix.from.includes(row)) })).filter((mix) => mix.seeds.length);
  if (some.length) return { mixes: some, seeds };
  const chosen = taste?.singers.length ? { singers: taste.singers, languages: taste.languages } : tasteOf(lib, last?.from);
  return chosen.singers.length ? { mixes: [], seeds: needed(lib, chosen), taste: chosen } : null;
}

/** Rows of the songs that the visitor has had: in the likes, in lists, played or looked at lately. And those of the earlier days */
const had = (lib: Library, { likes, lately, seen = [], lists }: Mine): number[] => rowsOf(lib, [...likes, ...lately, ...seen, ...lists.flatMap(({ songs }) => songs)]);

/**
 * Fills up to ten: one from each mix in turn, those with a like behind them first. have: what stands there already. gone: numbers of songs
 * that must not come again. The lists of next songs must be there for plan.seeds. If there are too few songs that are new to the visitor,
 * those follow that they have had, and last those of earlier days, but never a like or one of today.
 */
export function filled(lib: Library, plan: Plan, mine: Mine, have: Pick[], gone: number[], skipped: number[] = []): Pick[] {
  const { shop } = lib;
  const ten = [...have];
  const never = [...have.map(({ row }) => row), ...rowsOf(lib, mine.likes), ...skipped];
  const before = rowsOf(lib, gone.map((id) => ({ id })));
  // The mix of the singers has its own order: a song of theirs, and one that goes with them
  const theirs = plan.taste && mix(lib, plan.taste, skipped, FAR);
  for (const out of [[...never, ...before, ...had(lib, mine)], [...never, ...before], never]) for (const each of [EACH, Infinity]) {
    if (ten.length >= TEN) break;
    const lists = plan.mixes.map((mix) => mixSongs(lib, { ...mix, known: [...mix.known, ...out] }));
    const turns = Array.from({ length: Math.max(0, ...lists.map((list) => list.length)) }, (_, i) => lists.flatMap((list) => list.slice(i, i + 1))).flat();
    const titles = new Set(theirs && out.map((row) => shop.base(row)));
    for (const { row, reason, because } of theirs?.filter((song) => !titles.has(shop.base(song.row))) ?? [...turns.filter((pick) => pick.because >= 0), ...turns.filter((pick) => pick.because < 0)]) {
      if (ten.length >= TEN) break;
      const main = (at: number) => shop.song(at).singers[0];
      if (ten.some((other) => shop.base(other.row) === shop.base(row)) || (main(row) !== undefined && ten.filter((other) => main(other.row) === main(row)).length >= each)) continue;
      ten.push({ row, reason, because });
    }
  }
  return ten;
}

const idOf = (lib: Library, row: number) => (row < 0 ? 0 : lib.shop.song(row).id);
const kept = (lib: Library, songs: Pick[]): Ten["songs"] => songs.map(({ row, reason, because }) => [idOf(lib, row), reason, idOf(lib, because)]);

/** The record for a new day. The songs of the day before must not come back soon. */
export const newDay = (lib: Library, day: string, songs: Pick[], before?: Ten, taste?: Taste): Ten =>
  ({ day, songs: kept(lib, songs), gone: [...(before?.songs ?? []).map(([id]) => id), ...(before?.gone ?? [])].slice(0, GONE), ...(taste && { from: nameThem(lib, taste) }) });

/** The record after "Skip": another song stands in its place. */
export const swapped = (lib: Library, ten: Ten, id: number, song: Pick): Ten =>
  ({ ...ten, songs: ten.songs.map((one) => (one[0] === id ? kept(lib, [song])[0]! : one)), gone: [id, ...ten.gone].slice(0, GONE) });

/** The songs of the record that we (still) have. A reason that names a like which we do not know any more says less than before, never something wrong. */
export const songsOf = (lib: Library, ten: Ten): Pick[] => ten.songs.flatMap(([id, reason, like]) => {
  const row = lib.shop.rowOf.get(id);
  return row === undefined ? [] : [{ row, reason: reason as Reason, because: lib.shop.rowOf.get(like) ?? -1 }];
});

/** Why a song is among the ten. from: as in the record. A song that no like has brought, by a singer whom the visitor has chosen, needs no other reason */
export function whyToday(lib: Library, { row, reason, because }: Pick, from: Ten["from"]): string {
  const [singer] = because < 0 ? lib.shop.song(row).singers.map((k) => lib.places.singers[k] ?? "").filter((name) => from?.singers.includes(name)) : [];
  return singer ? `You chose ${singer}` : reasonText(lib, { row, reason, because, src: "engine" });
}
