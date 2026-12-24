// Below the wall: the next songs, and "Five more". Their room is there from the start, so that nothing moves when they come.
import type { Ref } from "react";
import { StyleSheet, type TextInstance, View } from "react-native";
import { openSearch } from "../../go.ts";
import { Button } from "../../parts/button.tsx";
import { SongCard } from "../../parts/card.tsx";
import { useOnce } from "../../parts/taps.ts";
import { GAP, PAD, useTheme } from "../../parts/theme.ts";
import { Body, Heading, Quiet } from "../../parts/words.tsx";
import { SONG } from "../../texts.ts";
import type { Street } from "./street.ts";

/** row: the song on the page. heading: "Next songs", where "Five more" leads to. onPlace: how far down the page it stands */
export function NextSongs({ row, street, heading, onPlace }: { row: number; street: Street; heading: Ref<TextInstance>; onPlace: (top: number) => void }) {
  const { cards, dealing, more, real, turn } = street;
  const once = useOnce(); // the next five are often there before the second half of a double tap
  if (!turn) return <Room />;
  return (
    <View onLayout={({ nativeEvent: { layout } }) => onPlace(layout.y)}>
      {/* ref goes on to the Text of the heading, which is all that a heading is */}
      <Heading level={2} style={styles.heading} {...{ ref: heading }}>{SONG.next}</Heading>
      <View style={styles.cards}>
        {/* turn: a song that was on a card before begins afresh, without its old vote */}
        {cards.map(({ key, card, place, wall }) => <SongCard key={`${turn} ${key}`} row={card.row} from={row} card={card} place={place} wall={wall} real={real} />)}
      </View>
      {cards.length ? (
        <View style={styles.more}>
          <Button kind="yellow" label={SONG.fiveMore} busy={dealing} onPress={() => once("more", more)} />
          <Quiet style={styles.middle}>{SONG.change}</Quiet>
        </View>
      ) : (
        <WayOn words={SONG.none} />
      )}
    </View>
  );
}

/** Five empty places, about as high as the cards */
export function Room() {
  const theme = useTheme();
  return (
    <View>
      <Heading level={2} style={styles.heading}>{SONG.next}</Heading>
      <View style={styles.cards}>
        {[0, 1, 2, 3, 4].map((place) => (
          <View key={place} style={[styles.empty, { backgroundColor: theme.soft }]}>{place === 0 && <Quiet accessibilityLiveRegion="polite">{SONG.loadingNext}</Quiet>}</View>
        ))}
      </View>
    </View>
  );
}

/** Where a page ends, its reason, and a way on */
export function WayOn({ words }: { words: string }) {
  return (
    <View style={styles.way}>
      <Body accessibilityLiveRegion="polite">{words}</Body>
      <Button label={SONG.another} icon="search" onPress={openSearch} />
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { paddingHorizontal: PAD, paddingTop: 22, paddingBottom: 10 },
  cards: { gap: GAP },
  empty: { minHeight: 224, padding: PAD },
  more: { padding: PAD, gap: 10 },
  middle: { textAlign: "center" },
  way: { paddingHorizontal: PAD, paddingVertical: 22, gap: 16, alignItems: "flex-start" },
});
