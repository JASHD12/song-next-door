// A song in a list. A list may have a thousand of them, so a row draws its tile and its words again only when one of them has changed.
import { memo, type ReactNode, useCallback, useState, useSyncExternalStore } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useApp } from "../app-context.tsx";
import type { App, Kept, Key } from "../contracts.ts";
import { PANELS, WORDS } from "../texts.ts";
import { IconButton } from "./button.tsx";
import { Icon } from "./icon.tsx";
import { SongMenu } from "./menu.tsx";
import { GROW, useTheme } from "./theme.ts";
import { Tile } from "./tile.tsx";

export interface SongRowProps {
  song: Kept;
  /** shortFacts() of the website's words.ts */
  facts: string[];
  /** Why it stands in this list, on a line of its own: "Often played with Tum Hi Ho" */
  why?: string | undefined;
  wall: number;
  onPress: () => void;
  /** More lines for its menu, such as "Remove from playlist" */
  extra?: { label: string; onPress: () => void }[] | undefined;
  /** A button of its own in place of the one for the menu. The menu then opens with a long press only */
  right?: ReactNode;
}

/** Facts on one line of text, with dots between them. No line begins with a dot */
export const inRow = (facts: string[]): string => facts.join("\u00a0· ");

/** Tile, title, facts, a heart when it is liked, and its menu */
export function SongRow({ song, facts, why = "", wall, onPress, extra, right }: SongRowProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const { liked, explicit } = useSong(song.key);
  const all = explicit ? [...facts, WORDS.explicit] : facts;
  const menu = () => setOpen(true);
  return (
    <View style={[styles.row, { borderColor: theme.line }]}>
      <Pressable
        accessibilityRole="button" accessibilityLabel={[song.title, ...all, why, liked && WORDS.liked].filter(Boolean).join(", ")} onPress={onPress} onLongPress={menu}
        style={({ pressed }) => [styles.front, pressed && { backgroundColor: theme.soft }]}
      >
        <Front title={song.title} facts={inRow(all)} why={why} wall={wall} liked={liked} />
      </Pressable>
      {right ?? <IconButton icon="menu" label={PANELS.moreFor(song.title)} size={20} onPress={menu} />}
      {open && <SongMenu song={song} wall={wall} extra={extra} onClose={() => setOpen(false)} />}
    </View>
  );
}

const Front = memo(function Front({ title, facts, why, wall, liked }: { title: string; facts: string; why: string; wall: number; liked: boolean }) {
  const theme = useTheme();
  return (
    <>
      <Tile title={title} wall={wall} />
      <View style={styles.words}>
        <Text maxFontSizeMultiplier={GROW} style={[styles.title, { color: theme.text }]}>{title}</Text>
        {facts !== "" && <Text maxFontSizeMultiplier={GROW} style={[styles.facts, { color: theme.quiet }]}>{facts}</Text>}
        {why !== "" && <Text maxFontSizeMultiplier={GROW} style={[styles.facts, styles.why, { color: theme.quiet }]}>{why}</Text>}
      </View>
      {liked && <Icon name="heart-full" size={18} />}
    </>
  );
});

/** Both answers come from memory. A change of the store or of the songs draws only the rows for which one of them is another now */
function useSong(key: Key): { liked: boolean; explicit: boolean } {
  const { artists, songs, store } = useApp();
  const liked = useSyncExternalStore(useCallback((tell) => store.watch(tell), [store]), () => store.isLiked(key));
  const explicit = useSyncExternalStore(
    useCallback((tell) => {
      const stops = [songs.watch(tell), artists.watch(tell)];
      return () => { for (const stop of stops) stop(); };
    }, [songs, artists]),
    () => isExplicit(key, { artists, songs }),
  );
  return { liked, explicit };
}

export function isExplicit(key: Key, { artists, songs }: Pick<App, "artists" | "songs">): boolean {
  if (key.startsWith("o:")) return artists.of(key)?.explicit ?? false;
  const row = songs.rowOf(key);
  return row !== undefined && (songs.lib?.shop.song(row).explicit ?? false);
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", borderBottomWidth: 1, paddingRight: 4 },
  front: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, paddingVertical: 7, paddingLeft: 12, paddingRight: 4 },
  words: { flex: 1 },
  title: { fontSize: 16, lineHeight: 20, fontWeight: "700" },
  facts: { fontSize: 14.5, lineHeight: 19 },
  why: { fontWeight: "600" },
});
