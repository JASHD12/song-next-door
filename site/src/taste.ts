// "Start with singers you like": whose houses stand in the street, and the mix that follows from the visitor's answers.
// Plain functions. The page that asks is taste.tsx.
import type { Library } from "./library.ts";
import { GUESS, NEWEST, type Pick, picks, POPULAR } from "./rank.ts";
import { languageName, reasonText } from "./words.ts";

/** What the visitor has chosen: codes of languages, and places in lib.places.singers. Both may be empty. */
export interface Taste { languages: string[]; singers: number[] }

/** The answers so far, as page.ts keeps them. more: how often "Show others" was tapped. list: the number of the visitor's own list that holds the mix, 0 for none */
export interface Answers extends Taste { more: number; list: number }

/** A house with the name of a singer. song: the row of a song by which people may know them */
export interface House { singer: number; song: number }

/** A song of the mix. chosen: the singer whom the visitor has chosen, or -1 if the ranking has brought it */
export interface Mixed extends Pick { chosen: number }

/** So many houses at a time */
export const HOUSES = 24;
/** So many singers at the most */
export const MOST = 5;
/** So many songs in the mix */
export const SONGS = 30;
/** So many songs lend their lists of next songs, for all singers together. Each list is a file of about 25 KB */
const LISTS = 8;
/** So many picks are asked for to find some that fit */
const FAR = 60;

/**
 * Women among the singers, as songs.json writes them. Our data does not say who is one, and most duets name the man first. So without
 * this list some streets would have hardly a woman's house. Made by hand from well-known names. It is never shown, and only changes the order.
 */
const WOMEN = new Set(
  ("Aastha Gill|Abida Parveen|Afsana Khan|Aima Baig|Alisha Chinai|Alka Yagnik|Ananya Bhat|Andrea Jeremiah|Annural Khalid|Anuradha Paudwal|Anuradha Sriram|Asees Kaur|" +
    "Asha Bhosle|Bela Shende|Bombay Jayashri|Chinmayi|Dhee|Dhvani Bhanushali|Falguni Pathak|Geeta Dutt|Geetha Madhuri|Gurlej Akhtar|Hadiqa Kiani|Harini|Harshdeep Kaur|" +
    "Iman Chakraborty|Jasleen Royal|Jasmine Sandlas|Jonita Gandhi|Jyoti Nooran|K. S. Chithra|Kanika Kapoor|Kavita Krishnamurthy|Kavita Seth|Lagnajita Chakraborty|" +
    "Lata Mangeshkar|Madhubanti Bagchi|Mahalakshmi Iyer|Mamta Sharma|Mangli|Meesha Shafi|Miss Pooja|Momina Mustehsan|Monali Thakur|Natasha Noorani|Nazia Hassan|" +
    "Nazriya Nazim|Neeti Mohan|Neha Bhasin|Neha Kakkar|Nikhita Gandhi|Nimrat Khaira|Noor Chahal|Nooran Sisters|P. Susheela|Palak Muchhal|Payal Dev|Quratulain Balouch|" +
    "Ramya Behara|Rekha Bhardwaj|Renuka Panwar|Richa Sharma|S. Janaki|Sadhana Sargam|Saindhavi|Shae Gill|Shakthisree Gopalan|Shalmali Kholgade|Shamshad Begum|" +
    "Shashaa Tirupati|Shilpa Rao|Shreya Ghoshal|Shruti Haasan|Shruti Pathak|Shweta Mohan|Simiran Kaur Dhadli|Sithara|Somlata Acharyya Chowdhury|Sona Mohapatra|" +
    "Sublahshini|Suchitra|Sujatha|Sunanda Sharma|Sunidhi Chauhan|Sunitha|Surinder Kaur|Swarnalatha|Tulsi Kumar|Usha Uthup|Vaishali Samant").split("|"),
);

/**
 * How much a song adds to the fame of a singer. Rows are in order of popularity. The 100 keeps one great hit from outweighing the work of
 * many years. place: 0 for whoever is named first.
 */
const fame = (row: number, place: number) => (place ? 0.5 : 1) / (row + 100);

interface Known extends House { fame: number; /** The ten years in which most of that lies, such as 1990 */ decade: number; woman: boolean }

