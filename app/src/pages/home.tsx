// Home: where to go on from. Section 7.1 of HANDOVER-APP.md has its order. The page is there at once, before the songs are open, and
// keeps the room for them, so that nothing jumps. Nothing of Apple's is on it, and no Like or Skip: a tap on a song opens its page.
import { router, useIsFocused, useScrollToTop } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { memo, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, type ListRenderItemInfo, Pressable, StyleSheet, Text, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import type { Songs, Store } from "../contracts.ts";
import { LANGUAGES } from "../data.ts";
import { AllOfChart } from "../find/chart.tsx";
import { Decades } from "../find/decades.tsx";
import { openList, openSearch, openSong } from "../go.ts";
import { MixShelf } from "../mixes/shelf.tsx";
import { Button } from "../parts/button.tsx";
import { Nameplate } from "../parts/door.tsx";
import { Icon } from "../parts/icon.tsx";
import { chosenLanguages } from "../parts/languages.tsx";
import { wallsOf } from "../parts/paint.ts";
import { ABOVE, BESIDE, BETWEEN, EDGE, Join, Pill } from "../parts/pill.tsx";
import { inRow } from "../parts/row.tsx";
import { useEdges } from "../parts/screen.tsx";
import { Sign } from "../parts/sign.tsx";
import { type House, Loading, Street, useStreet } from "../parts/street.tsx";
import { BIG, GAP, LIGHT, PAD, PRESSED, ROUND, skyOf, TARGET, useTheme, voiceOf, wallOf } from "../parts/theme.ts";
import { artOf, Tile } from "../parts/tile.tsx";
import { Body, Heading, Quiet } from "../parts/words.tsx";
import { ArtistShelf } from "../player/shelf.tsx";
import { EXAMPLES, LINE, TEST } from "../settings.ts";
import { type Card, factsOf, type Library, reasonText, shortFacts } from "../shared.ts";
import { StoreTrouble } from "../store/trouble.tsx";
import { HOME, WORDS } from "../texts.ts";

/** So many songs of a language, before "All" */
const BEST = 12;

// ----- the page

export function HomePage() {
  const { store } = useApp();
  useWatch(store);
  const theme = useTheme();
  const inSight = useIsFocused();
  const list = useRef<FlatList<string>>(null);
  useScrollToTop(list); // a tap on the tab Home, while Home is open
  const languages = languagesOn(store).join();
  const parts = useMemo(() => ["first", "mixes", "artists", ...languages.split(","), "decades", "chart", ...(TEST ? ["check"] : [])], [languages]);
  return (
    <View style={{ flex: 1, backgroundColor: theme.page }}>
      {inSight && <StatusBar style={theme.dark ? "light" : "dark"} />}
      {/* Drawn once and kept, not again for every picture while the shelves move over it */}
      <View renderToHardwareTextureAndroid style={[styles.sky, skyOf(theme)]} />
      <Bar />
      {/* Of all shelves, only those near the screen are drawn */}
      <FlatList testID="home" ref={list} data={parts} keyExtractor={(part) => part} renderItem={draw} ListHeaderComponent={News} initialNumToRender={3} maxToRenderPerBatch={2} windowSize={5} contentContainerStyle={styles.end} />
    </View>
  );
}

/** The parts of the page by their names. Every other name is the code of a language */
function draw({ item }: ListRenderItemInfo<string>): ReactNode {
  if (item === "first") return <First />;
  if (item === "mixes") return <MixShelf />;
  if (item === "artists") return <ArtistShelf />;
  if (item === "decades") return <Decades />;
  if (item === "chart") return <Chart />;
  if (item === "check") return <Button kind="quiet" label={HOME.selfCheck} onPress={() => router.push("/selfcheck")} style={styles.check} />;
  return <Best code={item} />;
}

/** Whoever chose no language gets the three with the most songs */
function languagesOn(store: Store): string[] {
  const chosen = chosenLanguages(store);
  return chosen.length ? chosen : LANGUAGES.slice(0, 3).map(([code]) => code);
}

// ----- its head: the app's name and the search box stay at the top, the rest goes up with the page

function Bar() {
  const theme = useTheme();
  const { scale } = useStreet();
  // The field is light by night too, as on the website's first page: it is what the page wants most
  return (
    <View style={{ paddingTop: useEdges().top }}>
      <View style={styles.bar}>
        <Nameplate />
        <Pressable accessibilityRole="button" accessibilityLabel={HOME.search} onPress={openSearch} style={({ pressed }) => [styles.box, { backgroundColor: theme.dark ? theme.text : theme.card, borderColor: theme.dark ? theme.text : theme.edge, opacity: pressed ? PRESSED : 1 }]}>
          {scale < 1.5 && <Icon name="search" size={20} colour={LIGHT.quiet} />}
          <Quiet style={[styles.words, { color: LIGHT.quiet }]}>{HOME.box}</Quiet>
        </Pressable>
      </View>
    </View>
  );
}

/** What the app has to say in its own matter, under the search box */
function News() {
  const { store, switches } = useApp();
  useWatch(switches);
  const theme = useTheme();
  if (!switches.old && !store.trouble) return null;
  return (
    <View style={styles.news}>
      <StoreTrouble />
      {switches.old && (
        <View accessible style={[styles.notice, { borderColor: theme.lamp, backgroundColor: theme.card }]}>
          <Body style={styles.noticeTitle}>{HOME.old}</Body>
          <Quiet>{HOME.oldMore}</Quiet>
        </View>
      )}
    </View>
  );
}

/** The app speaks, in its largest letters. Its line has two sentences, and the second one is in its own colour */
function Voice({ children }: { children: string }) {
  const theme = useTheme();
  const [, first = "", second = ""] = (children === LINE && /^(.*?\. )(.*)$/.exec(children)) || [];
  return <Heading accessibilityLabel={children} style={styles.voice}>{second ? <>{first}<Text style={{ color: voiceOf(theme) }}>{second}</Text></> : children}</Heading>;
}

// ----- the first part: the five next songs, or six to begin with

function First() {
  const { songs, store, visit } = useApp();
  useWatch(songs, store, visit);
  return (songs.lib ? visit.rows.length : newestStored(store)) ? <NextAfter /> : <Examples />;
}

/** Apple's number of the newest song in the stored visit: section 5 of HANDOVER-APP.md. Until the songs are open, nothing else knows of the visit */
function newestStored(store: Store): number | undefined {
  try {
    const { songs } = JSON.parse(store.setting("visit") ?? "") as { songs?: unknown };
    const newest: unknown = Array.isArray(songs) ? songs.at(-1) : undefined;
    return typeof newest === "number" ? newest : undefined;
  } catch {
    return undefined;
  }
}

function Examples() {
  const { songs } = useApp();
  useWatch(songs);
  const { lib } = songs;
  const { width, scale } = useStreet();
  const houses = useMemo(() => lib && housesOf(EXAMPLES.flatMap((id) => songs.rowOf(`a:${id}`) ?? []), lib, songs), [lib, songs]);
  const beside = scale > 1.3 ? 1 : width < 600 ? 2 : 3;
  const each = Math.floor((width - 2 * PAD - (beside - 1) * GAP) / beside);
  const tiles = (houses ?? EXAMPLES.map(() => null)).map((house, i) => <Example key={house?.key ?? i} house={house} width={each} scale={scale} />);
  return (
    <>
      <Voice>{LINE}</Voice>
      {tiles.length > 0 && <Title>{HOME.examples}</Title>}
      {houses ? <View style={styles.examples}>{tiles}</View> : <Loading><View style={styles.examples}>{tiles}</View></Loading>}
    </>
  );
}

/** A song to begin with. null: it is still on the way. Six stand on one small screen, so what is seen beside the title is only the singer */
function Example({ house, width, scale }: { house: (House & { singer: string }) | null; width: number; scale: number }) {
  const theme = useTheme();
  const height = Math.ceil(Math.max(64, 14 + 2 * 19 * scale + 2 * 17 * scale));
  const size = { width, minHeight: height };
  if (!house) return <View style={[styles.example, size, { backgroundColor: theme.card }]} />;
  const { title, facts, wall, key } = house;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={[title, ...facts].join(", ")} onPress={() => openSong(key, "list")} style={({ pressed }) => [styles.example, size, wallOf(theme, wall), pressed && { opacity: PRESSED }]}>
      <Tile {...artOf(house)} wall={wall} size={56} high={height} />
      <View style={styles.named}>
        <Body style={[styles.exampleTitle, { color: theme.onWall }]}>{title}</Body>
        <Quiet style={[styles.exampleSinger, { color: theme.onWall }]}>{house.singer}</Quiet>
      </View>
    </Pressable>
  );
}

