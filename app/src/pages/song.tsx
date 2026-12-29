// The page of a song: the song on a wall of its colour, and below it five next songs. Sections 4.5, 6.6 and 7.1 to 7.4 of HANDOVER-APP.md.
// song/find.ts looks for the song, song/wall.tsx draws its wall, song/street.ts deals the next songs and song/next.tsx shows them.
import { useIsFocused, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef } from "react";
import { AccessibilityInfo, AppState, ScrollView, type ScrollViewInstance, StyleSheet, type TextInstance, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import type { From, Kept } from "../contracts.ts";
import { openList, openSearch } from "../go.ts";
import { Button } from "../parts/button.tsx";
import { Screen, useEdges } from "../parts/screen.tsx";
import { PAD, useTheme } from "../parts/theme.ts";
import { Body } from "../parts/words.tsx";
import { asked, factsOf, languageName, type Library, listOf, moreOf } from "../shared.ts";
import { SONG, WORDS } from "../texts.ts";
import { useSong } from "./song/find.ts";
import { NextSongs, Room, WayOn } from "./song/next.tsx";
import { useStreet } from "./song/street.ts";
import { type Fact, SongWall } from "./song/wall.tsx";

const WAYS: From[] = ["search", "list", "playlist", "link", "card", "home"];
const first = (value: string | string[] | undefined) => [value].flat()[0] ?? "";

export function SongPage() {
  const params = useLocalSearchParams();
  // An address of the website may have the title before the number
  const what = asked({ pathname: `/song/${first(params.id)}`, search: "" });
  const id = what && "song" in what && Number.isSafeInteger(what.song) ? what.song : 0;
  // Without a word about where it was opened, it was a link
  return id ? <Song key={id} id={id} chart={first(params.chart)} from={WAYS.find((way) => way === first(params.from)) ?? "link"} /> : <Gone />;
}

/** chart: the language whose chart has the song, if a link says so */
function Song({ id, chart, from }: { id: number; chart: string; from: From }) {
  const { row, song, late } = useSong(`a:${id}`, chart);
  // An old link can have a number that was wrong. Then the song has another one now, and Apple is asked about that
  if (song) return <Known id={Number(song.key.slice(2))} song={song} row={row} late={late} from={from} />;
  return song === null && !late ? <Gone /> : <Looking quiet={song === undefined} />;
}

/** row: undefined for a song that is only in the library. late: it may still turn up in our list */
function Known({ id, song, row, late, from }: { id: number; song: Kept; row: number | undefined; late: boolean; from: From }) {
  const { clips, songs, switches } = useApp();
  useWatch(switches);
  const { lib } = songs;
  const { bottom } = useEdges();
  const inSight = useIsFocused();
  const street = useStreet(song, row, from, inSight);
  const { facts, explicit } = useMemo(() => (lib && row !== undefined ? listedFacts(lib, row, id) : keptFacts(lib, song)), [lib, row, song]);

  useEffect(() => {
    if (!inSight) return;
    const ask = () => void switches.ask();
    ask();
    // The page may stay open for hours. It asks again when the app comes back, and once when the hour of a yes is over, but never from a pocket
    const awake = AppState.addEventListener("change", (now) => { if (now === "active") ask(); });
    let on = switches.clips;
    const end = switches.watch(() => {
      const over = on && !switches.clips;
      on = switches.clips;
      if (over && AppState.currentState === "active") ask();
    });
    return () => { end(); awake.remove(); clips.stop(); };
  }, [inSight]);

  // One call to Apple for the song and its cards, only while they are in sight. A clip whose card has just left stops with it
  useEffect(() => {
    if (!inSight || !switches.clips || !street.turn) return;
    return clips.want([id, ...street.cards.map(({ key }) => Number(key.slice(2)))]);
  }, [inSight, switches.clips, street.turn]);

  // "Five more" leads to the first of the new cards, and a screen reader with it
  const page = useRef<ScrollViewInstance>(null);
  const heading = useRef<TextInstance>(null);
  const top = useRef(0);
  useEffect(() => {
    if (street.turn < 2) return;
    page.current?.scrollTo({ y: top.current, animated: false });
    if (inSight && heading.current) AccessibilityInfo.sendAccessibilityEvent(heading.current, "focus");
  }, [street.turn]);

  return (
    <Screen title="" back head="wall" wall={street.wall} scroll={false}>
      {/* handled: also for the field of "Add to playlist", which stands on a panel of this page */}
      <ScrollView ref={page} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: bottom + PAD }}>
        <SongWall song={song} wall={street.wall} facts={facts} explicit={explicit} listed={row !== undefined} inSight={inSight} />
        {row !== undefined ? <NextSongs row={row} street={street} heading={heading} onPlace={(y) => { top.current = y; }} /> : late ? <Room /> : <WayOn words={SONG.left} />}
      </ScrollView>
    </Screen>
  );
}

/** Film, singers, year and language, as on the website. A name leads to more songs where there are more */
function listedFacts(lib: Library, row: number, id: number): { facts: Fact[]; explicit: boolean } {
  const { film, filmKind, singers, year, language, explicit } = factsOf(lib, row);
  const more = moreOf(lib, row);
  return {
    explicit,
    facts: [
      ...(film ? [{ text: `${filmKind}: ${film}`, to: more.film ? { hint: SONG.songsFrom(film), go: () => openList({ film, of: id }) } : undefined }] : []),
      ...singers.map((singer, i) => ({ text: singer, to: more.singers[i] ? toSinger(singer) : undefined })),
      ...(year ? [{ text: year }] : []),
      ...(language ? [{ text: language, to: toLanguage(language) }] : []),
    ],
  };
}

/** The same for a song that is only in the library. Its film is a name without a kind. Its singers may still have others in our list */
function keptFacts(lib: Library | null, { film, singers, year, language }: Kept): { facts: Fact[]; explicit: boolean } {
  const name = lib ? languageName(lib, language) : "";
  return {
    explicit: false,
    facts: [
      ...(film ? [{ text: film }] : []),
      ...singers.map((singer) => ({ text: singer, to: lib && listOf(lib, { singer }) ? toSinger(singer) : undefined })),
      ...(year ? [{ text: String(year) }] : []),
      ...(name ? [{ text: name, to: toLanguage(name) }] : []),
    ],
  };
}

const toSinger = (singer: string) => ({ hint: SONG.songsBy(singer), go: () => openList({ singer }) });
const toLanguage = (language: string) => ({ hint: SONG.songsIn(language), go: () => openList({ language }) });

/** Room for the song and its cards. quiet: the library answers in a moment, so nothing is said yet */
function Looking({ quiet }: { quiet: boolean }) {
  const { songs } = useApp();
  const theme = useTheme();
  return (
    <Screen title="" back>
      <View style={[styles.room, { backgroundColor: theme.soft }]}>
        {!quiet && <Body accessibilityLiveRegion="polite">{songs.lib ? SONG.looking : WORDS.loading}</Body>}
      </View>
      <Room />
    </Screen>
  );
}

function Gone() {
  return (
    <Screen title={WORDS.gone} back>
      <View style={styles.gone}><Button kind="yellow" label={SONG.another} onPress={openSearch} /></View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  /** About as high as a wall */
  room: { minHeight: 300, padding: PAD },
  gone: { padding: PAD },
});
