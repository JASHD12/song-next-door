// The top of the page: the stage of the song on screen. Its picture and title, where it comes from, what there is to hear, and at the foot its buttons.
// Nothing that is tapped here is a vote: section 7.2 of HANDOVER-APP.md.
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useApp, useWatch } from "../../app-context.tsx";
import { Cover, Listen, OpenFull } from "../../apple/parts.tsx";
import type { Kept, Theme } from "../../contracts.ts";
import { AddToPlaylist } from "../../parts/add.tsx";
import { Button, IconButton } from "../../parts/button.tsx";
import { ROOM, Sign } from "../../parts/sign.tsx";
import { useOnce } from "../../parts/taps.ts";
import { GAP, GROW, PAD, PRESSED, TARGET, useGrow, useTheme } from "../../parts/theme.ts";
import { artOf, Tile } from "../../parts/tile.tsx";
import { Body } from "../../parts/words.tsx";
import { PANELS, WORDS } from "../../texts.ts";

/** Something that we know about the song. to: where a tap on it leads, and what a screen reader says about that */
export interface Fact { text: string; to?: { hint: string; go: () => void } | undefined }

const COVER = 116;
/** Between the picture and the title */
const BESIDE = 14;

/** The light of the stage lies behind the picture, and at its foot the stage becomes the page. React Native counts "transparent" as black, so the light fades into itself */
const stage = (theme: Theme, n: number) => ({
  backgroundColor: theme.wall(n),
  backgroundImage: `radial-gradient(90% 50% at 20% 50%, ${theme.foot(n)} 0%, ${theme.foot(n)}00 100%), linear-gradient(180deg, ${theme.wall(n)} 0%, ${theme.deep(n)} 75%, ${theme.page} 100%)`,
});

/** listed: the song is in our list, so it may have a clip, and it has an address on the website */
export function SongWall({ song, wall, facts, explicit, listed, inSight }: { song: Kept; wall: number; facts: Fact[]; explicit: boolean; listed: boolean; inSight: boolean }) {
  const { clips, switches } = useApp();
  useWatch(clips, switches);
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const id = Number(song.key.slice(2));
  return (
    <View style={[styles.wall, stage(theme, wall)]}>
      {/* Whoever pulls the page down sees more of the wall */}
      <View style={[styles.above, { backgroundColor: theme.wall(wall) }]} />
      <View style={styles.front}>
        {listed && clips.track(id) ? <Cover id={id} title={song.title} size={COVER} /> : <Tile {...artOf(song)} wall={wall} size={COVER} />}
        <View style={styles.title}><Sign title={song.title} room={ROOM.song} colour={theme.onWall} about={width - 2 * PAD - COVER - BESIDE} /></View>
      </View>
      <View style={styles.facts}>
        {facts.map((fact, i) => <Named key={i} fact={fact} wall={wall} />)}
        {explicit && <Text maxFontSizeMultiplier={GROW} style={[styles.explicit, { color: theme.onWall, borderColor: theme.onWall }]}>{WORDS.explicit}</Text>}
      </View>
      {listed && <Hear id={id} title={song.title} wall={wall} />}
      <Foot song={song} wall={wall} listed={listed} inSight={inSight} />
    </View>
  );
}

/** A name that leads to more songs has a line around it. Any other fact is plain text */
function Named({ fact: { text, to }, wall }: { fact: Fact; wall: number }) {
  const theme = useTheme();
  const words = <Body style={{ color: theme.onWall, fontWeight: to ? "600" : "400" }}>{text}</Body>;
  if (!to) return <View style={[styles.fact, styles.plain]}>{words}</View>;
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={text} accessibilityHint={to.hint} onPress={to.go} style={({ pressed }) => [styles.fact, pressed && { opacity: PRESSED }]}>
      <View style={[styles.name, { backgroundColor: theme.foot(wall), borderColor: theme.rim(wall) }]}>{words}</View>
    </Pressable>
  );
}