function NextAfter() {
  const { songs, store, visit } = useApp();
  useWatch(songs, store, visit);
  const { lib } = songs;
  const newest = lib ? visit.rows.at(-1) : undefined;

  // The five belong to one song. Until those of a new one are there, the old ones do not stand under its name
  const [dealt, setDealt] = useState<{ lib: Library; after: number; cards: Card[] } | null>(null);
  useEffect(() => {
    if (!lib || newest === undefined) return undefined;
    let late = false;
    void visit.home().then((cards) => { if (!late) setDealt({ lib, after: newest, cards }); });
    return () => { late = true; };
  }, [lib, newest, visit]);
  const cards = dealt && dealt.lib === lib && dealt.after === newest ? dealt.cards : null;

  // The library of the listener knows the title before the songs are open
  const stored = lib ? undefined : newestStored(store);
  const [early, setEarly] = useState("");
  useEffect(() => {
    if (!stored) return undefined;
    let late = false;
    void store.find(`a:${stored}`).then((song) => { if (!late && song) setEarly(song.title); });
    return () => { late = true; };
  }, [stored, store]);
  const title = lib && newest !== undefined ? lib.shop.song(newest).title : early;

  const walls = useMemo(() => (lib && cards ? wallsOf(cards.map(({ row }) => row), lib) : []), [lib, cards]);
  const five = [0, 1, 2, 3, 4].map((i) => <Wall key={i} songs={songs} card={cards?.[i] ?? null} wall={walls[i] ?? 0} large={i === 0} />);
  return (
    <>
      <Voice>{title ? HOME.nextAfter(title) : HOME.next}</Voice>
      {cards ? <View style={styles.walls}>{five.slice(0, cards.length)}</View> : <Loading><View style={styles.walls}>{five}</View></Loading>}
    </>
  );
}

