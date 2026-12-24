// Search: a box, and under it what we have for the letters typed so far. Section 7.1 of HANDOVER-APP.md.
// Before the first letter: what the listener has just opened from here, and the languages.
import { useLocalSearchParams, useNavigation } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Keyboard, Platform, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, TextInput, type TextInputInstance, useWindowDimensions, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import type { App, Key, Songs } from "../contracts.ts";
import { LANGUAGES } from "../data.ts";
import { ChartLine } from "../find/chart.tsx";
import { Decades } from "../find/decades.tsx";
import { openList, openSong } from "../go.ts";
import { IconButton } from "../parts/button.tsx";
import { Icon } from "../parts/icon.tsx";
import { OWN_NAMES } from "../parts/languages.tsx";
import { wallsOf } from "../parts/paint.ts";
import { inRow, SongRow } from "../parts/row.tsx";
import { Screen } from "../parts/screen.tsx";
import { GAP, GROW, PAD, ROUND, TARGET, useTheme } from "../parts/theme.ts";
import { Tile } from "../parts/tile.tsx";
import { Body, Heading, Quiet } from "../parts/words.tsx";
import { COLOURS, factsOf, fold, nothingFound } from "../shared.ts";
import { SEARCH, WORDS } from "../texts.ts";
import { ListedSong } from "./list.tsx";

/** So many milliseconds after the last letter the search begins */
const PAUSE = 80;
/** Android opens no keyboard for a page that is still on its way to the screen, so we wait so many milliseconds for it */
const ARRIVAL = 100;
/** So many of the last finds, and so many artist songs: as many as are quickly drawn for every letter */
const [LAST, OWN] = [5, 10];
/** The search reads no more letters than these */
const LONGEST = 100;

/** Something that Search finds and opens. A film and a singer are written the way openList() takes them */
type Hit = { song: Key } | { film: string; of: number } | { singer: string };
const nameOf = (hit: Hit) => JSON.stringify(hit);

/** What the listener has opened from Search, newest first. Only in memory: it is gone with this run of the app */
const opened = new WeakMap<App, Hit[]>();

function look(songs: Songs, text: string): Hit[] {
  const found = songs.find(text);
  return [...found.songs.map((row) => ({ song: songs.keyOf(row) })), ...found.films.map(({ name, of }) => ({ film: name, of })), ...found.singers.map((singer) => ({ singer }))];
}
/** Artist songs. None while the others are still opening, or these would be pushed down by them */
const lookOwn = ({ songs, artists }: App, text: string): Hit[] => (songs.lib ? artists.find(text).slice(0, OWN).map(({ id }) => ({ song: `o:${id}` as const })) : []);

/** What we have for a text: songs, films and singers, then artist songs, then songs of the chart that came after the text was typed */
function useHits(app: App, text: string): { hits: Hit[]; own: Hit[]; late: Hit[] } {
  const { songs, artists } = app;
  const { lib } = songs;
  const count = lib?.shop.songs.length ?? 0;
  const first = useMemo(() => ({ count, hits: look(songs, text) }), [songs, lib, text]);
  const now = useMemo(() => (count === first.count ? first.hits : look(songs, text)), [first, count]);
  const own = useMemo(() => lookOwn(app, text), [app, lib, artists.songs, text]);
  // The late ones stand below everything else, so that nothing moves under a finger
  const late = useMemo(() => {
    const before = new Set(first.hits.map(nameOf));
    return before.size ? now.filter((hit) => "song" in hit && !before.has(nameOf(hit))) : [];
  }, [first, now]);
  return { hits: first.hits.length ? first.hits : now, own, late };
}

