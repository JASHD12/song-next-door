// Gets the files that "Ask for a song" needs, only when somebody opens it: 58 KB of moods and 0.47 MB of vectors, both kept by the browser.
import type { Library } from "../library.ts";
import { Meaning } from "./meaning.ts";
import { type Graph, type MoodFile, openWords, type Search, Tools } from "./tools.ts";

/** folder: "/data/<version>/ask", read: `fetch` of the page. Without the vectors the assistant works too, only without the search by meaning */
export async function openTools(lib: Library, folder: string, next: (rows: number[]) => Promise<void>, { read = (address: string) => fetch(address), searches, graph, rest }: { read?: (address: string) => Promise<Response>; searches?: ReadonlySet<Search>; graph?: Graph; rest?: () => Promise<void> } = {}): Promise<Tools> {
  const get = async (name: string) => {
    const reply = await read(`${folder}/${name}`);
    if (!reply.ok) throw new Error(`${name}: ${reply.status}`);
    return reply;
  };
  const [moods, meaning, words] = await Promise.all([
    get("moods.json").then((r) => r.json() as Promise<MoodFile>),
    searches && !searches.has("meaning") ? null : get("vectors-256-1.bin").then(async (r) => new Meaning(await r.arrayBuffer())).catch(() => null),
    openWords(lib, rest),
  ]);
  return new Tools(lib, moods, words, meaning, next, graph, searches);
}
