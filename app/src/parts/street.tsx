// Houses side by side: a title painted on a wall, film and singer below it, and a door. Home is made of such streets.
// Their height is the same before and after the songs are open, so that nothing jumps. Names are never cut: long ones make their house wider.
import { memo, useMemo } from "react";
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import type { From, Key } from "../contracts.ts";
import { openSong } from "../go.ts";
import { WORDS } from "../texts.ts";
import { Door } from "./door.tsx";
import { Sign } from "./sign.tsx";
import { GAP, GROW, PAD, useTheme } from "./theme.ts";
import { Quiet } from "./words.tsx";

export interface House { key: Key; title: string; /** Below the title, each on a line of its own: film and main singer */ facts: string[]; wall: number }

/** The room for a title and for so many lines of facts, the edges, and the height of a line at the usual size of text */
const TITLE = 58, LINES = 3, TOP = 12, RIGHT = 12, FOOT = 10, LINE = 19;
const DOOR = 40;
/** A letter of the phone's own font is about so wide, at the usual size. Rather too much: then a house gets too wide, and not too narrow */
const LETTER = 7.8;
/** The narrowest house. Two of them and a part of the third are in sight on a small phone, which shows that the street goes on */
const LEAST = 160;

/** The measures of the screen, and how high a street is. scale: the size of text that the phone is set to */
export function useStreet(): { width: number; scale: number; height: number } {
  const { width, fontScale } = useWindowDimensions();
  const scale = Math.min(fontScale, GROW);
  return { width, scale, height: Math.ceil(TOP + TITLE + 10 + Math.max(DOOR * 1.5, LINES * LINE * scale + FOOT)) };
}

/** On how many lines of so many letters a text stands */
export function linesOf(text: string, letters: number): number {
  let [lines, used] = [1, 0];
  for (const { length } of text.split(" ")) {
    if (used && used + 1 + length > letters) [lines, used] = [lines + 1, 0];
    lines += Math.ceil(length / letters) - 1; // a word that is longer than a line goes on in the next one
    used += (used ? 1 : 0) + (length % letters || Math.min(length, letters));
  }
  return lines;
}

/** So wide that all facts fit beside the door */
export function widthOf(facts: string[], scale: number, screen: number): number {
  const most = Math.max(LEAST, screen - 2 * PAD);
  const fits = (width: number) => {
    const letters = Math.floor((width - PAD - RIGHT - DOOR - 8) / (LETTER * scale));
    return letters > 3 && facts.reduce((sum, fact) => sum + linesOf(fact, letters), 0) <= LINES && facts.every((fact) => fact.split(" ").every((word) => word.length <= letters));
  };
  for (let width = LEAST; width < most; width += 12) if (fits(width)) return width;
  return most;
}

/** One house. Without a song it is empty: its song is still on the way */
export const HouseFront = memo(function HouseFront({ house, width, height, from, grow = false }: { house: House | null; width: number; height: number; from: From; grow?: boolean | undefined }) {
  const theme = useTheme();
  const size = { width, minHeight: height, ...(grow && { flexGrow: 1 }) };
  if (!house) return <View style={[styles.house, size, { backgroundColor: theme.soft }]}><Ground frame={theme.line} wings={theme.soft} /></View>;
  const { key, title, facts, wall } = house;
  const room = width - PAD - RIGHT;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={[title, ...facts].join(", ")} onPress={() => openSong(key, from)}
      style={({ pressed }) => [styles.house, size, { backgroundColor: pressed ? theme.foot(wall) : theme.wall(wall) }]}
    >
      <Sign title={title} width={room} room={TITLE / room} colour={theme.onWall} />
      <Ground frame={theme.onWall} wings={theme.foot(wall)} facts={facts} />
    </Pressable>
  );
});

/** What stands on the ground: the facts, and the door beside them */
function Ground({ facts = [], frame, wings }: { facts?: string[] | undefined; frame: string; wings: string }) {
  const { onWall } = useTheme();
  return (
    <View style={styles.ground}>
      <View style={styles.facts}>{facts.map((fact) => <Quiet key={fact} style={{ color: onWall }}>{fact}</Quiet>)}</View>
      <Door frame={frame} wings={wings} width={DOOR} />
    </View>
  );
}

/** "Loading songs…", where the songs will be. For a screen reader it is all that there is */
export function Loading({ children }: { children: React.ReactNode }) {
  return (
    <View accessible accessibilityLabel={WORDS.loading}>
      {children}
      <Quiet style={styles.loading}>{WORDS.loading}</Quiet>
    </View>
  );
}

/** A street that goes on to the right. Only the houses near the screen are drawn. null: the songs are still on the way */
export function Street({ houses, from }: { houses: House[] | null; from: From }) {
  const { width: screen, scale, height } = useStreet();
  const plots = useMemo(() => {
    let start = 0;
    return (houses ?? []).map(({ facts }) => {
      const width = widthOf(facts, scale, screen);
      const plot = { width, start };
      start += width + GAP;
      return plot;
    });
  }, [houses, scale, screen]);
  if (!houses) return <Loading><View style={styles.waiting}>{[0, 1, 2, 3, 4, 5].map((n) => <HouseFront key={n} house={null} width={LEAST} height={height} from={from} />)}</View></Loading>;
  return (
    <FlatList
      horizontal showsHorizontalScrollIndicator={false} style={{ minHeight: height }}
      data={houses} keyExtractor={({ key }) => key}
      getItemLayout={(_, index) => ({ index, offset: plots[index]?.start ?? 0, length: (plots[index]?.width ?? 0) + GAP })}
      initialNumToRender={3} maxToRenderPerBatch={4} windowSize={3}
      renderItem={({ item, index }) => <View style={styles.plot}><HouseFront house={item} width={plots[index]?.width ?? LEAST} height={height} from={from} /></View>}
    />
  );
}

const styles = StyleSheet.create({
  house: { paddingTop: TOP, paddingLeft: PAD, paddingRight: RIGHT, gap: 10, justifyContent: "space-between" },
  ground: { flex: 1, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 8 },
  facts: { flex: 1, paddingBottom: FOOT },
  plot: { flexDirection: "row", paddingRight: GAP },
  waiting: { flexDirection: "row", gap: GAP, overflow: "hidden" },
  loading: { position: "absolute", left: PAD, top: TOP },
});
