// Stands in for the app's start.ts: the same parts, and a library with something in it, so that a picture shows more than empty pages.
// look.library is "new" (the first start), "empty" (Welcome is done, nothing else), or "few" (likes, playlists, a history and a visit).
import { makeApp as real } from "../src/start.ts";
import { builtIn } from "../src/data.ts";
import { factsOf, openLibrary } from "../src/shared.ts";

const { look } = globalThis;
/** Songs that most people know, and some whose names are long: Apple numbers of the list that lies in the repo. Those that are missing are passed over */
const KNOWN = [1073359419, 1635014240, 6840976922, 1338741073, 1594544794, 1502968258];

async function fill(store) {
  await store.set("welcome", "done");
  if (look.library === "empty") return;
  const lib = await openLibrary(builtIn());
  const kept = (row) => { const { title, singers, film } = factsOf(lib, row); const { id, year, language } = lib.shop.song(row); return { key: `a:${id}`, title, singers, film, year, language }; };
  const known = KNOWN.flatMap((id) => lib.shop.rowOf.get(id) ?? []).map(kept);
  const others = Array.from({ length: 24 }, (_, i) => kept((i * 397 + 11) % lib.shop.songs.length)).filter((song) => song.language);
  const long = [...lib.shop.songs.keys()].map((row) => [row, factsOf(lib, row).title.length]).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([row]) => kept(row));
  await store.set("languages", "hi,ta");
  for (const song of [...others.slice(0, 6), long[0], ...known.slice(0, 5)].filter(Boolean)) await store.like(song);
  for (const [name, songs] of [["Long drive to grandmother's house with everybody singing", [...others.slice(3, 16), long[1]]], ["Rainy evenings", [...known.slice(0, 4), ...others.slice(8, 11)]]]) {
    const id = await store.makePlaylist(name);
    for (const song of songs) await store.addTo(id, song);
  }
  await store.skip(others[20]);
  for (const song of [...others.slice(10, 18), ...known.slice(2)]) await store.heard(song);
}

export async function makeApp() {
  const app = (look.app = await real());
  if (look.library !== "new" && app.store.setting("welcome") !== "done") await fill(app.store);
  // The player closes itself while there is nothing to play
  if (look.library === "few" && location.pathname === "/player" && app.player.on) {
    await app.artists.open();
    app.player.play(app.artists.songs.map(({ id }) => `o:${id}`), app.artists.songs[1] && `o:${app.artists.songs[1].id}`);
  }
  // A visit, so that Home has its next songs. A song's own page begins one by itself
  const open = () => {
    if (!app.songs.lib) return;
    look.ready = true;
    const row = app.songs.rowOf(`a:${KNOWN[0]}`);
    if (look.library === "few" && row !== undefined && !app.visit.rows.length && !location.pathname.includes("song/")) app.visit.opened(row, "search");
  };
  app.songs.watch(open);
  open();
  return app;
}

/** pretend.tsx asks for it, but nobody calls it here */
export const renderRouter = () => { throw new Error("only in tests"); };
