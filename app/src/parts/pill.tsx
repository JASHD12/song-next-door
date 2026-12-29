// The reason for a song. It lies on the upper edge of its card, where a line joins the card with the song before it.
import { StyleSheet, Text, View } from "react-native";
import { BIG, GROW, useTheme } from "./theme.ts";

/** From the edge of the screen to a card, and from the edge of a card to what stands on it */
export const BESIDE = 8, EDGE = 12;
/** Between two cards */
export const BETWEEN = 18;
/** So much of the reason lies above the card */
export const ABOVE = 13;

/** answer: in smaller letters, for what comes of a vote */
export function Pill({ text, rim, wall, answer = false }: { text: string; rim: string; wall: number; answer?: boolean | undefined }) {
  const theme = useTheme();
  return (
    <View style={[styles.pill, { borderColor: rim, backgroundColor: theme.page }]}>
      <Text maxFontSizeMultiplier={GROW} style={[answer ? styles.answer : styles.reason, { color: theme.tint(wall) }]}>{text}</Text>
    </View>
  );
}

/** The line from the card above, or from the heading */
export const Join = ({ rim }: { rim: string }) => <View style={[styles.join, { backgroundColor: rim }]} />;

const styles = StyleSheet.create({
  pill: { maxWidth: "100%", borderWidth: 1, borderRadius: BIG, paddingHorizontal: 11, paddingVertical: 3 },
  reason: { fontSize: 14.5, lineHeight: 19, fontWeight: "600" },
  answer: { fontSize: 13, lineHeight: 16, fontWeight: "600" },
  join: { position: "absolute", left: 24, top: -BETWEEN, width: 2, height: BETWEEN },
});
