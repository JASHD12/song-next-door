// "Mixes for you": a shelf of large walls, one for each mix, with three doors and its name painted below them. Home shows it after "Next after …".
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import { openMix } from "../go.ts";
import { Sign } from "../parts/sign.tsx";
import { Loading, useStreet } from "../parts/street.tsx";
import { BIG, PAD, PRESSED, useTheme, wallOf } from "../parts/theme.ts";
import { Tile } from "../parts/tile.tsx";
import { Body, Heading } from "../parts/words.tsx";
import { COLOURS, MIX_LIKES, type Mix } from "../shared.ts";
import { MIXES } from "../texts.ts";
import { useMixes } from "./today.ts";

/** Room for the doors, the name, two lines of words, and the edges. DOOR: how wide the one in the middle is */
const DOOR = 56, TITLE = 62, LINE = 21, EDGE = 16;
/** So wide that a part of the next house is in sight, which shows that the street goes on */
const PART = 0.76, MOST = 320;

/** A mix has the same wall on its house and on its page */
export const colourOf = (number: number): number => (Math.max(1, number) - 1) % COLOURS;

/** Nothing at all with fewer than five likes: a mix of one or two songs would be none */
export function MixShelf() {
  const { songs } = useApp();
  useWatch(songs);
  const { likes, today } = useMixes();
  if (!today && (likes ?? 0) < MIX_LIKES) return null;
  return <Mixes title={MIXES.title} mixes={today?.mixes} />;
}

/** The houses and their heading. undefined: the mixes are on their way, and their room is kept */
export function Mixes({ title, mixes }: { title: string; mixes: Mix[] | undefined }) {
  if (mixes?.length === 0) return null;
  return (
    <View>
      <Heading level={2} style={styles.title}>{title}</Heading>
      {mixes ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.street}>
          {mixes.map((mix) => <House key={mix.number} mix={mix} />)}
        </ScrollView>
      ) : <Loading><View style={[styles.street, styles.waiting]}><House /><House /></View></Loading>}
    </View>
  );
}

/** Without a mix it is empty: its mix is still on the way */
function House({ mix }: { mix?: Mix | undefined }) {
  const theme = useTheme();
  const { width, scale } = useStreet();
  const size = { width: Math.min(MOST, Math.round(width * PART)), minHeight: Math.ceil(2 * EDGE + DOOR * 1.25 + 10 + TITLE + 6 + 2 * LINE * scale) };
  if (!mix) return <View style={[styles.house, size, { backgroundColor: theme.card }]} />;
  const { number, title, from, own } = mix;
  const wall = colourOf(number);
  const room = size.width - 2 * EDGE;
  const behind = own.length ? MIXES.from(from.length) : MIXES.fresh; // only "Something new" has none of the listener's own songs in it
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${title}, ${behind}`} onPress={() => openMix(number)}
      style={({ pressed }) => [styles.house, size, wallOf(theme, wall), pressed && { opacity: PRESSED }]}
    >
      <View style={styles.doors}>
        {/* Three of the other colours, or a door would be lost on its own wall */}
        {[2, 3, 4].map((other, i) => <Tile key={other} title="" wall={(wall + other) % COLOURS} year={i === 1 ? 0 : 1950 + 10 * ((2 * number + i) % 8)} size={i === 1 ? DOOR : DOOR * 0.8} form="arch" />)}
      </View>
      <View style={styles.words}>
        <Sign title={title} width={room} room={TITLE / room} colour={theme.onWall} />
        <Body style={{ color: theme.onWall }}>{behind}</Body>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { paddingHorizontal: PAD, paddingTop: 28, paddingBottom: 12 },
  street: { gap: 12, paddingHorizontal: PAD },
  waiting: { flexDirection: "row", overflow: "hidden" },
  house: { padding: EDGE, gap: 10, justifyContent: "space-between", borderRadius: BIG },
  doors: { flexDirection: "row", alignItems: "flex-end", gap: 4 },
  words: { gap: 6 },
});
