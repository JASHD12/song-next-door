// Placeholder until the real part arrives. Its owner replaces the whole file.
import { type GestureResponderEvent, Pressable, Text } from "react-native";
import type { IconName } from "./icon.tsx";
import { useTheme } from "./theme.ts";

export interface ButtonProps {
  label: string;
  onPress: (event: GestureResponderEvent) => void;
  kind?: "yellow" | "plain" | "wall" | "quiet" | undefined;
  wall?: number | undefined;
  disabled?: boolean | undefined;
  selected?: boolean | undefined;
  /** For the screen reader */
  hint?: string | undefined;
  /** What a screen reader reads in place of the label, where the label alone does not name the song: "Like Tum Hi Ho" */
  says?: string | undefined;
  icon?: IconName | undefined;
}

export function Button({ label, onPress, disabled, selected, hint, says }: ButtonProps) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={says ?? label} accessibilityHint={hint} accessibilityState={{ disabled: !!disabled, selected: !!selected }} disabled={!!disabled} onPress={onPress} style={{ minHeight: 48, minWidth: 48, justifyContent: "center", paddingHorizontal: 16 }}>
      <Text style={{ color: useTheme().text }}>{label}</Text>
    </Pressable>
  );
}
