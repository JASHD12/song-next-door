// What comes from Apple: cover, clip and badge. They always stand together in one card, as Apple's rules want it, and nothing in
// this file names another service. Nothing of it is ever kept on the phone.
import { Image } from "expo-image";
import { useState } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import { Button } from "../parts/button.tsx";
import { GROW, ROUND, TARGET, useTheme } from "../parts/theme.ts";
import type { Track } from "../shared.ts";
import { CLIPS } from "../texts.ts";
import { leave } from "./leave.ts";

/** What may be shown of a song. "room": Apple has not answered yet, so the place is kept free and nothing moves later. null: nothing at all */
function useTrack(id: number): Track | "room" | null {
  const { clips, switches } = useApp();
  useWatch(clips, switches);
  if (!switches.clips) return null;
  const track = clips.track(id);
  // Without the link of the badge neither cover nor clip may stand here. apple.ts sees to it, and so does this line
  if (track) return track.link ? track : null;
  return clips.answered(id) ? null : "room";
}

/** The cover. It belongs beside a <Listen> of the same song, never alone */
export function Cover({ id, title, size }: { id: number; title: string; size: number }) {
  const theme = useTheme();
  const track = useTrack(id);
  /** Addresses that did not work */
  const [broken, setBroken] = useState<string[]>([]);
  if (!track) return null;
  if (track === "room") return <View style={{ width: size, height: size }} />;
  // Sharper than the picture that Apple names. If Apple ever drops this size, that one is still there.
  const address = [track.cover.replace(/100x100bb\.jpg$/, "264x264bb.webp"), track.cover].find((one) => one && !broken.includes(one));
  return (
    <View aria-hidden style={[styles.cover, { width: size, height: size, backgroundColor: `${theme.onWall}1f` }]}>
      {address ? (
        // Never without cachePolicy="none", and never with `placeholder`, which expo-image keeps on the disk of an iPhone whatever the policy says.
        // key: another picture gets a view of its own, so that no cover stays for a moment beside the badge of the next song
        <Image key={address} source={address} cachePolicy="none" contentFit="cover" style={{ width: size, height: size }} onError={() => setBroken((before) => [...before, address])} />
      ) : (
        <Text allowFontScaling={false} style={[styles.letter, { fontSize: size * 0.55, color: theme.onWall }]}>{[...title.replace(/[^\p{L}\p{N}]/gu, "")][0]}</Text>
      )}
    </View>
  );
}

/** Clip and badge, with the words that Apple wants next to them. onClip: a clip was started. onBadge: Apple Music opens */
/** strong: the clip button in yellow, for the song on screen and the first of the next ones */
export function Listen({ id, title, wall, strong = false, onClip, onBadge }: { id: number; title: string; wall: number; strong?: boolean | undefined; onClip?: (() => void) | undefined; onBadge?: (() => void) | undefined }) {
  const { clips } = useApp();
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const track = useTrack(id);
  if (!track) return null;
  const room = track === "room";
  /** Apple may have a badge and a cover, but no clip. Its button keeps its place, unseen */
  const silent = room || !track.clip;
  const on = clips.playing === id;
  /** Larger text needs more room, so its lines break earlier */
  const wide = (points: number) => ({ flexBasis: points * Math.min(Math.max(fontScale, 1), GROW) });
  const tap = () => {
    if (silent) return; // a keyboard may find what nobody sees
    if (on) return clips.stop();
    clips.start(id);
    onClip?.();
  };
  // While Apple has not answered, the same things stand here unseen, so the room is right at every width and size of text. Of the badge, only its measures.
  return (
    <View style={[styles.listen, room && styles.unseen]} aria-hidden={room}>
      <View style={[styles.clip, wide(130), silent && styles.unseen]} aria-hidden={silent}>
        <Button kind={strong ? "yellow" : "clip"} wall={wall} icon={on ? "stop" : "play"} busy={on && clips.waiting} label={on ? CLIPS.stop : CLIPS.hear} says={on ? CLIPS.stopOf(title) : CLIPS.hearOf(title)} onPress={tap} />
      </View>
      <View style={styles.apple}>
        {room ? <View style={styles.badge}><View style={BADGE} /></View> : <Badge link={track.link} title={title} onOpen={onBadge} />}
        <Text maxFontSizeMultiplier={GROW} style={[styles.courtesy, { color: theme.onWall }]}>{CLIPS.courtesy}</Text>
      </View>
    </View>
  );
}

/** The shape of Apple's file, at 34 high. Apple asks for at least 30, with empty space around it */
const BADGE = { width: (34 * 140.62) / 41, height: 34 };

/** Apple's own file as it is: no colour, no shade and no cut of ours, also not while a finger is on it */
function Badge({ link, title, onOpen }: { link: string; title: string; onOpen: (() => void) | undefined }) {
  const { clips } = useApp();
  const open = () => {
    clips.stop();
    onOpen?.();
    void leave(link);
  };
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={CLIPS.badge} accessibilityHint={title} onPress={open} style={styles.badge}>
      <Image source={require("../../assets/apple-music-badge.svg")} cachePolicy="none" contentFit="contain" style={BADGE} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cover: { borderRadius: ROUND, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  letter: { fontFamily: "Anek-100", includeFontPadding: false, opacity: 0.6 },
  /** The clip stands beside the badge, and above it where there is no room: with large letters, or on a very small phone */
  listen: { flexShrink: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12, rowGap: 0 },
  unseen: { opacity: 0, pointerEvents: "none" },
  clip: { flexGrow: 10, flexShrink: 1 },
  apple: { flexGrow: 1, flexShrink: 1 },
  /** The room above and below the badge can be tapped too */
  badge: { minHeight: TARGET, justifyContent: "center" },
  /** Close under the badge. The room of the badge goes on below it, and a tap here counts for the badge */
  courtesy: { marginTop: -6, fontSize: 12, lineHeight: 16, pointerEvents: "none" },
});
