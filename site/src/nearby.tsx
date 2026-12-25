// The place of "Singers next door" under a list, until related.tsx has come and fills it. Both draw it from here, so nothing moves then.
import { useNearby } from "./late.tsx";
import type { Library } from "./library.ts";
import type { Page } from "./page.ts";
import type { Whose } from "./related.ts";
import { Shelf } from "./shelf.tsx";

/** So many tiles have their room before we know them. Hardly any singer or film has fewer */
const HOUSES = [0, 1, 2, 3, 4, 5, 6, 7];

export const nextDoor = (lib: Library, what: Whose): string =>
  "singer" in what ? "Singers next door" : lib.file.films[lib.shop.song(lib.shop.rowOf.get(what.of) ?? 0).film]?.[1] === 1 ? "Films next door" : "Films and albums next door";

/** looks: the names are on their way */
export const empty = (looks: boolean) => HOUSES.map((n) => <li key={n} class="empty" aria-hidden="true">{n === 0 && looks && "Looking next door…"}</li>);

export function Nearby(all: { page: Page; lib: Library; what: Whose }) {
  const Related = useNearby(all.page);
  if (Related) return <Related {...all} />;
  return Related === null ? <div class="nearby"><Shelf id="nearby" title={nextDoor(all.lib, all.what)} kind="kin">{empty(false)}</Shelf></div> : null;
}
