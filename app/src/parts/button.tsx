// Everything that is tapped to do something. Each state can be seen without its colour: a pressed button gets a thick frame, a chosen one a
// tick or its own icon and changes sides (light on dark), one that is switched off has a broken line around it and no ground.
import { ActivityIndicator, type GestureResponderEvent, Pressable, type StyleProp, Text, View, type ViewStyle } from "react-native";
import type { Theme } from "../contracts.ts";
import { Icon, type IconName } from "./icon.tsx";
import { GROW, PAD, ROUND, TARGET, useTheme } from "./theme.ts";

interface Tapped {
  /** What stands on it. The screen reader says it too */
  label: string;
  onPress: (event: GestureResponderEvent) => void;
  disabled?: boolean | undefined;
  /** This is the chosen one. false: it could be chosen */
  selected?: boolean | undefined;
  /** What a tap does, if the label does not say it. For the screen reader */
  hint?: string | undefined;
  /** What a screen reader reads in place of the label, where the label alone does not name the song: "Like Tum Hi Ho" */
  says?: string | undefined;
  /** Its place on the page: margins, flex, width */
  style?: StyleProp<ViewStyle>;
}

export interface ButtonProps extends Tapped {
  /**
   * yellow: the app's own voice, for the one thing that a page wants, such as "Five more". plain: all others, and choices.
   * wall: at the foot of a wall. clip: the strongest one on a wall, for "Hear a clip". quiet: words with a line under them.
   */
  kind?: "yellow" | "plain" | "wall" | "clip" | "quiet" | undefined;
  /** The wall that it stands on, 0 to 5. For "wall" and "clip", and for "quiet" on a wall */
  wall?: number | undefined;
  icon?: IconName | undefined;
  /** Something is on its way: a ring stands in place of the icon, and the screen reader hears it */
  busy?: boolean | undefined;
}

/** Ground, and words with their frame. For a chosen one the other way round */
function colours(theme: Theme, kind: ButtonProps["kind"], wall: number | undefined, selected: boolean): [ground: string, words: string] {
  if (kind === "yellow") return selected ? [theme.onYellow, theme.yellow] : [theme.yellow, theme.onYellow];
  if (kind === "wall") return selected ? [theme.onWall, theme.wall(wall ?? 0)] : [theme.foot(wall ?? 0), theme.onWall];
  if (kind === "clip") return theme.dark ? [theme.yellow, theme.onYellow] : [theme.onWall, theme.wall(wall ?? 0)];
  if (kind === "quiet") return ["transparent", wall === undefined ? theme.text : theme.onWall];
  return selected ? [theme.text, theme.page] : [theme.card, theme.text];
}

export function Button({ label, onPress, kind = "plain", wall, disabled = false, selected = false, busy = false, hint, says, icon, style }: ButtonProps) {
  const theme = useTheme();
  const [ground, words] = colours(theme, kind, wall, selected);
  const off = disabled && !selected; // a chosen one that is switched off goes on showing that it was chosen
  const front = off && wall === undefined ? theme.quiet : words;
  const sign = icon ?? (selected ? "check" : undefined);
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={says ?? label} accessibilityHint={hint} accessibilityState={{ disabled, selected, busy }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => {
        const line = pressed ? 4 : 2;
        return [
          {
            minHeight: kind === "yellow" ? 54 : TARGET, minWidth: TARGET, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
            paddingVertical: 8 - line, paddingHorizontal: (kind === "wall" ? 8 : PAD) - line, borderRadius: kind === "wall" ? 0 : ROUND, borderWidth: line,
            borderStyle: off ? "dashed" : "solid", borderColor: pressed || off || kind === "plain" ? front : ground, backgroundColor: off ? "transparent" : ground,
          },
          style,
        ];
      }}
    >
      {busy ? <ActivityIndicator size={20} color={front} /> : sign && <Icon name={sign} size={20} colour={front} />}
      <Text
        maxFontSizeMultiplier={GROW}
        style={[
          { flexShrink: 1, color: front, textAlign: "center" },
          kind === "yellow"
            ? { fontFamily: label.length < 13 ? "Anek-125" : "Anek-100", fontSize: 24, lineHeight: 28, includeFontPadding: false }
            : { fontSize: 16, lineHeight: 21, fontWeight: off ? "400" : "600", textDecorationLine: kind === "quiet" && !off ? "underline" : "none" },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** An icon alone, such as the heart in a row. The label is for the screen reader. selected: a line stands under it */
export function IconButton({ icon, label, onPress, colour, size = 24, disabled = false, selected = false, hint, says, style }: Tapped & { icon: IconName; colour?: string | undefined; size?: number | undefined }) {
  const theme = useTheme();
  const front = colour ?? theme.text;
  const off = disabled && !selected;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={says ?? label} accessibilityHint={hint} accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [
        {
          minWidth: TARGET, minHeight: TARGET, alignItems: "center", justifyContent: "center", gap: 3, borderRadius: ROUND, borderWidth: off ? 1 : 3,
          borderStyle: off ? "dashed" : "solid", borderColor: pressed || off ? front : "transparent",
        },
        style,
      ]}
    >
      <Icon name={icon} size={size} colour={front} />
      {selected && <View style={{ position: "absolute", bottom: 3, width: 16, height: 3, borderRadius: 2, backgroundColor: front }} />}
    </Pressable>
  );
}
