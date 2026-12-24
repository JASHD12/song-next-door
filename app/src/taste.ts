// What the library on this phone says about the listener's taste, as the one record that the website's functions take: mixes, numbers, songs that fit.
import { useEffect, useState } from "react";
import { useApp } from "./app-context.tsx";
import type { Kept, Key, Store } from "./contracts.ts";
import type { Mine, OwnList, Saved } from "./shared.ts";

/** Nothing liked, nothing heard, no playlist. What only the website's player asks about is as on a first visit */
const NOTHING_YET: Mine = { agreed: 0, keep: false, small: false, may: "yes", keys: true, likes: [], lately: [], lists: [] };

/** Only our own songs, "a:…". The website's functions do not know the artist songs, and would take their number for one of Apple's */
function savedOf(songs: Kept[], times?: ReadonlyMap<Key, number>): Saved[] {
  return songs.flatMap(({ key, title, singers }) => (key.startsWith("a:") ? [{ id: Number(key.slice(2)), title, singer: singers[0] ?? "", at: times?.get(key) ?? 0 }] : []));
}

/** Likes and history newest first, playlists newest first with their songs in order. `at` is 0 where the store knows no time, as for songs in playlists */
export async function mineOf(store: Pick<Store, "likes" | "history" | "playlists" | "playlist" | "times">): Promise<Mine> {
  const [likes, history, times, playlists] = await Promise.all([store.likes(), store.history(), store.times?.(), store.playlists()]);
  const lists: OwnList[] = [];
  for (const { id } of playlists) {
    const found = await store.playlist(id);
    if (found) lists.push({ id, name: found.playlist.name, made: found.playlist.made, songs: savedOf(found.songs) }); // without: deleted meanwhile
  }
  return { ...NOTHING_YET, likes: savedOf(likes, times?.liked), lately: savedOf(history, times?.heard), lists };
}

/** Only the likes, newest first, for what is made from them alone */
export async function likesOf(store: Pick<Store, "likes" | "times">): Promise<Saved[]> {
  const [likes, times] = await Promise.all([store.likes(), store.times?.()]);
  return savedOf(likes, times?.liked);
}

/** The record for a page or a component, and again after every change of the library. null: it is still being read */
export function useMine(): Mine | null {
  const { store } = useApp();
  const [mine, setMine] = useState<Mine | null>(null);
  useEffect(() => {
    let turn = 0; // a late answer must not take the place of a newer one
    const read = () => {
      const mine = ++turn;
      void mineOf(store).then((found) => { if (mine === turn) setMine(found); });
    };
    const end = store.watch(read);
    read();
    return () => { turn = -1; end(); };
  }, [store]);
  return mine;
}
