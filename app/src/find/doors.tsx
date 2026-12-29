// A street whose houses lead to lists: the decades of a language, singers next door. The songs have a street of their own, in parts/street.tsx,
// and both look the same.
import { memo, useMemo } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { Door } from "../parts/door.tsx";
import { Sign } from "../parts/sign.tsx";
import { useStreet, widthOf } from "../parts/street.tsx";
import { GAP, PAD, useTheme } from "../parts/theme.ts";
import { Quiet } from "../parts/words.tsx";

export interface Place {
  /** Painted on the wall */
  title: string;
  /** Below it, each on a line of its own */
  facts: string[];
  wall: number;
  /** For the screen reader: where it leads */
  says: string;
  open: () => void;
}

/** The edges, the room for a title, and the door. low: for short titles, and one line of facts */
const TOP = 12, RIGHT = 12, ROOM = 58, LOW = 34;
/** Wide enough for "1990s" in large letters and a name beside the door. Two and a part of the third are in sight on a small phone, which shows that the street goes on */
const NARROW = 136;

const House = memo(function House({ place, width, height, room }: { place: Place | null; width: number; height: number; room: number }) {
  const theme = useTheme();
  if (!place) return <View style={[styles.house, { width, minHeight: height, backgroundColor: theme.soft }]} />;
  const { title, facts, wall, says, open } = place;
  const inner = width - PAD - RIGHT;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={says} onPress={open}
      style={({ pressed }) => [styles.house, { width, minHeight: height, backgroundColor: pressed ? theme.foot(wall) : theme.wall(wall) }]}
    >
      <Sign title={title} width={inner} room={room / inner} colour={theme.onWall} />
      <View style={styles.ground}>
        <View style={styles.facts}>{facts.map((fact) => <Quiet key={fact} style={{ color: theme.onWall }}>{fact}</Quiet>)}</View>
        <Door frame={theme.onWall} wings={theme.foot(wall)} width={room === LOW ? 28 : 40} />
      </View>
    </Pressable>
  );
});

/** A row that goes on to the right. Only the houses near the screen are drawn. null: they are still on the way, and their room is kept free */
export function Doors({ places, low = false }: { places: Place[] | null; low?: boolean | undefined }) {
  const { width: screen, scale, height: full } = useStreet();
  const [height, room] = low ? [Math.ceil(TOP + LOW + 8 + Math.max(42, 19 * scale + 10)), LOW] : [full, ROOM];
  const plots = useMemo(() => {
    let start = 0;
    return (places ?? [null, null, null]).map((place) => {
      const width = low || !place ? Math.ceil(NARROW * Math.min(scale, 1.4)) : widthOf(place.facts, scale, screen);
      const plot = { place, width, start };
      start += width + GAP;
      return plot;
    });
  }, [places, low, scale, screen]);
  return (
    <FlatList
      horizontal showsHorizontalScrollIndicator={false} scrollEnabled={places !== null} style={{ flexGrow: 0, minHeight: height }}
      data={plots} keyExtractor={({ place }, i) => place?.title ?? String(i)}
      getItemLayout={(_, index) => ({ index, offset: plots[index]?.start ?? 0, length: (plots[index]?.width ?? 0) + GAP })}
      initialNumToRender={4} maxToRenderPerBatch={4} windowSize={3}
      renderItem={({ item: { place, width } }) => <View style={styles.plot}><House place={place} width={width} height={height} room={room} /></View>}
    />
  );
}

const styles = StyleSheet.create({
  house: { paddingTop: TOP, paddingLeft: PAD, paddingRight: RIGHT, gap: 8, justifyContent: "space-between" },
  ground: { flex: 1, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 8 },
  facts: { flex: 1, paddingBottom: 10 },
  plot: { flexDirection: "row", paddingRight: GAP },
});
