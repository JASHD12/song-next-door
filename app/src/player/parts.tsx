// What the mini-player, the player, the page of an artist song and the row on Home share: when to draw again, a song's picture, the door, times.
import { Image } from "expo-image";
import { useCallback, useState, useSyncExternalStore } from "react";
import { ActivityIndicator, Pressable, type StyleProp, Text, View, type ViewStyle } from "react-native";
import { useApp } from "../app-context.tsx";
import type { ArtistSong, Kept, Key, Player, Playing, Watched } from "../contracts.ts";
import { Icon } from "../parts/icon.tsx";
import { ROUND, useTheme } from "../parts/theme.ts";
import { WORDS } from "../texts.ts";

/** Draws again only when this answer is another one. The player speaks up twice a second, and a cheap phone should not draw a whole page as often */
export function usePart<T extends string | number | boolean | undefined>(thing: Watched, read: () => T): T {
  return useSyncExternalStore(useCallback((draw: () => void) => thing.watch(draw), [thing]), read);
}

/** The player, drawn again after every change but that of the time. For the time see useTime */
export function usePlayer(): Player {
  const { player } = useApp();
  usePart(player, () => {
    const { on, now, queue, shuffled, repeat, sleep } = player;
    return JSON.stringify([on, now && { ...now, at: 0, length: 0 }, queue.map(({ id }) => id), shuffled, repeat, sleep]);
  });
  return player;
}

/** Seconds: how far the song is, and how long */
export function useTime(): { at: number; length: number } {
  const { player } = useApp();
  const length = usePart(player, () => Math.max(0, player.now?.length || 0));
  const at = usePart(player, () => Math.max(0, player.now?.at || 0));
  return { at: length ? Math.min(at, length) : at, length };
}

/** The song that plays, as it goes into the library. After a restart it may be there before the catalogue is */
export function useKept(now: Playing): Kept {
  const { artists } = useApp();
  const song = artists.of(now.key);
  return song ? artists.kept(song) : { key: now.key, title: now.title, singers: [now.artist], film: "", year: 0, language: "" };
}

export const keyOf = (song: ArtistSong): Key => `o:${song.id}`;

/** 65 -> "1:05" */
export function clock(seconds: number): string {
  const all = Math.floor(seconds);
  const [h, m, s] = [Math.floor(all / 3600), Math.floor(all / 60) % 60, String(all % 60).padStart(2, "0")];
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/** Our own cover of an artist song. Without one, the first letter of its title. The screen reader passes over it: the title stands beside it */
export function Picture({ title, cover, wall, size, style }: { title: string; cover: string; wall: number; size: number; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  const [broken, setBroken] = useState("");
  const [letter = ""] = title.replace(/[^\p{L}\p{N}]/gu, "");
  return (
    <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ width: size, height: size, borderRadius: ROUND, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: theme.foot(wall) }, style]}>
      {cover && cover !== broken ? (
        // Kept in memory only: a copy on the phone would stay there when the song is taken away. Step 6 has a folder of its own for covers
        <Image source={{ uri: cover }} cachePolicy="memory" contentFit="cover" style={{ width: size, height: size }} onError={() => setBroken(cover)} />
      ) : (
        <Text allowFontScaling={false} style={{ color: theme.wall(wall), fontFamily: "Anek-100", fontSize: size * 0.6, lineHeight: size * 0.72, includeFontPadding: false }}>{letter}</Text>
      )}
    </View>
  );
}

/** The two colours of what plays a song on a wall: those of the button "Hear a clip" */
export function useDoor(wall: number): { ground: string; mark: string } {
  const theme = useTheme();
  return theme.dark ? { ground: theme.yellow, mark: theme.onYellow } : { ground: theme.onWall, mark: theme.wall(wall) };
}

/** The shape of a door, as in the sign of the app: round at the top, and it stands on the ground */
export const arch = (width: number, height: number): ViewStyle => ({ width, height, borderTopLeftRadius: width / 2, borderTopRightRadius: width / 2 });

/** The button that plays and pauses: a door */
export function Door({ wall, playing, waiting, onPress }: { wall: number; playing: boolean; waiting: boolean; onPress: () => void }) {
  const { ground, mark } = useDoor(wall);
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={playing ? WORDS.pause : WORDS.play} accessibilityState={{ busy: waiting }} onPress={onPress}
      style={({ pressed }) => [arch(84, 92), { padding: pressed ? 3 : 6, paddingBottom: 0, backgroundColor: ground }]}
    >
      {({ pressed }) => (
        <View style={[arch(pressed ? 78 : 72, pressed ? 89 : 86), { alignItems: "center", justifyContent: "center", borderWidth: pressed ? 4 : 2, borderBottomWidth: 0, borderColor: mark }]}>
          {waiting ? <ActivityIndicator size={36} color={mark} /> : <Icon name={playing ? "pause" : "play"} size={36} colour={mark} />}
        </View>
      )}
    </Pressable>
  );
}
