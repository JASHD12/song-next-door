// Gets the files that "Ask for a song" needs, only when somebody opens it: 75 KB of moods and voices and 0.47 MB of vectors, both kept by the browser.
import type { Library } from "../library.ts";
import type { SmallGraph } from "./graph-file.ts";
import { Meaning } from "./meaning.ts";
import { openGraph } from "./people.ts";
import { type MoodFile, openWords, type Search, Tools } from "./tools.ts";

const GRAPH_MS = 6000;
/** folder: "/data/<version>/ask", read: `fetch` of the page. Without the vectors the assistant works too, only without the search by meaning */
export async function openTools(lib: Library, folder: string, next: (rows: number[]) => Promise<void>, { read = (address: string, init?: RequestInit) => fetch(address, init), searches, rest }: { read?: (address: string, init?: RequestInit) => Promise<Response>; searches?: ReadonlySet<Search>; rest?: () => Promise<void> } = {}): Promise<Tools> {
  const get = async (name: string, init?: RequestInit) => {
    const reply = await read(`${folder}/${name}`, init);
    if (!reply.ok) throw new Error(`${name}: ${reply.status}`);
    return reply;
  };
  const [moods, meaning, words] = await Promise.all([
    get("moods.json").then((r) => r.json() as Promise<MoodFile>),
    searches && !searches.has("meaning") ? null : get("vectors-256-1.bin").then(async (r) => new Meaning(await r.arrayBuffer())).catch(() => null),
    openWords(lib, rest),
  ]);
  // Nobody waits longer for it: the search works without it too
  const { load, walk } = openGraph(async () => (await get("graph.json", { signal: AbortSignal.timeout(GRAPH_MS) })).json() as Promise<SmallGraph>, () => lib.file.songs.map(([, title]) => title), (title) => tools.names.song(title));
  const tools: Tools = new Tools(lib, moods, words, meaning, next, walk, searches, load);
  return tools;
}
