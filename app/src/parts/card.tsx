// A whole card of the song page: a wall of its own colour with a song that could come next, what there is to hear, and at its foot the votes.
// What happens at a tap is section 7.2 of HANDOVER-APP.md, line by line. Cards 2 to 5 look alike in every way, because the report compares how people like them.
import { useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, type TextStyle, useWindowDimensions, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import { Cover, Listen, OpenFull } from "../apple/parts.tsx";
import type { Songs, Vote } from "../contracts.ts";
import { openSong } from "../go.ts";
import { answer, type Card, factsOf, nextFacts, reasonText } from "../shared.ts";
import { PANELS, WORDS } from "../texts.ts";
import { Button } from "./button.tsx";
import { inRow } from "./row.tsx";
import { painted, ROOM, Sign } from "./sign.tsx";
import { GAP, GROW, mix, PAD, ROUND, useTheme } from "./theme.ts";
import { firstLetter } from "./tile.tsx";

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

const LARGE = { room: ROOM.next, cover: 112, words: { fontSize: 16, lineHeight: 22 } } as const;
const SMALL = { room: ROOM.small, cover: 88, words: { fontSize: 14.5, lineHeight: 19 } } as const;
/** Between a cover and what stands beside it */
const BESIDE = 12;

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
  const { fontScale, width } = useWindowDimensions();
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
  const colour = { color: theme.onWall };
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
  const wide = (points: number) => ({ flexGrow: 1, flexBasis: points * Math.min(Math.max(fontScale, 1), GROW) });

  const cover = room.current && (clips.track(id) ? <View style={faded && styles.half}><Cover id={id} title={title} size={size.cover} /></View> : (
    <View aria-hidden style={[styles.cover, { width: size.cover, height: size.cover, backgroundColor: theme.foot(wall) }]}>
      <Text allowFontScaling={false} style={[styles.letter, painted(firstLetter(title)), { fontSize: size.cover * 0.55, color: theme.wall(wall) }]}>{firstLetter(title)}</Text>
    </View>
  ));
  return (
    <View style={{ backgroundColor: faded ? mix(theme.wall(wall), theme.page, 0.45) : theme.wall(wall) }}>
      <Pressable
        accessibilityRole="button" accessibilityLabel={[title, ...facts, says].join(", ")} accessibilityHint={PANELS.opens} onPress={() => openSong(song.key, "card")}
        style={({ pressed }) => [styles.front, pressed && { backgroundColor: theme.foot(wall) }]}
      >
        {!large && cover}
        <View style={styles.words}>
          <View style={faded && styles.paler}>
            <Sign title={title} room={size.room} colour={theme.onWall} about={width - 2 * PAD - (!large && cover ? size.cover + BESIDE : 0)} />
            {facts.length > 0 && <Text maxFontSizeMultiplier={GROW} style={[size.words, colour, styles.facts]}>{inRow(facts)}</Text>}
          </View>
          <Reason now={mark ?? "reason"} texts={{ reason, liked: words.liked, skipped: words.skipped }} style={[size.words, colour]} />
        </View>
      </Pressable>
      {room.current && (
        <View style={styles.hear}>
          {large && cover}
          <View onLayout={({ nativeEvent: { layout } }) => setHeight((before) => Math.max(before, layout.height))} style={[styles.listen, { minHeight: height }]}>
            <Listen id={id} title={title} wall={wall} onClip={() => send("clip")} onBadge={() => send("open")} />
          </View>
        </View>
      )}
      <View style={styles.foot}>
        <Button
          kind="wall" wall={wall} icon={mark === "liked" ? "heart-full" : "heart"} label={mark === "liked" ? WORDS.liked : WORDS.like} says={mark === "liked" ? PANELS.likedOf(title) : PANELS.likeOf(title)}
          selected={mark === "liked"} disabled={mark !== null} style={wide(88)} onPress={() => vote("liked")}
        />
        <Button
          kind="wall" wall={wall} label={mark === "skipped" ? WORDS.skipped : WORDS.skip} says={mark === "skipped" ? PANELS.skippedOf(title) : PANELS.skipOf(title)}
          selected={mark === "skipped"} disabled={mark !== null} style={wide(104)} onPress={() => vote("skipped")}
        />
        <OpenFull song={song} wall={wall} onOpen={() => send("open")} />
      </View>
    </View>
  );
}

/** The reason, or after a vote what comes of it. All three stand on top of each other and only one is seen, so the longest one makes the room and nothing moves after a tap */
function Reason({ now, texts, style }: { now: "reason" | "liked" | "skipped"; texts: Record<"reason" | "liked" | "skipped", string>; style: TextStyle[] }) {
  return (
    <View style={styles.reasons}>
      {(["reason", "liked", "skipped"] as const).map((name, i) => (
        <Text key={name} aria-hidden={name !== now} maxFontSizeMultiplier={GROW} style={[style, styles.reason, i > 0 && styles.above, name !== now && styles.unseen]}>{texts[name]}</Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  front: { flexDirection: "row", alignItems: "flex-start", gap: BESIDE, paddingHorizontal: PAD, paddingTop: 12, paddingBottom: 10 },
  words: { flex: 1 },
  facts: { marginTop: 4 },
  reasons: { flexDirection: "row", marginTop: 1 },
  reason: { width: "100%", fontWeight: "600" },
  above: { marginLeft: "-100%" },
  unseen: { opacity: 0 },
  /** After a skip */
  paler: { opacity: 0.75 },
  half: { opacity: 0.5 },
  cover: { borderRadius: ROUND, alignItems: "center", justifyContent: "center" },
  letter: { includeFontPadding: false },
  hear: { flexDirection: "row", alignItems: "center", gap: BESIDE, paddingHorizontal: PAD, paddingBottom: 10 },
  listen: { flex: 1, justifyContent: "center" },
  foot: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
});
