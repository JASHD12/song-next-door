// What About, Privacy, Licences and Settings are made of: texts to read, and lines that lead on.
import { Linking, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { Icon } from "../parts/icon.tsx";
import { GROW, PAD, TARGET, useTheme } from "../parts/theme.ts";
import { Body, Heading, Quiet } from "../parts/words.tsx";
import type { Part } from "../privacy-text.ts";

/** One part under another. A part without a title is only its texts */
export function Reading({ parts }: { parts: Part[] }) {
  return parts.map(({ title, text }) => (
    <View key={title} style={[styles.part, title !== "" && styles.titled]}>
      {title !== "" && <Heading level={2}>{title}</Heading>}
      {text.map((piece) => (typeof piece === "string" ? <Body key={piece} style={styles.words}>{piece}</Body> : <Points key={piece[0]} points={piece} />))}
    </View>
  ));
}

/** With a little yellow door before each point, as on the website's plain pages */
function Points({ points }: { points: string[] }) {
  const { yellow } = useTheme();
  const { fontScale } = useWindowDimensions();
  const size = 11 * Math.min(Math.max(fontScale, 1), GROW); // the door grows with the letters beside it
  const door = { width: size, height: size * 1.4, marginTop: size * 0.4, borderTopLeftRadius: size / 2, borderTopRightRadius: size / 2, backgroundColor: yellow };
  return (
    <View style={styles.points}>
      {points.map((point) => (
        <View key={point} style={styles.point}>
          <View style={door} />
          <Body style={[styles.words, styles.rest]}>{point}</Body>
        </View>
      ))}
    </View>
  );
}

/** A line that leads somewhere. All of it can be tapped. hint: for the screen reader, if the words do not say what happens */
export function Line({ title, under = "", hint, onPress }: { title: string; under?: string | undefined; hint?: string | undefined; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={under ? `${title}, ${under}` : title} accessibilityHint={hint} onPress={onPress}
      style={({ pressed }) => [styles.line, { borderColor: theme.line, backgroundColor: pressed ? theme.soft : theme.page }]}
    >
      <View style={styles.rest}>
        <Body>{title}</Body>
        {under !== "" && <Quiet>{under}</Quiet>}
      </View>
      <Icon name="go" size={20} colour={theme.quiet} />
    </Pressable>
  );
}

/** Opens a page of the web in the browser. Whoever has none stays where they are */
export const openAddress = (address: string): void => { Linking.openURL(address).catch(() => { /* no app for it */ }); };

const styles = StyleSheet.create({
  part: { gap: 10, paddingHorizontal: PAD, maxWidth: 704 },
  titled: { marginTop: 28 },
  words: { lineHeight: 24 },
  points: { gap: 8 },
  point: { flexDirection: "row", gap: 10 },
  rest: { flex: 1 },
  line: { minHeight: TARGET + 8, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: PAD, paddingVertical: 8, borderTopWidth: 1 },
});
