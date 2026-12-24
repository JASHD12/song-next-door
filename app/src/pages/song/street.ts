// The next songs under a song: when they are dealt, and how they stay as they are while other pages, chart songs and a newer list come and go.
// Sections 6.2, 6.6 and 7.2 of HANDOVER-APP.md.
import { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "../../app-context.tsx";
import type { From, Kept, Key, Visit } from "../../contracts.ts";
import { wallsOf } from "../../parts/paint.ts";
import type { Card } from "../../shared.ts";

/** What the page keeps of its cards: the names of the songs, never their rows, because a newer list has other rows */
interface Kepts {
  /** 0: nothing was dealt yet. One more with every five */
  turn: number;
  /** The wall of the song on the page */
  wall: number;
  cards: { key: Key; because: Key | null; reason: Card["reason"]; src: Card["src"]; wall: number }[];
  /** Dealt.real */
  real: boolean;
}

/** A card, ready for <SongCard>. place: 1 to 5, as it was dealt */
export interface Placed { key: Key; card: Card; place: number; wall: number }

export interface Street extends Omit<Kepts, "cards"> { cards: Placed[]; /** The next five are on their way */ dealing: boolean; /** "Five more" */ more: () => void }

/** The page that was opened last. The end of the visit belongs to it, and to what was liked on its cards. Going back does not change that */
const newest = new WeakMap<Visit, object>();

export function useStreet(song: Kept, row: number | undefined, from: From, inSight: boolean): Street {
  const { songs, visit } = useApp();
  // Nothing of this is drawn, so it is no state. The object is also the page's name in `newest`
  const page = useRef({ opened: false, dealing: false }).current;
  const [dealing, setDealing] = useState(false);
  const [street, setStreet] = useState<Kepts>(() => ({ turn: 0, wall: wallsOf([song], songs.lib)[0] ?? 0, cards: [], real: true }));

  const deal = async () => {
    page.dealing = true;
    setDealing(true);
    const { cards, real } = await visit.deal().catch(() => ({ cards: [], real: true }));
    page.dealing = false;
    setDealing(false);
    // One call for the song and its cards: two different ones never share a colour, and the song keeps the one that it has
    const [wall = 0, ...walls] = wallsOf([song, ...cards.map((card) => card.row)], songs.lib);
    setStreet(({ turn }) => ({
      turn: turn + 1, wall, real,
      cards: cards.map(({ row, because, reason, src }, i) => ({ key: songs.keyOf(row), because: because < 0 ? null : songs.keyOf(because), reason, src, wall: walls[i] ?? 0 })),
    }));
  };

  // Once for every opening, however often the page comes back in sight. The visit tells the store, so the song is in the history too
  useEffect(() => {
    if (!inSight || row === undefined || page.opened) return;
    page.opened = true;
    newest.set(visit, page);
    visit.opened(row, from);
    void deal();
  }, [inSight, row === undefined]);

  const more = () => {
    if (page.dealing || row === undefined) return;
    // Back has led here. Now this song goes to the end of the visit again, and the next five come after it
    if (newest.get(visit) !== page) {
      newest.set(visit, page);
      visit.opened(row, "card");
    }
    void deal();
  };

  // A newer list may have come since they were dealt. A song that it does not have any more goes
  const cards = useMemo<Placed[]>(() => street.cards.flatMap(({ key, because, reason, src, wall }, i) => {
    const row = songs.rowOf(key);
    return row === undefined ? [] : [{ key, wall, place: i + 1, card: { row, because: (because && songs.rowOf(because)) ?? -1, reason, src } }];
  }), [street, songs.lib]);

  return { ...street, cards, dealing, more };
}
