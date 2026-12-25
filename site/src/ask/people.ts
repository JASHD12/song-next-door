// The music graph for the search of "Ask for a song": who made the music, and questions over several steps. Its code (graph.ts) and its file, 0.36 MB
// packed, come only for a wish that needs them: a composer, "by the same composer", or steps. If they do not come, the search goes on without them.
import type { SmallGraph } from "./graph-file.ts";
import type { Step } from "./shapes.ts";
import type { Graph, People } from "./tools.ts";

/** read: gets the file. titles: of songs.json, in its order. song: the row of a title, -1 if we do not have it. It knows more spellings than the graph */
export function openGraph(read: () => Promise<SmallGraph>, titles: () => string[], song: (title: string) => number): { load: () => Promise<People>; walk: Graph } {
  let coming: ReturnType<typeof open> | null = null;
  const open = async () => { const [{ Music }, body] = await Promise.all([import("./graph.ts"), read()]); return new Music(body, null, titles(), body.keys); };
  const music = () => {
    const now = (coming ??= open());
    now.catch(() => { coming = null; }); // the next wish tries again
    return now;
  };
  return {
    load: async () => { const m = await music(); return { who: (name) => m.who("composer", name), name: m.name, composers: m.composers, madeBy: m.madeBy }; },
    walk: async (steps) => {
      const first = steps[0], row = first?.["from"] === "song" && typeof first["is"] === "string" ? song(first["is"]) : -1;
      const got = await music().then((m) => m.rows(row >= 0 ? [{ from: "song", row } satisfies Step, ...steps.slice(1)] : steps), () => null);
      if (got?.ok) return { rows: got.rows, left: got.unknown["voice"] ?? 0 };
      // Never the words of the graph itself: they hold what a model wrote. The page has its own for this
      return { say: "", ...(got?.name ? { missing: got.name } : {}) };
    },
  };
}
