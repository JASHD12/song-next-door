// A shelf whose tiles lead to lists: the decades of a language as doors, singers and films next door as cards. The songs have a shelf of their own, in parts/street.tsx.
import { memo } from "react";
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { NEXT, useStreet } from "../parts/street.tsx";
import { BIG, PAD, PRESSED, useTheme } from "../parts/theme.ts";
import { Tile, type TileProps } from "../parts/tile.tsx";
import { Body, Heading, Quiet } from "../parts/words.tsx";

export interface Place {
  title: string;
  /** Below it, each on a line of its own */
  facts: string[];
  wall: number;
  /** Its picture, without the colour and the size */
  art: Pick<TileProps, "title" | "year" | "id" | "form">;
  /** For the screen reader: where it leads */
  says: string;
  open: () => void;
}

/** The width of a door, of the picture on a card, and of a card: most of the screen, so that a part of the next one shows that the shelf goes on */
const DOOR = 80, PICTURE = 88, CARD = 300, PART = 0.8;

const Door = memo(function Door({ place, width, height }: { place: Place | null; width: number; height: number }) {
  const theme = useTheme();
  if (!place) return <View style={[styles.waiting, { width, height: DOOR * 1.25, backgroundColor: theme.card }]} />;
  const { title, wall, art, says, open } = place;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={says} onPress={open} style={({ pressed }) => [styles.door, { width, minHeight: height, opacity: pressed ? PRESSED : 1 }]}>
      <Tile {...art} wall={wall} size={DOOR} />
      {/* The heading of the row is the language, and this is no heading */}
      <Heading level={2} accessibilityRole="none" style={styles.years}>{title}</Heading>
    </Pressable>
  );
});

const Card = memo(function Card({ place, width, height }: { place: Place | null; width: number; height: number }) {
  const theme = useTheme();
  if (!place) return <View style={[styles.card, { width, minHeight: height, backgroundColor: theme.card }]} />;
  const { title, facts, wall, art, says, open } = place;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={says} onPress={open} style={({ pressed }) => [styles.card, { width, minHeight: height, backgroundColor: theme.card, opacity: pressed ? PRESSED : 1 }]}>
      <Tile {...art} wall={wall} size={PICTURE} />
      <View style={styles.words}>
        <Heading level={2} accessibilityRole="none" style={styles.name}>{title}</Heading>
        {facts.map((fact, i) => (i < facts.length - 1 ? <Body key={fact} style={styles.why}>{fact}</Body> : <Quiet key={fact}>{fact}</Quiet>))}
      </View>
    </Pressable>
  );
});

/** A row that goes on to the right. low: the doors of decades. Otherwise cards. null: they are still on the way, and their room is kept free */
export function Doors({ places, low = false }: { places: Place[] | null; low?: boolean | undefined }) {
  const { width: screen } = useWindowDimensions();
  const { scale } = useStreet();
  const width = low ? Math.ceil(DOOR * Math.min(Math.max(scale, 1), 1.4)) : Math.min(CARD * Math.max(scale, 1), Math.round(screen * PART));
  const height = low ? Math.ceil(DOOR * 1.25 + 6 + 22 * scale) : Math.ceil(PICTURE + 24 + Math.max(0, scale - 1) * 60);
  const One = low ? Door : Card;
  return (
    <FlatList
      horizontal showsHorizontalScrollIndicator={false} scrollEnabled={places !== null} style={{ flexGrow: 0, minHeight: height }} contentContainerStyle={styles.shelf}
      data={places ?? [null, null, null, null]} keyExtractor={(place, i) => place?.title ?? String(i)}
      getItemLayout={(_, index) => ({ index, offset: PAD + index * (width + NEXT), length: width + NEXT })}
      initialNumToRender={4} maxToRenderPerBatch={4} windowSize={3}
      renderItem={({ item }) => <View style={styles.plot}><One place={item} width={width} height={height} /></View>}
    />
  );
}

const styles = StyleSheet.create({
  shelf: { paddingLeft: PAD, paddingRight: PAD - NEXT },
  plot: { flexDirection: "row", paddingRight: NEXT },
  waiting: { borderTopLeftRadius: DOOR / 2, borderTopRightRadius: DOOR / 2 },
  door: { alignItems: "center", gap: 6 },
  years: { fontSize: 18, lineHeight: 22 },
  card: { flexDirection: "row", alignItems: "center", gap: 14, padding: 12, borderRadius: BIG },
  words: { flex: 1, gap: 2 },
  name: { fontSize: 21, lineHeight: 23 },
  why: { fontSize: 14.5, lineHeight: 19 },
});