/** Clip and badge. Once their room is there it stays, so nothing below it moves if Apple has nothing for this song */
function Hear({ id, title, wall }: { id: number; title: string; wall: number }) {
  const { switches } = useApp();
  useWatch(switches);
  const [height, setHeight] = useState(0);
  if (!switches.clips && !height) return null;
  return (
    <View onLayout={({ nativeEvent: { layout } }) => setHeight((before) => Math.max(before, layout.height))} style={[styles.hear, { minHeight: height }]}>
      <Listen id={id} title={title} wall={wall} strong />
    </View>
  );
}

function Foot({ song, wall, listed, inSight }: { song: Kept; wall: number; listed: boolean; inSight: boolean }) {
  const { clips, share, site } = useApp();
  const theme = useTheme();
  const grow = useGrow();
  const { liked, tap } = useLike(song);
  const once = useOnce();
  const [adding, setAdding] = useState(false);
  useEffect(() => { if (!inSight) setAdding(false); }, [inSight]); // a link from outside has opened another page
  /** So wide that nothing moves when "Like" becomes "Liked". With large letters, what does not fit goes below */
  const wide = (points: number) => ({ flexGrow: 1, flexBasis: points * grow });
  return (
    <View style={styles.buttons}>
      <OpenFull song={song} wall={wall} style={wide(112)} />
      <Button kind="wall" wall={wall} icon={liked ? "heart-full" : "heart"} selected={liked} label={liked ? WORDS.liked : WORDS.like} says={(liked ? PANELS.likedOf : PANELS.likeOf)(song.title)} style={wide(84)} onPress={() => once("like", tap)} />
      {listed && site !== "" && <Button kind="wall" wall={wall} label={WORDS.share} says={PANELS.shareOf(song.title)} style={wide(56)} onPress={() => once("share", () => { clips.stop(); share(song); })} />}
      <IconButton icon="plus" label={PANELS.addOf(song.title)} colour={theme.onWall} style={{ backgroundColor: theme.foot(wall) }} onPress={() => { clips.stop(); setAdding(true); }} />
      {adding && inSight && <AddToPlaylist song={song} onClose={() => setAdding(false)} />}
    </View>
  );
}

/** The heart. It changes with the tap and does not wait until the store has written it down: the next tap has to find it full */
function useLike(song: Kept): { liked: boolean; tap: () => void } {
  const { store } = useApp();
  useWatch(store);
  /** What the newest tap wants, until the store has it. In a ref too, because a tap may come before the last one is drawn */
  const [wish, setWish] = useState<boolean | null>(null);
  const newest = useRef<{ to: boolean } | null>(null);
  const tap = () => {
    const mine = (newest.current = { to: !(newest.current?.to ?? store.isLiked(song.key)) });
    setWish(mine.to);
    // If the store cannot keep it, the heart goes back to what it was
    void (mine.to ? store.like(song) : store.unlike(song.key)).catch(() => {}).then(() => {
      if (newest.current !== mine) return;
      newest.current = null;
      setWish(null);
    });
  };
  return { liked: wish ?? store.isLiked(song.key), tap };
}

const styles = StyleSheet.create({
  wall: { gap: 10, paddingTop: 4, paddingBottom: 12, paddingHorizontal: PAD },
  above: { position: "absolute", left: 0, right: 0, bottom: "100%", height: 1000 },
  front: { flexDirection: "row", alignItems: "center", gap: BESIDE },
  title: { flex: 1 },
  facts: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8 },
  /** As high as a finger needs it. What is seen of it is a little lower, so there is room between two lines, also when the letters are large */
  fact: { minHeight: TARGET, minWidth: TARGET, justifyContent: "center", paddingVertical: 4 },
  /** Two plain ones have no frame that keeps them apart: "Ranjit Kaur", "2025" */
  plain: { minWidth: 0, marginRight: 8 },
  name: { minHeight: 36, justifyContent: "center", paddingHorizontal: 13, paddingVertical: 5, borderRadius: 999, borderWidth: 1 },
  explicit: { paddingHorizontal: 5, borderWidth: 1, borderRadius: 4, fontSize: 13, lineHeight: 18 },
  hear: { justifyContent: "center" },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
});
