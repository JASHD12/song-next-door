// The files of the music graph (engine/assistant/graph/pack.py), and what the build makes of them for the browser: tools/ask-files.ts.
import { fold } from "../fold.ts";

/** film, its way, singers, their way, composers, their way, lyricists, year, its way, language (place, or -1), its way */
export type Row = [number, number, number[], number, number[], number, number[], number, number, number, number];
/** graph.json */
export interface GraphFile {
  data: string;
  form: number;
  ways: [source: string, says: string][];
  languages: string[];
  people: [name: string, voice: number, other: string[], members: number[]][];
  films: [name: string, year: number, composers: number[], other: string[]][];
  songs: Row[];
}
/** Every name of graph.json as `fold` writes it, in the same order. Made by the build, because folding 12,000 names stops a phone for a moment */
export interface Keys { people: string[]; otherPeople: string[][]; films: string[]; otherFilms: string[][] }
export const keysOf = ({ people, films }: GraphFile): Keys => ({
  people: people.map(([name]) => fold(name)), otherPeople: people.map(([, , other]) => other.map((n) => fold(n))),
  films: films.map(([name]) => fold(name)), otherFilms: films.map(([, , , other]) => other.map((n) => fold(n))),
});
/** graph-numbers.json */
export interface NumberFile {
  data: string;
  form: number;
  people: [item: string, artist: string][];
  films: [item: string, album: string][];
  songs: [recording: string, work: string, album: string][];
}
/** graph.json as the build puts it online */
export type SmallGraph = GraphFile & { keys: Keys };

/** With folded names, so that nobody's phone has to fold them, and without what they were folded from */
export const smallGraph = (graph: GraphFile): SmallGraph => ({
  ...graph, keys: keysOf(graph),
  people: graph.people.map(([name, voice, , members]) => [name, voice, [], members]), films: graph.films.map(([name, year, composers]) => [name, year, composers, []]),
});

const [SINGERS, FILM, COMPOSERS, COMPOSERS_WAY] = [2, 0, 4, 5] as const;
/** Who sings: 1 only women, 2 only men, 3 both, 0 if it is not known of everybody */
export function voiceOn({ people }: GraphFile, song: Row): number {
  const all = song[SINGERS].map((k) => people[k]?.[1] ?? 0);
  return !all.length || all.includes(0) ? 0 : all.reduce((a, b) => a | b, 0);
}
/**
 * The same for the whole song list, as the page may say it. The graph alone is not enough: whoever composed a song stands there only as composer, also if
 * the card names them because they sing on it, such as Ankit Tiwari on "Sunn Raha Hai". So everybody whom the card names counts. 0 if one of them is not
 * known to have the same voice, and if only people who mainly compose are named, because then nobody has said who sings.
 */
export function voicesOn(graph: GraphFile, { singers, music, songs }: { singers: string[]; music: number[]; songs: readonly (readonly unknown[])[] }): string {
  const keys = keysOf(graph), at = new Map<string, Set<number>>(), compose = new Set(music);
  const put = (name: string, k: number) => { const had = at.get(name); if (had) had.add(k); else at.set(name, new Set([k])); };
  keys.people.forEach(put);
  keys.otherPeople.forEach((other, k) => other.forEach((name) => put(name, k)));
  return graph.songs.map((song, row) => {
    const voice = voiceOn(graph, song), named = (songs[row]?.[3] ?? []) as number[];
    if (voice !== 1 && voice !== 2) return voice;
    const same = named.every((one) => { const who = [...(at.get(fold(singers[one] ?? "")) ?? [])]; return who.length > 0 && who.every((k) => graph.people[k]?.[1] === voice); });
    return same && !named.every((one) => compose.has(one)) ? voice : 0;
  }).join("");
}

/** voices: name, 1 a woman or 2 a man, and the number of the person at Wikidata */
export interface About { music: string[]; source: string; number: string; says: string; voices: [name: string, voice: number, item: string][] }
/** What we can say about a song below an answer: the music and where that is known from, and the voices that are known */
export function aboutSong({ people, songs, ways }: GraphFile, numbers: NumberFile, row: number): About | null {
  const s = songs[row], [recording = "", work = "", album = ""] = numbers.songs[row] ?? [];
  if (!s) return null;
  const [source, says] = ways[s[COMPOSERS_WAY]] ?? ["", ""];
  const number = { "musicbrainz recording": recording, "musicbrainz work": work, "musicbrainz release-group": album, "wikidata film": numbers.films[s[FILM]]?.[0] ?? "" }[source] ?? "";
  const voices = s[SINGERS].flatMap((k): About["voices"] => { const [name = "", voice = 0] = people[k] ?? []; return voice ? [[name, voice, numbers.people[k]?.[0] ?? ""]] : []; });
  const music = s[COMPOSERS].map((k) => people[k]?.[0] ?? "").filter(Boolean);
  return music.length || voices.length ? { music, source, number, says, voices } : null;
}