/** One of the five next songs: a card like those on the page of a song, only that there is nothing to vote on or to hear. The first one is larger. null: it is still on the way */
function Wall({ songs, card, wall, large }: { songs: Songs; card: Card | null; wall: number; large: boolean }) {
  const theme = useTheme();
  const { width, scale } = useStreet();
  const picture = large ? 92 : 76;
  const [title, lines] = large ? [58, 2] : [44, 2];
  const size = { minHeight: Math.ceil(34 - ABOVE + Math.max(picture, title + 4 + lines * 19 * scale) + EDGE + (scale - 1) * 19) };
  const { lib } = songs;
  if (!lib || !card) return <View style={[styles.wall, size, { backgroundColor: theme.card }]} />;
  const facts = factsOf(lib, card.row);
  const song = songs.kept(card.row);
  const under = [...shortFacts(facts), ...(facts.explicit ? [WORDS.explicit] : [])];
  const reason = reasonText(lib, card);
  const rim = large ? theme.glow(wall) : theme.rim(wall);
  const room = width - 2 * (BESIDE + EDGE) - picture - EDGE;
  return (
    <View style={[styles.wall, wallOf(theme, wall)]}>
      <Join rim={rim} />
      <Pressable
        accessibilityRole="button" accessibilityLabel={[facts.title, under.join(" · "), reason].filter(Boolean).join(", ")} onPress={() => openSong(song.key, "home")}
        style={({ pressed }) => [styles.front, size, pressed && { opacity: PRESSED }]}
      >
        <View style={styles.reason}><Pill text={reason} rim={rim} wall={wall} /></View>
        <View style={styles.beside}>
          <Tile {...artOf(song)} wall={wall} size={picture} />
          <View style={styles.facts}>
            <Sign title={facts.title} width={room} room={title / room} colour={theme.onWall} />
            {under.length > 0 && <Quiet style={[large && styles.larger, { color: theme.onWall }]}>{inRow(under)}</Quiet>}
          </View>
        </View>
      </Pressable>
    </View>
  );
}

// ----- the shelves

function Title({ children, all }: { children: string; all?: ReactNode }) {
  return <View style={styles.title}><Heading level={2} style={styles.titleWords}>{children}</Heading>{all}</View>;
}

/** The best known songs in a language, and the way to all of them */
const Best = memo(function Best({ code }: { code: string }) {
  const { songs } = useApp();
  useWatch(songs);
  const { lib } = songs;
  const houses = useMemo(() => lib && housesOf(lib.shop.popular(code).filter((row) => lib.shop.song(row).language === code).slice(0, BEST), lib, songs), [code, lib, songs]);
  const language = LANGUAGES.find(([known]) => known === code)?.[1] ?? "";
  if (houses?.length === 0) return null; // a newer list has no songs in it
  return (
    <>
      <Title all={<Button kind="quiet" label={WORDS.all} says={HOME.allOf(language)} onPress={() => openList({ language })} />}>{HOME.best(language)}</Title>
      <Street houses={houses} from="list" />
    </>
  );
});

