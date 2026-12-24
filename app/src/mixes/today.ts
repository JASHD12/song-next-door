// Which mixes there are today. The website's mixes.ts makes them from the likes on this phone, and nothing of it is sent.
// They are the same all day: only likes from before today count, and not what was opened today, however often the app starts again.
import { useIsFocused } from "expo-router";
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import { type Library, MIX_LIKES, type Mix, mixDay, mixes, type Saved } from "../shared.ts";
import { likesOf } from "../taste.ts";

/** The mixes of a day. Their rows belong to this list of songs */
export interface Today { lib: Library; day: string; mixes: Mix[] }

/** A phone needs a moment for them, so they are worked out only when one of these has changed */
let last: (Today & { from: string }) | null = null;

/** The likes from before this day. On the first day there are too few of them, so all count: see counted() of mixes.ts */
function counting(likes: Saved[], day: string): Saved[] {
  const before = likes.filter(({ at }) => mixDay(new Date(at)) < day);
  return before.length < MIX_LIKES ? likes : before;
}

/**
 * The history stays out of it. It knows only when a song was opened last, so a song that is opened again would no longer be one of
 * yesterday's, and the mixes would change in the middle of the day.
 */
export function mixesOf(lib: Library, likes: Saved[], day: string): Today {
  const count = counting(likes, day);
  const from = count.map(({ id }) => id).join();
  if (last?.lib !== lib || last.day !== day || last.from !== from) last = { lib, day, from, mixes: mixes(lib, { likes: count, lately: [] }, day) };
  return last;
}

/** likes: so many songs are liked. Both are undefined until they are known */
export function useMixes(): { likes: number | undefined; today: Today | undefined } {
  const { songs, store } = useApp();
  useWatch(songs);
  const { lib } = songs;
  const inSight = useIsFocused();
  const [day, setDay] = useState(() => mixDay(new Date()));
  const [likes, setLikes] = useState<Saved[]>();
  // What was worked out for another page is there at once
  const [today, setToday] = useState<Today | undefined>(() => (last?.lib === lib && last?.day === day ? last : undefined));

  // Home stays behind the other pages. Nobody sees it there, so it looks again when it comes back into sight
  useEffect(() => {
    if (!inSight) return undefined;
    let turn = 0; // a late answer must not take the place of a newer one
    const read = () => {
      const mine = ++turn;
      likesOf(store).then((found) => { if (mine === turn) setLikes((before) => (same(before, found) ? before : found)); }, () => { /* the phone cannot read them */ });
    };
    const wake = () => setDay(mixDay(new Date()));
    const end = store.watch(read);
    const awake = AppState.addEventListener("change", (state) => { if (state === "active") wake(); });
    read();
    wake();
    return () => { turn = -1; end(); awake.remove(); };
  }, [inSight, store]);

  // After the page is drawn, so that it does not have to wait for them
  useEffect(() => {
    if (!lib || !likes) return undefined;
    const soon = setTimeout(() => setToday(mixesOf(lib, likes, day)), 0);
    return () => clearTimeout(soon);
  }, [lib, likes, day]);

  return { likes: likes?.length, today: today?.lib === lib ? today : undefined };
}

const same = (a: Saved[] | undefined, b: Saved[]): boolean => a?.length === b.length && a.every(({ id, at }, i) => id === b[i]?.id && at === b[i]?.at);
