// "Mix songs" and "From song to song" come in one file: each leads to the other, and the first page of the site then holds one address fewer.
import { BlendPage } from "./blend.tsx";
import type { Library } from "./library.ts";
import type { Own } from "./mine.ts";
import type { Page, View } from "./page.ts";
import { WayPage } from "./way.tsx";

export const Pair = ({ view, ...all }: { page: Page; lib: Library; own: Own; view: Extract<View, { at: "my" | "shared" }> }) =>
  (view.at === "my" && view.what === "way" ? <WayPage {...all} /> : <BlendPage {...all} />);
