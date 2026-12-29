// Songs side by side, on a shelf that goes on to the right: a tile, and below it the title, film and singer. Home is made of such shelves.
// Their height is the same before and after the songs are open, so that nothing jumps. Names are never cut: long ones make their place wider.
import { memo, useMemo } from "react";
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import type { From, Key } from "../contracts.ts";
import { openSong } from "../go.ts";
import { WORDS } from "../texts.ts";
import { GROW, PAD, PRESSED, ROUND, useTheme } from "./theme.ts";
import { artOf, Tile } from "./tile.tsx";
import { Body, Quiet } from "./words.tsx";

export interface House { key: Key; title: string; /** 0: unknown */ year: number; /** Below the title, each on a line of its own: film and main singer */ facts: string[]; wall: number }

/** The side of a tile. Two of them and a part of the third are in sight on a small phone, which shows that the shelf goes on */
const TILE = 132;
/** Between two songs, and between a tile and its words */
export const NEXT = 12;
const BELOW = 8;
/** Room for so many lines of words, and the height of one at the usual size of text. The title has two of them at most */
const LINES = 4, TITLE = 2, LINE = 20;
/** A letter of the phone's own font is about so wide, at the usual size. Rather too much: then a place gets too wide, and not too narrow */
const [BOLD, LETTER] = [8.6, 7.6];

/** The measures of the screen, and how high a shelf is. scale: the size of text that the phone is set to */
export function useStreet(): { width: number; scale: number; height: number } {
  const { width, fontScale } = useWindowDimensions();
  const scale = Math.min(fontScale, GROW);
  return { width, scale, height: Math.ceil(TILE + BELOW + LINES * LINE * scale) };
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

/** So wide that the title and all facts have room below the tile, and no word breaks */
export function widthOf({ title, facts }: Pick<House, "title" | "facts">, scale: number, screen: number): number {
  const most = Math.max(TILE, screen - 2 * PAD);
  const whole = (text: string, letters: number) => text.split(" ").every((word) => word.length <= letters);
  const fits = (width: number) => {
    const [bold, plain] = [Math.floor(width / (BOLD * scale)), Math.floor(width / (LETTER * scale))];
    const first = linesOf(title, bold);
    return first <= TITLE && whole(title, bold) && facts.reduce((sum, fact) => sum + linesOf(fact, plain), first) <= LINES && facts.every((fact) => whole(fact, plain));
  };
  for (let width = TILE; width < most; width += 12) if (fits(width)) return width;
  return most;
}

/** One song of a shelf. Without a song it is empty: its song is still on the way */
const Front = memo(function Front({ house, width, height, from }: { house: House | null; width: number; height: number; from: From }) {
  const theme = useTheme();
  if (!house) return <View style={{ width, minHeight: height }}><View style={[styles.empty, { backgroundColor: theme.card }]} /></View>;
  const { key, title, facts, wall } = house;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={[title, ...facts].join(", ")} onPress={() => openSong(key, from)} style={({ pressed }) => ({ width, minHeight: height, opacity: pressed ? PRESSED : 1 })}>
      <Tile {...artOf(house)} wall={wall} size={TILE} />
      <Body style={styles.title}>{title}</Body>
      {facts.map((fact) => <Quiet key={fact}>{fact}</Quiet>)}
    </Pressable>
  );
});

/** "Loading songs…", where the songs will be. For a screen reader it is all that there is */
export function Loading({ children }: { children: React.ReactNode }) {
  return (
    <View accessible accessibilityLabel={WORDS.loading}>
      {children}
      <Quiet style={styles.loading}>{WORDS.loading}</Quiet>
    </View>
  );
}

/** A shelf that goes on to the right. Only the songs near the screen are drawn. null: the songs are still on the way */
export function Street({ houses, from }: { houses: House[] | null; from: From }) {
  const { width: screen, scale, height } = useStreet();
  const plots = useMemo(() => {
    let start = PAD;
    return (houses ?? []).map((house) => {
      const width = widthOf(house, scale, screen);
      const plot = { width, start };
      start += width + NEXT;
      return plot;
    });
  }, [houses, scale, screen]);
  if (!houses) return <Loading><View style={styles.waiting}>{[0, 1, 2, 3, 4, 5].map((n) => <Front key={n} house={null} width={TILE} height={height} from={from} />)}</View></Loading>;
  return (
    <FlatList
      horizontal showsHorizontalScrollIndicator={false} style={{ minHeight: height }} contentContainerStyle={styles.shelf}
      data={houses} keyExtractor={({ key }) => key}
      getItemLayout={(_, index) => ({ index, offset: plots[index]?.start ?? 0, length: (plots[index]?.width ?? 0) + NEXT })}
      initialNumToRender={3} maxToRenderPerBatch={4} windowSize={3}
      renderItem={({ item, index }) => <View style={styles.plot}><Front house={item} width={plots[index]?.width ?? TILE} height={height} from={from} /></View>}
    />
  );
}

const styles = StyleSheet.create({
  empty: { width: TILE, height: TILE, borderRadius: ROUND },
  title: { marginTop: BELOW, fontSize: 15.5, lineHeight: LINE, fontWeight: "600" },
  /** The last one has the room of the edge of the screen behind it */
  shelf: { paddingLeft: PAD, paddingRight: PAD - NEXT },
  plot: { flexDirection: "row", paddingRight: NEXT },
  waiting: { flexDirection: "row", gap: NEXT, paddingLeft: PAD, overflow: "hidden" },
  loading: { position: "absolute", left: PAD + 12, top: 12 },
});