/** The singers of one language, or of all for "". Those with a single song only where there are few others. */
function known(lib: Library, language: string): Known[] {
  const { shop, places } = lib;
  const composers = new Set(lib.file.music);
  const all = new Map<number, Known & { first: number; songs: number; best: number; decades: Map<number, number> }>();
  for (let row = 0; row < shop.shipped; row++) {
    const { language: here, singers, title, year } = shop.song(row);
    if (language && here !== language) continue;
    singers.forEach((singer, place) => {
      if (place && composers.has(singer)) return; // they wrote it, and somebody else sings
      let s = all.get(singer);
      if (!s) all.set(singer, (s = { singer, song: row, fame: 0, decade: 0, woman: WOMEN.has(places.singers[singer] ?? ""), first: 0, songs: 0, best: 0, decades: new Map() }));
      const adds = fame(row, place);
      s.fame += adds;
      s.songs++;
      if (!place) s.first++;
      // Better a song of their own than a duet, and better the song itself than a version of it.
      const says = /[([|]| - /.test(title) ? adds / 4 : adds;
      if (says > s.best) Object.assign(s, { best: says, song: row });
      const decade = year - (year % 10);
      const total = (s.decades.get(decade) ?? 0) + adds;
      s.decades.set(decade, total);
      if (year && total > (s.decades.get(s.decade) ?? 0)) s.decade = decade;
    });
  }
  // Whoever is never named first mostly wrote the words or made the beat.
  const least = (songs: number) => [...all.values()].filter((s) => s.first >= songs || (s.woman && s.songs >= songs));
  const some = least(2);
  return some.length < HOUSES ? least(1) : some;
}

/**
 * The best-known singers of these languages, of all if there are none: from each language in turns, with several decades side by side,
 * and at least one woman in three neighbours, as long as there are any. The first ones stay the same when more are asked for.
 */
export function houses(lib: Library, languages: string[], most: number): House[] {
  const streets = (languages.length ? languages : [""]).map((language) => ({ left: known(lib, language), decades: new Map<number, number>() }));
  const out: Known[] = [];
  while (out.length < most && streets.some((s) => s.left.length)) {
    for (const street of streets) {
      const { decades } = street;
      const last = out.at(-1)?.singer;
      for (const s of streets) s.left = s.left.filter(({ singer }) => singer !== last);
      const women = out.slice(-2).some((s) => s.woman) ? [] : street.left.filter((s) => s.woman);
      // The more houses a decade has, the better known its next singer must be.
      const worth = (s: Known) => s.fame / (1 + (decades.get(s.decade) ?? 0));
      let next: Known | undefined;
      for (const s of women.length ? women : street.left) if (!next || worth(s) > worth(next)) next = s;
      if (!next) continue;
      decades.set(next.decade, (decades.get(next.decade) ?? 0) + 1);
      out.push(next);
    }
  }
  return out.slice(0, most).map(({ singer, song }) => ({ singer, song }));
}

/** Those of the chosen singers whose houses still stand there after the visitor has chosen other languages. */
export function still(lib: Library, languages: string[], singers: number[]): number[] {
  if (!singers.length) return singers;
  const street = houses(lib, languages, HOUSES);
  return singers.filter((singer) => street.some((house) => house.singer === singer));
}

/** One place where songs come from: a singer, or a language if no singer was chosen. rows: best known first */
interface Source { singer: number; rows: number[] }

function sources(lib: Library, { languages, singers }: Taste): Source[] {
  const { shop } = lib;
  const rows = Array.from({ length: shop.shipped }, (_, row) => row);
  if (!singers.length) return (languages.length ? languages.map((code) => shop.popular(code)) : [rows]).map((rows) => ({ singer: -1, rows }));
  const place = (row: number, singer: number) => shop.song(row).singers.indexOf(singer);
  const here = languages.length ? rows.filter((row) => languages.includes(shop.song(row).language)) : rows;
  return singers.map((singer) => ({
    singer,
    rows: here.filter((row) => place(row, singer) >= 0).sort((a, b) => fame(b, place(b, singer)) - fame(a, place(a, singer))),
  }));
}

/** The best-known songs of each source. What is played next to them brings the rest of the mix. */
const seeds = (all: Source[]): number[][] => all.map(({ rows }, i) => (i < LISTS ? rows.slice(0, Math.min(NEWEST, Math.max(1, Math.floor(LISTS / all.length)))) : []));

/** The songs whose lists of next songs must be loaded before mix() can work: see page.fetched */
export const needed = (lib: Library, taste: Taste): number[] => [...new Set(seeds(sources(lib, taste)).flat())];

/** One of each in turns, until all are used up. */
const inTurns = <T>(lists: T[][]): T[] => Array.from({ length: Math.max(0, ...lists.map((l) => l.length)) }, (_, i) => lists.flatMap((l) => l.slice(i, i + 1))).flat();

/**
 * Songs of the chosen singers, best known first, and in turns with them what fits: the picks of the ranking, by other singers. All in the
 * chosen languages, as long as there are enough. Never two songs of one singer in a row, and no song in two versions.
 * skipped: rows that the visitor has skipped in this visit. They do not come again.
 */
export function mix(lib: Library, taste: Taste, skipped: number[] = [], most = SONGS): Mixed[] {
  const { shop } = lib;
  const { languages, singers } = taste;
  const composers = new Set(lib.file.music);
  const all = sources(lib, taste);
  const starts = seeds(all);
  /** Whom one hears. A composer counts only if nobody else is named first, or if the visitor has chosen them. */
  const voices = (row: number) => shop.song(row).singers.filter((k, place) => !place || !composers.has(k) || singers.includes(k));
  const inLanguage = ({ row }: Pick) => !languages.length || languages.includes(shop.song(row).language);
  const popular = (row: number): Mixed => ({ row, reason: POPULAR, because: -1, chosen: -1 });

  const own = all.map(({ singer, rows }) => rows.map((row): Mixed => ({ ...popular(row), chosen: singer })));
  const found = starts.map((rows) =>
    // The best-known song counts most, so it is the newest of the visit.
    // A song that is only a guess stays away: a well-known one has a better reason.
    picks(shop, rows.toReversed(), skipped, [], FAR).filter(({ row, reason }) => reason !== GUESS && !voices(row).some((k) => singers.includes(k))).map((pick): Mixed => ({ ...pick, chosen: -1 })),
  );
  const fitting = found.map((songs) => songs.filter(inLanguage));
  const spare = inTurns((languages.length ? languages : [""]).map((code) => shop.popular(code))).map(popular);
  const elsewhere = inTurns(found.map((songs) => songs.filter((song) => !inLanguage(song))));

  const out: Mixed[] = [];
  const titles = new Set(skipped.map((row) => shop.base(row)));
  /** Moves the first song that may come now from this list into the mix. */
  const take = (songs: Mixed[]): boolean => {
    const last = out.at(-1);
    const before = last ? voices(last.row) : [];
    const at = songs.findIndex(({ row }) => !titles.has(shop.base(row)) && !voices(row).some((k) => before.includes(k)));
    const [song] = at < 0 ? [] : songs.splice(at, 1);
    if (!song) return false;
    titles.add(shop.base(song.row));
    out.push(song);
    return true;
  };
  for (let turn = 0; out.length < most; turn++) {
    const [mine, theirs] = [own, fitting].map((lists) => lists[turn % all.length] ?? []) as [Mixed[], Mixed[]];
    const round = Math.floor(turn / all.length) % 2;
    if (![...(round ? [theirs, spare, mine] : [mine, theirs, spare]), elsewhere].some(take)) break;
  }
  return out;
}

/** Why a song is in the mix. */
export function why(lib: Library, { chosen, ...pick }: Mixed): string {
  return chosen < 0 ? reasonText(lib, { ...pick, src: "engine" }) : `You chose ${lib.places.singers[chosen]}`;
}

/** "Tamil and Telugu", "Tamil, Telugu and 2 more" */
function names(all: string[]): string {
  const [first = "", second = "", third = ""] = all;
  if (all.length < 3) return [first, second].filter(Boolean).join(" and ");
  return `${first}, ${second} and ${all.length > 3 ? `${all.length - 2} more` : third}`;
}

/** A name for the mix as a list: its singers, or its languages. */
export function nameOf(lib: Library, { languages, singers }: Taste): string {
  if (singers.length) return names(singers.map((k) => lib.places.singers[k] ?? ""));
  return languages.length ? `${names(languages.map((code) => languageName(lib, code)))} songs` : "Well-known songs";
}
