// Placeholder until the real part arrives. Its owner replaces the whole file.
import { Pressable } from "react-native";
import type { Kept } from "../contracts.ts";
import { Body, Quiet } from "./words.tsx";

export interface SongRowProps { song: Kept; facts: string[]; wall: number; onPress: () => void; /** More lines for its menu, such as "Remove from playlist" */ extra?: { label: string; onPress: () => void }[] | undefined }

/** Tile, title, facts, a heart when it is liked, and its menu */
export function SongRow({ song, facts, onPress }: SongRowProps) {
  return <Pressable accessibilityRole="button" accessibilityLabel={[song.title, ...facts].join(", ")} onPress={onPress} style={{ minHeight: 48 }}><Body>{song.title}</Body><Quiet>{facts.join(" · ")}</Quiet></Pressable>;
}
