// Where a fact about a song comes from: who made the music, and the voices. The build writes it in small files (tools/ask-files.ts).
import type { About } from "./graph-file.ts";

/** A song stands in the file with the number that is left when its row is divided by this */
export const ABOUT_FILES = 64;
export interface Source { name: string; address: string }

const ITEM = /^Q\d{1,12}$/, NUMBER = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
/** The page that a source has at Wikidata or MusicBrainz. null: it has none, or the number is none */
export function sourceOf(source: string, number: string): Source | null {
  const [house, kind = ""] = source.split(" ");
  if (house === "wikidata" && ITEM.test(number)) return { name: "Wikidata", address: `https://www.wikidata.org/wiki/${number}` };
  if (house === "musicbrainz" && /^(recording|work|release-group)$/.test(kind) && NUMBER.test(number)) return { name: "MusicBrainz", address: `https://musicbrainz.org/${kind}/${number}` };
  return null;
}

/** What we know about these rows. Throws if a file does not come: "not known" would be untrue then */
export async function aboutSongs(folder: string, rows: number[], read = (address: string) => fetch(address)): Promise<Map<number, About>> {
  const got = await Promise.all([...new Set(rows.map((row) => row % ABOUT_FILES))].map(async (n) => {
    const reply = await read(`${folder}/about/${n}.json`);
    if (!reply.ok) throw new Error(`about ${n}: ${reply.status}`);
    return (await reply.json()) as Record<string, About>;
  }));
  const all = Object.assign({}, ...got) as Record<string, About>;
  return new Map(rows.flatMap((row) => (Object.hasOwn(all, row) && all[row] ? [[row, all[row]] as const] : [])));
}
