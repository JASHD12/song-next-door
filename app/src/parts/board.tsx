// The head of a list: its picture, its name in painted letters and what there is to say about it. Its colour comes from the bar above, and fades into the page.
import type { ReactNode } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { Sign } from "./sign.tsx";
import { headOf, PAD, useTheme } from "./theme.ts";
import { Heading } from "./words.tsx";

/** How wide the picture is, and how high the name may be, as a part of the width that is left beside it */
const PICTURE = 104, ROOM = 0.42;
const BESIDE = 16;
/** A painted name does not grow with the phone's text, and a very long one would be too small to read. Beyond so many letters it is plain text */
const PAINTED = 60;

/** picture: gives a <Tile> of the size that it gets. children: the facts. foot: the buttons, over the whole width */
export function Board({ title, wall, picture, children, foot }: { title: string; wall: number; picture?: ((size: number) => ReactNode) | undefined; children?: ReactNode; foot?: ReactNode }) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const size = width < 340 ? 80 : PICTURE;
  return (
    <View style={[styles.board, headOf(theme, wall)]}>
      <View style={styles.front}>
        {picture?.(size)}
        <View style={styles.words}>
          {title.length <= PAINTED ? <Sign title={title} room={ROOM} colour={theme.onWall} about={width - 2 * PAD - (picture ? size + BESIDE : 0)} /> : <Heading level={2} style={{ color: theme.onWall }}>{title}</Heading>}
          {children}
        </View>
      </View>
      {foot}
    </View>
  );
}

const styles = StyleSheet.create({
  board: { paddingHorizontal: PAD, paddingTop: 4, paddingBottom: PAD, gap: 14 },
  front: { flexDirection: "row", alignItems: "center", gap: BESIDE },
  words: { flex: 1, gap: 6 },
});
