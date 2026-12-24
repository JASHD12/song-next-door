// Below the songs of a playlist: five others that fit it, each with its reason and "Add". Which ones, says the website's suggest.ts.
// Nothing of Apple's is here. The lists of next songs come through Songs.next, so without a connection the clues of the songs count.
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import type { App, Kept, Key } from "../contracts.ts";
import { openSong } from "../go.ts";
import { Button } from "../parts/button.tsx";
import { chosenLanguages } from "../parts/languages.tsx";
import { wallsOf } from "../parts/paint.ts";
import { SongRow } from "../parts/row.tsx";
import { PAD, useGrow } from "../parts/theme.ts";
import { Body, Heading } from "../parts/words.tsx";
import { FIVE, type Library, reasonText, Suggested } from "../shared.ts";
import { FIND } from "../texts.ts";

/** Milliseconds. After "Add" another song stands under the thumb. A tap that comes so soon is a second one for the song that was added */
const QUICK = 600;
/** The height of a row with its title, a singer and two lines for the reason, at the usual size of text. Nearly all of them fit, so that a new song in a place moves none of the others */
const LINE = 92;

/** What stands under a playlist, for as long as the app runs: whoever comes back finds the same songs */
interface Under { five: Suggested; /** Rows, newest first */ likes: number[]; skips: number[]; history: number[]; chosen: string[] }
const all = new WeakMap<Library, Map<number, Under>>();

function underOf({ songs }: App, lib: Library, playlist: number): Under {
  const lists = all.get(lib) ?? new Map<number, Under>();
  all.set(lib, lists);
  let under = lists.get(playlist);
  if (!under) {
    const fetched = async (rows: number[]) => {
      await songs.next(rows);
      return rows.every((row) => lib.shop.next.has(row));
    };
    const made: Under = {
      likes: [], skips: [], history: [], chosen: [],
      five: new Suggested(lib, fetched, {
        likes: () => made.likes, skipped: () => made.skips, device: [],
        // The languages that somebody chose say more than what they have heard so far
        heard: () => (made.chosen.length ? [] : made.history),
        get chosen() { return made.chosen; },
      }),
    };
    lists.set(playlist, (under = made));
  }
  return under;
}

const rowsOf = ({ songs }: App, keys: Key[]): number[] => keys.flatMap((key) => songs.rowOf(key) ?? []);

/** songs: those of the playlist, as the page has them. near: the listener comes to their end. Before that nothing is loaded or worked out */
export function SuggestedSongs({ playlist, songs, near }: { playlist: number; songs: Kept[]; near: boolean }) {
  const app = useApp();
  useWatch(app.songs);
  const { lib } = app.songs;
  return near && lib ? <Five key={app.songs.version} app={app} lib={lib} playlist={playlist} songs={songs} /> : null;
}

function Five({ app, lib, playlist, songs }: { app: App; lib: Library; playlist: number; songs: Kept[] }) {
  const { store } = app;
  const grow = useGrow();
  const under = underOf(app, lib, playlist);
  const { five } = under;
  const [, draw] = useReducer((n: number) => n + 1, 0);

  /** Added here, but the page does not have them yet: the store takes a moment, and the listener may be faster */
  const pending = useRef(new Set<Key>());
  for (const { key } of songs) pending.current.delete(key);
  const now = [...new Set(rowsOf(app, [...songs.map(({ key }) => key), ...pending.current]))];
  const latest = useRef(now);
  latest.current = now;

  // What the store knows about the listener comes first. Whoever comes back here may have liked or skipped something meanwhile
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let gone = false;
    void Promise.all([store.likes(), store.skips(), store.history()]).then(([likes, skips, history]) => {
      const keys = (kept: Kept[]) => rowsOf(app, kept.map(({ key }) => key));
      Object.assign(under, { likes: keys(likes), skips: rowsOf(app, skips), history: keys(history), chosen: chosenLanguages(store) });
    }).catch(() => {}).then(() => { if (!gone) setReady(true); });
    return () => { gone = true; };
  }, [app, store, under]);

  const follow = useCallback(() => {
    five.follow(latest.current);
    void five.load().then(draw);
    draw();
  }, [five]);
  const listed = now.join();
  useEffect(() => { if (ready) follow(); }, [ready, follow, listed]);

  /** What went wrong, or that there is no other song. For everybody to read */
  const [said, say] = useState("");
  const tell = (text: string) => AccessibilityInfo.announceForAccessibility(text);
  /** When each place takes the next "Add" */
  const until = useRef<number[]>([]);
  const add = (row: number, place: number) => {
    if (Date.now() < (until.current[place] ?? 0)) return;
    until.current[place] = Date.now() + QUICK;
    const song = app.songs.kept(row);
    pending.current.add(song.key);
    latest.current = [...latest.current, row];
    say("");
    tell(FIND.added(song.title));
    follow(); // the next one stands there at once
    store.addTo(playlist, song).catch(() => {
      pending.current.delete(song.key);
      say(FIND.failed);
      tell(FIND.failed);
      draw();
    });
  };
  const others = () => {
    five.others();
    draw();
  };

  /** A place keeps the height of its highest song, so that a shorter one draws nothing up */
  const heights = useRef<number[]>([]);
  const least = Math.ceil(LINE * grow);
  const { state, shown } = five;
  const walls = wallsOf(shown.map(({ row }) => row), lib);
  return (
    <View style={styles.part}>
      <Heading level={2} style={styles.title}>{songs.length ? FIND.fits : FIND.begin}</Heading>
      {state !== "open" && <View style={{ minHeight: FIVE * least }}><Body accessibilityLiveRegion="polite" style={styles.words}>{FIND.looking}</Body></View>}
      {shown.map((pick, place) => {
        const song = app.songs.kept(pick.row);
        return (
          <View key={place} style={{ minHeight: Math.max(least, heights.current[place] ?? 0), justifyContent: "flex-end" }} onLayout={({ nativeEvent: { layout } }) => { heights.current[place] = Math.max(heights.current[place] ?? 0, layout.height); }}>
            <SongRow
              song={song} facts={song.singers.slice(0, 1)} why={reasonText(lib, { ...pick, src: "engine" })} wall={walls[place] ?? 0} onPress={() => openSong(song.key, "playlist")}
              right={<Button label={FIND.add} says={FIND.addThis(song.title)} onPress={() => add(pick.row, place)} style={styles.add} />}
            />
          </View>
        );
      })}
      {state === "open" && !shown.length && <Body style={styles.words}>{FIND.noMore}</Body>}
      {said !== "" && <Body style={styles.words}>{said}</Body>}
      {shown.length > 0 && <Button label={FIND.others} icon="shuffle" onPress={others} style={styles.others} />}
    </View>
  );
}

const styles = StyleSheet.create({
  part: { paddingTop: 2 * PAD },
  title: { paddingHorizontal: PAD, paddingBottom: 8 },
  words: { paddingHorizontal: PAD, paddingVertical: 8 },
  add: { marginRight: PAD - 4 }, // the row has 4 of its own
  others: { alignSelf: "flex-start", margin: PAD },
});
