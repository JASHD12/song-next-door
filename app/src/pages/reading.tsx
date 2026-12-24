// Pages to read: About and Privacy. Headings, texts, and lists with a little door before each point, as on the website's plain pages.
import { Linking, StyleSheet, useWindowDimensions, View } from "react-native";
import { Button } from "../parts/button.tsx";
import { GROW, PAD, useTheme } from "../parts/theme.ts";
import { Body, Heading } from "../parts/words.tsx";
import type { Part } from "../privacy-text.ts";
import { CONTACT } from "../settings.ts";
import { SETTINGS } from "../texts.ts";

/** One part under another. A part without a title is only its texts */
export function Reading({ parts }: { parts: Part[] }) {
  return parts.map(({ title, text }) => (
    <View key={title} style={[styles.part, title !== "" && styles.titled]}>
      {title !== "" && <Heading level={2}>{title}</Heading>}
      {text.map((piece) => (typeof piece === "string" ? <Body key={piece} style={styles.words}>{piece}</Body> : <Points key={piece[0]} points={piece} />))}
    </View>
  ));
}

function Points({ points }: { points: string[] }) {
  const { yellow } = useTheme();
  const { fontScale } = useWindowDimensions();
  const size = 11 * Math.min(Math.max(fontScale, 1), GROW); // the door is as high as the letters beside it
  const door = { width: size, height: size * 1.4, marginTop: size * 0.4, borderTopLeftRadius: size / 2, borderTopRightRadius: size / 2, backgroundColor: yellow };
  return (
    <View style={styles.points}>
      {points.map((point) => (
        <View key={point} style={styles.point}>
          <View style={door} />
          <Body style={[styles.words, styles.said]}>{point}</Body>
        </View>
      ))}
    </View>
  );
}

/** A page of the web, or a mail, in the app that the phone has for it. Whoever has none stays where they are */
export const openAddress = (address: string): void => { Linking.openURL(address).catch(() => { /* no app for it */ }); };

/** The public page, or the mailbox, where people reach us */
export const Contact = () => (
  <Button label={SETTINGS.contact} hint={SETTINGS.contactHint} icon="go" onPress={() => openAddress(CONTACT.startsWith("https://") ? CONTACT : `mailto:${CONTACT}`)} />
);

const styles = StyleSheet.create({
  part: { gap: 10, paddingHorizontal: PAD, maxWidth: 704 },
  titled: { marginTop: 28 },
  words: { lineHeight: 24 },
  points: { gap: 8 },
  point: { flexDirection: "row", gap: 10 },
  said: { flex: 1 },
});