export function SearchPage() {
  const app = useApp();
  const { songs, artists, player } = app;
  useWatch(songs, artists);
  const theme = useTheme();
  const navigation = useNavigation();
  const { type } = useLocalSearchParams<{ type?: string }>();
  const box = useRef<TextInputInstance>(null);
  const list = useRef<ScrollViewInstance>(null);
  const [text, setText] = useState("");
  /** The text at the last pause in typing. The list shows what we have for it */
  const [asked, setAsked] = useState("");

  const change = (to: string) => {
    setText(to);
    if (!to.trim()) setAsked("");
  };

  // There is one timer, and every letter starts it anew. So a late answer never replaces a newer one.
  useEffect(() => {
    const timer = setTimeout(() => setAsked(text), PAUSE);
    return () => clearTimeout(timer);
  }, [text]);

  const up = () => list.current?.scrollTo({ y: 0, animated: false });
  useEffect(up, [asked]);

  // The listener comes from the search box of Home: an empty box, and the keyboard. See openSearch() in go.ts.
  useEffect(() => {
    if (!type) return;
    navigation.setParams({ type: undefined } as never); // so that it counts again the next time
    change("");
    up();
    setTimeout(() => box.current?.focus(), ARRIVAL);
  }, [type]);

  const { hits, own, late } = useHits(app, asked);
  const all = [...hits, ...own, ...late];
  const sentence = !asked.trim() || all.length ? "" : songs.lib ? nothingFound(asked, fold(asked)) : WORDS.loading;

  /** among: the list in which it stands. An artist song plays in the app, and the others after it are its queue */
  const open = (hit: Hit, among: Hit[]) => {
    opened.set(app, [hit, ...(opened.get(app) ?? []).filter((other) => nameOf(other) !== nameOf(hit))].slice(0, LAST));
    Keyboard.dismiss();
    if (!("song" in hit)) openList(hit);
    else if (artists.of(hit.song)) player.play(among.flatMap((other) => ("song" in other ? other.song : [])), hit.song);
    else openSong(hit.song, "search");
  };
  /** "Search" on the keyboard. Whoever is faster than the pause gets what fits the text as it is now */
  const openFirst = () => {
    const now = text === asked ? all : [...look(songs, text), ...lookOwn(app, text)];
    if (now[0]) open(now[0], now);
  };
  const lines = (some: Hit[], typed = asked) => some.map((hit) => <Line key={nameOf(hit)} hit={hit} typed={typed} onPress={() => open(hit, some)} />);
  // Read while drawing, not watched: a song that is opened again only goes to the top when nobody looks
  const last = opened.get(app) ?? [];

  const field = (
    <View accessibilityRole="search" style={[styles.box, { backgroundColor: theme.card, borderColor: theme.text }]}>
      <Icon name="search" colour={theme.quiet} />
      <TextInput
        ref={box} value={text} onChangeText={change} onSubmitEditing={openFirst} autoFocus={!!type}
        accessibilityLabel={SEARCH.box} placeholder={SEARCH.hint} placeholderTextColor={theme.quiet} maxFontSizeMultiplier={GROW} maxLength={LONGEST}
        returnKeyType="search" autoCapitalize="none" autoComplete="off" autoCorrect={false} spellCheck={false}
        style={[styles.text, { color: theme.text }]}
      />
      {text !== "" && <IconButton icon="close" label={SEARCH.clear} onPress={() => { change(""); box.current?.focus(); }} />}
    </View>
  );
  // No title, so that there is room for the five songs above the keyboard
  return (
    <Screen title="" under={field} scroll={false}>
      <Said sentence={sentence} count={all.length} />
      {/* "handled": the first tap on a line counts, also while the keyboard is open */}
      <ScrollView ref={list} testID="found" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.list}>
        {lines(hits)}
        {own.length > 0 && <Heading level={2} style={styles.heading}>{SEARCH.artistSongs}</Heading>}
        {lines(own)}
        {late.length > 0 && <Heading level={2} style={styles.heading}>{SEARCH.late}</Heading>}
        {lines(late)}
        {all.length === 0 && (
          <>
            {!sentence && last.length > 0 && <Heading level={2} style={styles.heading}>{SEARCH.last}</Heading>}
            {!sentence && lines(last, "")}
            <Heading level={2} style={styles.heading}>{SEARCH.languages}</Heading>
            <LanguageStreet />
            <Decades />
            <ChartLine />
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

/** The one place that a screen reader watches. It says the sentence, which stands there for everybody, or how many results there are, which only it says */
function Said({ sentence, count }: { sentence: string; count: number }) {
  const said = sentence || (count ? SEARCH.found(count) : "");
  // An iPhone does not watch it, so it is told
  useEffect(() => { if (said && Platform.OS === "ios") AccessibilityInfo.announceForAccessibilityWithOptions(said, { queue: true }); }, [said]);
  return <Body testID="said" accessibilityLiveRegion="polite" style={sentence ? styles.sentence : styles.unseen}>{said}</Body>;
}

/** One line of the list: a song, a film or a singer. Nothing for a song that a newer song list has dropped */
function Line({ hit, typed, onPress }: { hit: Hit; typed: string; onPress: () => void }) {
  const { songs, artists } = useApp();
  const { lib } = songs;
  if (!lib) return null;
  if ("singer" in hit) {
    const composes = lib.file.music.includes(lib.places.singers.indexOf(hit.singer));
    return <Name name={hit.singer} facts={[composes ? SEARCH.composer : SEARCH.singer]} typed={typed} onPress={onPress} />;
  }
  const own = "song" in hit && artists.of(hit.song);
  if (own) return <SongRow song={artists.kept(own)} facts={[own.artists.join(", "), own.year ? String(own.year) : ""].filter(Boolean)} wall={wallsOf([hit.song], lib)[0] ?? 0} onPress={onPress} />;
  const row = songs.rowOf("song" in hit ? hit.song : `a:${hit.of}`);
  if (row === undefined) return null;
  if ("song" in hit) return <ListedSong lib={lib} row={row} onPress={onPress} />;
  // The year too: films of one name, such as Deewana, are lines of their own
  const { year } = lib.shop.song(row);
  return <Name name={hit.film} facts={[factsOf(lib, row).filmKind, ...(year ? [String(year)] : [])]} wall={wallsOf([row], lib)[0] ?? 0} typed={typed} onPress={onPress} />;
}

/** A film, on the wall of its songs, or a singer, whose sign is round and has none. The letters that were typed stand out */
function Name({ name, facts, wall, typed, onPress }: { name: string; facts: string[]; wall?: number; typed: string; onPress: () => void }) {
  const theme = useTheme();
  const [start, end] = matchIn(name, typed);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={[name, ...facts].join(", ")} onPress={onPress} style={({ pressed }) => [styles.line, { borderColor: theme.line }, pressed && { backgroundColor: theme.soft }]}>
      {wall === undefined
        ? <View style={[styles.round, { backgroundColor: theme.soft }]}><Text allowFontScaling={false} style={[styles.letter, { color: theme.text }]}>{[...name][0]}</Text></View>
        : <Tile title={name} wall={wall} size={TILE} />}
      <View style={styles.name}>
        <Body>{name.slice(0, start)}<Text style={styles.match}>{name.slice(start, end)}</Text>{name.slice(end)}</Body>
        <Quiet>{inRow(facts)}</Quiet>
      </View>
      <Icon name="go" colour={theme.quiet} />
    </Pressable>
  );
}

/**
 * The part of a name that fits the typed text, from the start of a word on: "Arij" of "Arijit Singh" for "arij". [0, 0]: none.
 * Both are compared as the search does it, with fold(), which writes "sh" as "s". So the part goes on as long as it says the same.
 */
export function matchIn(name: string, typed: string): [start: number, end: number] {
  const asked = fold(typed);
  if (!asked) return [0, 0];
  for (const { index: start } of name.matchAll(/\S+/g)) {
    if (!fold(name.slice(start)).startsWith(asked)) continue;
    let at = start;
    let end = 0;
    for (const letter of name.slice(start)) {
      at += letter.length;
      const so = fold(name.slice(start, at));
      if (so === asked) { if (!end || /[\p{L}\p{M}\p{N}]/u.test(letter)) end = at; } // no blank and no heart after it
      else if (so.startsWith(asked)) {
        end ||= at;
        break;
      }
    }
    while (/\p{M}/u.test(name.charAt(end))) end++; // the sign of a vowel stays with its Hindi letter
    return [start, end];
  }
  return [0, 0];
}

/** Every language with a list of its own, as a street of painted walls: the look of Welcome */
function LanguageStreet() {
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const least = 104 * Math.min(Math.max(fontScale, 1), GROW);
  return (
    <View style={styles.street}>
      {LANGUAGES.map(([code, name], i) => {
        const own = OWN_NAMES[code];
        const paint = { color: theme.onWall };
        return (
          <Pressable key={code} accessibilityRole="button" accessibilityLabel={name} onPress={() => openList({ language: name })} style={({ pressed }) => [styles.house, { flexBasis: least, backgroundColor: theme.wall(i % COLOURS), opacity: pressed ? 0.8 : 1 }]}>
            <Text maxFontSizeMultiplier={GROW} style={[styles.ownName, paint]}>{own ?? name}</Text>
            {own && <Text maxFontSizeMultiplier={GROW} style={[styles.theirName, paint]}>{name}</Text>}
          </Pressable>
        );
      })}
    </View>
  );
}

const TILE = 48;
const styles = StyleSheet.create({
  box: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: TARGET + 4, paddingLeft: 12, borderWidth: 2, borderRadius: ROUND },
  text: { flex: 1, minHeight: TARGET, paddingVertical: 8, paddingHorizontal: 0, fontSize: 16 },
  sentence: { paddingHorizontal: PAD, paddingBottom: 8 },
  unseen: { position: "absolute", width: 1, height: 1, overflow: "hidden", color: "transparent" },
  list: { paddingBottom: PAD },
  heading: { paddingHorizontal: PAD, paddingTop: 16, paddingBottom: 8 },
  // As in SongRow, so that all tiles and words stand in one line
  line: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, paddingVertical: 7, paddingLeft: 12, paddingRight: PAD, borderBottomWidth: 1 },
  round: { width: TILE, height: TILE, borderRadius: TILE / 2, alignItems: "center", justifyContent: "center" },
  letter: { fontSize: 20, fontWeight: "700" },
  name: { flex: 1 },
  match: { fontWeight: "800" },
  street: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
  // As in parts/languages.tsx
  house: { flexGrow: 1, minHeight: 76, justifyContent: "flex-end", paddingLeft: 12, paddingRight: 6, paddingVertical: 10 },
  ownName: { fontSize: 20, lineHeight: 30, fontWeight: "700" },
  theirName: { fontSize: 14, lineHeight: 19 },
});
