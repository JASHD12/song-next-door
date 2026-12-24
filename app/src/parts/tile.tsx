// Where other apps show a cover: the first letter of the title, on the colour of its wall.
import { StyleSheet, Text, View } from "react-native";
import { painted } from "./sign.tsx";
import { ROUND, TARGET, useTheme } from "./theme.ts";

/** The first letter or number: no quote, no dot. Of a Tamil or Hindi syllable its letter, without the signs around it. A title without any gets its first sign */
export const firstLetter = (title: string): string => [...(/[\p{L}\p{N}]/u.exec(title)?.[0].toUpperCase() ?? title.trim())][0] ?? "";

/** A screen reader passes over it: the title stands beside it */
export function Tile({ title, wall, size = TARGET }: { title: string; wall: number; size?: number | undefined }) {
  const theme = useTheme();
  const letter = firstLetter(title);
  return (
    <View aria-hidden style={[styles.tile, { width: size, height: size, backgroundColor: theme.wall(wall) }]}>
      <Text allowFontScaling={false} style={[styles.letter, painted(letter), { fontSize: size * 0.58, color: theme.onWall }]}>{letter}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: ROUND, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  letter: { includeFontPadding: false },
});
