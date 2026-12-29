// "Mixes for you": a street of large houses, one for each mix, with its name painted on the wall. Home shows it after "Next after …".
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import { openMix } from "../go.ts";
import { Door } from "../parts/door.tsx";
import { Sign } from "../parts/sign.tsx";
import { Loading, useStreet } from "../parts/street.tsx";
import { GAP, PAD, TARGET, useTheme } from "../parts/theme.ts";
import { Body, Heading } from "../parts/words.tsx";
import { COLOURS, MIX_LIKES, type Mix } from "../shared.ts";
import { MIXES } from "../texts.ts";
import { useMixes } from "./today.ts";

/** Room for the name, the edges, two lines of words, and the door */
const TITLE = 100, TOP = 14, FOOT = 12, LINE = 22, DOOR = 48;
/** So wide that a part of the next house is in sight, which shows that the street goes on */
const PART = 0.76, MOST = 320;

/** A mix has the same wall on its house and on its page */
export const wallOf = (number: number): number => (Math.max(1, number) - 1) % COLOURS;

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
  const size = { width: Math.min(MOST, Math.round(width * PART)), minHeight: Math.ceil(TOP + TITLE + 10 + Math.max(1.5 * DOOR, 2 * LINE * scale + FOOT)) };
  if (!mix) return <View style={[size, { backgroundColor: theme.soft }]} />;
  const { number, title, from, own } = mix;
  const wall = wallOf(number);
  const room = size.width - 2 * PAD;
  const behind = own.length ? MIXES.from(from.length) : MIXES.fresh; // only "Something new" has none of the listener's own songs in it
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${title}, ${behind}`} onPress={() => openMix(number)}
      style={({ pressed }) => [styles.house, size, { backgroundColor: pressed ? theme.foot(wall) : theme.wall(wall) }]}
    >
      <Sign title={title} width={room} room={TITLE / room} colour={theme.onWall} />
      <View style={styles.ground}>
        <Body style={[styles.words, { color: theme.onWall }]}>{behind}</Body>
        <Door frame={theme.onWall} wings={theme.foot(wall)} width={DOOR} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { minHeight: TARGET, paddingHorizontal: PAD, paddingTop: 11, marginTop: 8 },
  street: { gap: GAP },
  waiting: { flexDirection: "row", overflow: "hidden" },
  house: { paddingTop: TOP, paddingHorizontal: PAD, gap: 10, justifyContent: "space-between" },
  ground: { flex: 1, flexDirection: "row", alignItems: "flex-end", gap: 12 },
  words: { flex: 1, paddingBottom: FOOT },
});