/** The songs of the chart that our list did not have, in the languages of Home. They come late or not at all, and stand last, so they push nothing away */
const Chart = memo(function Chart() {
  const { songs, store } = useApp();
  useWatch(songs, store);
  const { lib } = songs;
  const count = lib?.shop.songs.length ?? 0;
  const languages = languagesOn(store).join();
  const houses = useMemo(() => {
    if (!lib) return [];
    const chart = Array.from({ length: count - lib.shop.shipped }, (_, i) => lib.shop.shipped + i).filter((row) => !lib.charts.has(row)); // those are from the chart of a language
    return housesOf(chart.filter((row) => languages.split(",").includes(lib.shop.song(row).language)), lib, songs);
  }, [lib, count, languages, songs]);
  return houses.length ? <><Title all={<AllOfChart />}>{HOME.chart}</Title><Street houses={houses} from="list" /></> : null;
});

/** What stands on the houses: film and main singer. The year is on the song's page */
function housesOf(rows: number[], lib: Library, songs: Songs): (House & { singer: string })[] {
  const walls = paint(rows, lib);
  return rows.map((row, i) => {
    const facts = factsOf(lib, row);
    return { key: songs.keyOf(row), title: facts.title, year: Number(facts.year) || 0, singer: facts.singers[0] ?? "", facts: [...shortFacts({ ...facts, year: "" }), ...(facts.explicit ? [WORDS.explicit] : [])], wall: walls[i] ?? 0 };
  });
}

/** The colours on Home, by film, or by song for one without a film. What was painted once stays so, also when its street leaves the screen and comes back */
const painted = new WeakMap<Library, Map<string, number>>();

/** Neighbours get different walls: six houses are painted at a time, and the last one of them once more together with the next */
function paint(rows: number[], lib: Library): number[] {
  const house = (row: number) => { const { film, id } = lib.shop.song(row); return film >= 0 ? `film ${film}` : `song ${id}`; };
  const walls = painted.get(lib) ?? new Map<string, number>();
  painted.set(lib, walls);
  for (let at = 0; at < rows.length; at += 5) {
    const some = rows.slice(at, at + 6);
    const order = [...some.filter((row) => walls.has(house(row))), ...some.filter((row) => !walls.has(house(row)))]; // the first ones choose first
    wallsOf(order, lib).forEach((wall, i) => { const name = house(order[i] ?? 0); if (!walls.has(name)) walls.set(name, wall); });
  }
  return rows.map((row) => walls.get(house(row)) ?? 0);
}

const styles = StyleSheet.create({
  end: { paddingBottom: 2 * PAD },
  check: { alignSelf: "flex-start", marginTop: PAD },
  /** It stays where it is while the page goes up in front of it */
  sky: { position: "absolute", top: 0, left: 0, right: 0, height: 420 },
  bar: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: PAD, paddingVertical: 8 },
  box: { flex: 1, minHeight: TARGET, flexDirection: "row", alignItems: "center", gap: 8, marginLeft: 4, paddingHorizontal: 14, paddingVertical: 4, borderWidth: 1, borderRadius: TARGET / 2 },
  words: { flexShrink: 1, fontSize: 16, lineHeight: 21 },
  news: { paddingHorizontal: PAD, paddingBottom: 12, gap: 8 },
  notice: { padding: 12, borderRadius: BIG, borderWidth: 1 },
  noticeTitle: { fontWeight: "700" },
  voice: { paddingHorizontal: PAD, paddingTop: 12, paddingBottom: 4 },
  title: { minHeight: TARGET, flexDirection: "row", alignItems: "center", paddingLeft: PAD, marginTop: 14 },
  titleWords: { flex: 1 },
  examples: { flexDirection: "row", flexWrap: "wrap", gap: GAP, paddingHorizontal: PAD },
  example: { flexDirection: "row", borderRadius: ROUND, overflow: "hidden" },
  named: { flex: 1, justifyContent: "center", paddingHorizontal: 9, paddingVertical: 6 },
  exampleTitle: { fontSize: 15, lineHeight: 19, fontWeight: "600" },
  exampleSinger: { fontSize: 13, lineHeight: 17 },
  /** Above the first card there is room for its reason */
  walls: { gap: BETWEEN, paddingTop: BETWEEN },
  wall: { marginHorizontal: BESIDE, borderRadius: BIG },
  front: { paddingHorizontal: EDGE, paddingBottom: EDGE },
  reason: { alignItems: "flex-start", marginTop: -ABOVE, marginBottom: 7, marginLeft: -4 },
  beside: { flexDirection: "row", gap: EDGE },
  facts: { flex: 1, gap: 4 },
  larger: { fontSize: 16, lineHeight: 21 },
});
