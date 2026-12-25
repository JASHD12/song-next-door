// The pages of what the visitor keeps on this device, and of a list that somebody shares. The build never draws them.
// Each has one <h1 id="title" tabIndex={-1}>: the reading position goes there, and the window is named after it.
import { numberOf } from "./address.ts";
import { Bring } from "./bring.tsx";
import type { Library } from "./library.ts";
import type { Own } from "./mine.ts";
import { MixesPage, MixPage } from "./mix.tsx";
import { Numbers } from "./numbers.tsx";
import { OwnListPage } from "./own-list.tsx";
import type { Page, View } from "./page.ts";
import { SavedSongs } from "./saved-songs.tsx";
import { SharedList } from "./shared-list.tsx";
import { Taste } from "./taste.tsx";
import { YourSongs } from "./your-songs.tsx";

/** view: page.view, which TypeScript already knows to be one of these two */
export function OwnPages({ view, ...all }: { page: Page; lib: Library; own: Own; view: Extract<View, { at: "my" | "shared" }> }) {
  if (view.at === "shared") return <SharedList {...all} />;
  const { what } = view;
  if (what === "songs") return <YourSongs {...all} />;
  if (what === "likes" || what === "lately" || what === "history") return <SavedSongs key={what} {...all} what={what} />;
  if (what === "numbers") return <Numbers {...all} />;
  if (what === "taste") return <Taste {...all} />;
  if (what === "bring") return <Bring {...all} />;
  if (what === "mixes") return <MixesPage {...all} />;
  return what.startsWith("mix-") ? <MixPage key={what} {...all} number={numberOf(what)} /> : <OwnListPage key={what} {...all} id={numberOf(what)} />;
}
