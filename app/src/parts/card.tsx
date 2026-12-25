// A whole card of the song page: on its upper edge the reason, then a song that could come next, what there is to hear, and at its foot the votes.
// What happens at a tap is section 7.2 of HANDOVER-APP.md, line by line. Cards 2 to 5 look alike in every way, because the report compares how people like them.
import { useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import { Cover, Listen, OpenFull } from "../apple/parts.tsx";
import type { Songs, Vote } from "../contracts.ts";
import { openSong } from "../go.ts";
import { answer, type Card, factsOf, nextFacts, reasonText } from "../shared.ts";
import { PANELS, WORDS } from "../texts.ts";
import { Button } from "./button.tsx";
import { ABOVE, BESIDE, EDGE, Join, Pill } from "./pill.tsx";
import { inRow } from "./row.tsx";
import { ROOM, Sign } from "./sign.tsx";
import { BIG, GAP, GROW, mix, PRESSED, useGrow, useTheme, wallOf } from "./theme.ts";
import { artOf, Tile } from "./tile.tsx";

export interface SongCardProps {
  /** The card's song */
  row: number;
  /** The song on the page */
  from: number;
  card: Card;
  /** 1 to 5, as it was dealt. The first one is larger */
  place: number;
  wall: number;
  /** Dealt.real. false: its votes are not sent */
  real: boolean;
}

/** Name it with a key that changes with every deal: a song that was on a card before begins afresh, without its old vote */
export function SongCard(props: SongCardProps) {
  const { songs } = useApp();
  return songs.lib && <Wall key={songs.keyOf(props.row)} {...props} />;
}

/** The first card is larger. cover: its picture, words: its facts */
const LARGE = { room: ROOM.next, cover: 92, words: { fontSize: 16, lineHeight: 21 } } as const;
const SMALL = { room: ROOM.small, cover: 88, words: { fontSize: 14.5, lineHeight: 19 } } as const;
/** All words of a card. They belong to the card as it was dealt: a newer list numbers its songs in another way */
function wordsOf(songs: Songs, card: Card, from: number) {
  const { lib } = songs;
  if (!lib) return null;
  const facts = factsOf(lib, card.row);
  const reason = reasonText(lib, card);
  const named = nextFacts(facts, factsOf(lib, from), reason);
  return { song: songs.kept(card.row), facts: facts.explicit ? [...named, WORDS.explicit] : named, reason, liked: answer("liked", facts), skipped: answer("skipped", facts) };
}

function Wall({ from, card, place, wall, real }: SongCardProps) {
  const { clips, songs, switches, visit, votes } = useApp();
  useWatch(clips, switches);
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const grow = useGrow();
  const words = useMemo(() => wordsOf(songs, card, from), [card]);
  const [mark, setMark] = useState<"liked" | "skipped" | null>(null);
  /** A second tap may come before the first one is drawn */
  const voted = useRef(false);
  /** Apple's room is there before Apple answers. Then it stays, so that nothing moves if Apple has nothing for this song */
  const room = useRef(false);
  const [height, setHeight] = useState(0);
  if (!words) return null;

  if (switches.clips) room.current = true;
  const { song, facts, reason } = words;
  const { title } = song;
  const large = place === 1;
  const size = large ? LARGE : SMALL;
  const id = Number(song.key.slice(2));
  const says = mark ? words[mark] : reason;
  const faded = mark === "skipped";

  const send = (kind: Vote["kind"]) => {
    const to = songs.rowOf(song.key);
    if (real && to !== undefined) votes.send({ kind, from, to, card: place, src: card.src, real });
  };
  const vote = (as: "liked" | "skipped") => {
    const row = songs.rowOf(song.key);
    if (voted.current || row === undefined) return;
    voted.current = true;
    setMark(as);
    visit[as](row); // the visit tells the store
    send(as === "liked" ? "like" : "skip");
    AccessibilityInfo.announceForAccessibility(`${WORDS[as]}. ${words[as]}`);
  };
  /** So wide that nothing moves when "Like" becomes "Liked". With large letters, what does not fit goes below */
  const wide = (points: number) => ({ flexGrow: 1, flexBasis: points * grow });

  const rim = large ? theme.glow(wall) : theme.rim(wall);
  return (
    <View style={[styles.card, faded ? { backgroundColor: mix(theme.wall(wall), theme.page, 0.45) } : wallOf(theme, wall)]}>
      <Join rim={rim} />
      <Pressable
        accessibilityRole="button" accessibilityLabel={[title, ...facts, says].join(", ")} accessibilityHint={PANELS.opens} onPress={() => openSong(song.key, "card")}
        style={({ pressed }) => [styles.front, pressed && { opacity: PRESSED }]}
      >
        <Reason now={mark ?? "reason"} texts={{ reason, liked: words.liked, skipped: words.skipped }} rim={rim} wall={wall} />
        <View style={styles.beside}>
          <View style={faded && styles.pale}>{clips.track(id) ? <Cover id={id} title={title} size={size.cover} /> : <Tile {...artOf(song)} wall={wall} size={size.cover} />}</View>
          <View style={[styles.words, faded && styles.paler]}>
            <Sign title={title} room={size.room} colour={theme.onWall} about={width - 2 * (BESIDE + EDGE) - size.cover - EDGE} />
            {facts.length > 0 && <Text maxFontSizeMultiplier={GROW} style={[size.words, { color: theme.onWall }, styles.facts]}>{inRow(facts)}</Text>}
          </View>
        </View>
      </Pressable>
      {room.current && (
        <View onLayout={({ nativeEvent: { layout } }) => setHeight((before) => Math.max(before, layout.height))} style={[styles.listen, { minHeight: height }]}>
          <Listen id={id} title={title} wall={wall} strong={large} onClip={() => send("clip")} onBadge={() => send("open")} />
        </View>
      )}
      <View style={styles.foot}>
        <Button
          kind="wall" wall={wall} icon={mark === "liked" ? "heart-full" : "heart"} label={mark === "liked" ? WORDS.liked : WORDS.like} says={mark === "liked" ? PANELS.likedOf(title) : PANELS.likeOf(title)}
          selected={mark === "liked"} disabled={mark !== null} style={wide(87)} onPress={() => vote("liked")}
        />
        <Button
          kind="wall" wall={wall} icon={null} label={mark === "skipped" ? WORDS.skipped : WORDS.skip} says={mark === "skipped" ? PANELS.skippedOf(title) : PANELS.skipOf(title)}
          selected={mark === "skipped"} disabled={mark !== null} style={wide(80)} onPress={() => vote("skipped")}
        />
        <OpenFull song={song} wall={wall} quiet style={wide(106)} onOpen={() => send("open")} />
      </View>
    </View>
  );
}

/**
 * The reason, or after a vote what comes of it, on the line between two cards. All three are always there and only one is seen, so nothing moves after
 * a tap. The reason makes the room. The answers have smaller letters and grow into the gap above; with large letters all three make the room together.
 */
function Reason({ now, texts, rim, wall }: { now: "reason" | "liked" | "skipped"; texts: Record<"reason" | "liked" | "skipped", string>; rim: string; wall: number }) {
  const together = useGrow() > 1.3;
  return (
    <View style={styles.reasons}>
      {(["reason", "liked", "skipped"] as const).map((name, i) => (
        <View key={name} aria-hidden={name !== now} style={[styles.place, i > 0 && (together ? styles.above : styles.over), name !== now && styles.unseen]}>
          <Pill text={texts[name]} rim={rim} wall={wall} answer={i > 0} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: BESIDE, paddingBottom: 10, borderRadius: BIG },
  front: { paddingHorizontal: EDGE, paddingBottom: 6 },
  beside: { flexDirection: "row", gap: EDGE },
  words: { flex: 1 },
  facts: { marginTop: 4 },
  reasons: { flexDirection: "row", marginTop: -ABOVE, marginBottom: 6, marginLeft: -4 },
  place: { width: "100%", alignItems: "flex-start", justifyContent: "flex-end" },
  above: { marginLeft: "-100%" },
  over: { position: "absolute", left: 0, bottom: 0 },
  unseen: { opacity: 0 },
  /** After a skip */
  paler: { opacity: 0.75 },
  pale: { opacity: 0.5 },
  listen: { justifyContent: "center", paddingHorizontal: EDGE, paddingBottom: 6 },
  foot: { flexDirection: "row", flexWrap: "wrap", gap: GAP, paddingHorizontal: EDGE },
});
