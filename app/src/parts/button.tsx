// Everything that is tapped to do something. Each state can be seen without its colour: a pressed button grows paler, a chosen one has
// a tick or its own icon and changes sides (light on dark), one that is switched off has a thin broken line around it and no ground.
import { ActivityIndicator, type GestureResponderEvent, Pressable, type StyleProp, Text, View, type ViewStyle } from "react-native";
import type { Theme } from "../contracts.ts";
import { Icon, type IconName } from "./icon.tsx";
import { GROW, mix, PAD, PRESSED, ROUND, TARGET, useGrow, useTheme } from "./theme.ts";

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
  /** Its place on the page: margins, width. In a row that wraps: flexGrow and flexBasis, never flex: 1, which breaks words when the letters are large */
  style?: StyleProp<ViewStyle>;
}

export interface ButtonProps extends Tapped {
  /**
   * yellow: the app's own voice, for the one thing that a page wants. big: the same with painted words, for "Five more". plain: all others, and choices.
   * wall: at the foot of a wall. clip: the strongest one on a wall, for "Hear a clip". quiet: only words, on a page with a line under them.
   */
  kind?: "yellow" | "big" | "plain" | "wall" | "clip" | "quiet" | undefined;
  /** The wall that it stands on, 0 to 5. For "wall" and "clip", and for "quiet" on a wall */
  wall?: number | undefined;
  /** Without one, a chosen button gets a tick. null: none at all, where its words say already that it was chosen */
  icon?: IconName | null | undefined;
  /** Something is on its way: a ring stands in place of the icon, and the screen reader hears it */
  busy?: boolean | undefined;
}

/** The thin broken line around what is switched off: faint, because its words say enough. behind: what it stands on */
const faint = (front: string, behind: string) => mix(front, behind, 0.5);

/** Ground, and words with their frame. For a chosen one the other way round */
function colours(theme: Theme, kind: ButtonProps["kind"], wall: number | undefined, selected: boolean): [ground: string, words: string] {
  if (kind === "yellow" || kind === "big") return selected ? [theme.onYellow, theme.yellow] : [theme.yellow, theme.onYellow];
  if (kind === "wall") return selected ? [theme.onWall, theme.wall(wall ?? 0)] : [theme.foot(wall ?? 0), theme.onWall];
  if (kind === "clip") return [theme.onWall, theme.wall(wall ?? 0)];
  if (kind === "quiet") return ["transparent", wall === undefined ? theme.text : theme.onWall];
  return selected ? [theme.text, theme.page] : [theme.card, theme.text];
}

export function Button({ label, onPress, kind = "plain", wall, disabled = false, selected = false, busy = false, hint, says, icon, style }: ButtonProps) {
  const theme = useTheme();
  const grow = useGrow();
  const [ground, words] = colours(theme, kind, wall, selected);
  const off = disabled && !selected; // a chosen one that is switched off goes on showing that it was chosen
  const front = !off ? words : wall === undefined ? theme.quiet : theme.onWall;
  const sign = icon === undefined && selected ? "check" : icon;
  const frame = off ? faint(front, wall === undefined ? theme.page : theme.wall(wall)) : kind === "plain" && !selected ? theme.edge : ground;
  const narrow = wall !== undefined; // three or four of them stand beside each other
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={says ?? label} accessibilityHint={hint} accessibilityState={{ disabled, selected, busy }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: kind === "big" ? 54 : TARGET, minWidth: TARGET, maxWidth: "100%", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: narrow ? 6 : 8,
          paddingVertical: 7, paddingHorizontal: (narrow ? 8 : PAD) - 1, borderRadius: ROUND, borderWidth: 1,
          borderStyle: off ? "dashed" : "solid", borderColor: frame, backgroundColor: off ? "transparent" : ground, opacity: pressed ? PRESSED : 1,
        },
        style,
      ]}
    >
      {busy ? <ActivityIndicator size={20 * grow} color={front} /> : sign && <Icon name={sign} size={20 * grow} colour={front} />}
      <Text
        maxFontSizeMultiplier={GROW}
        style={[
          { flexShrink: 1, color: front, textAlign: "center" },
          kind === "big"
            ? { fontFamily: label.length < 13 ? "Anek-125" : "Anek-100", fontSize: 24, lineHeight: 28, includeFontPadding: false }
            : { fontSize: 16, lineHeight: 21, fontWeight: off ? "400" : kind === "yellow" || kind === "clip" ? "700" : "600", textDecorationLine: kind === "quiet" && !off && wall === undefined ? "underline" : "none" },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** An icon alone grows with the text too, as far as its 48 by 48 have room for it */
const LARGEST = 1.5;

/** An icon alone, such as the heart in a row. The label is for the screen reader. selected: a line stands under it */
export function IconButton({ icon, label, onPress, colour, size = 24, disabled = false, selected = false, hint, says, style }: Tapped & { icon: IconName; colour?: string | undefined; size?: number | undefined }) {
  const theme = useTheme();
  const grow = Math.min(useGrow(), LARGEST);
  const front = colour ?? theme.text;
  const off = disabled && !selected;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={says ?? label} accessibilityHint={hint} accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [
        {
          minWidth: TARGET, minHeight: TARGET, alignItems: "center", justifyContent: "center", gap: 3, borderRadius: ROUND, borderWidth: 1,
          borderStyle: off ? "dashed" : "solid", borderColor: off ? theme.quiet : "transparent", opacity: pressed ? PRESSED : 1,
        },
        style,
      ]}
    >
      <Icon name={icon} size={size * grow} colour={front} />
      {selected && <View style={{ position: "absolute", bottom: 3, width: 16, height: 3, borderRadius: 2, backgroundColor: front }} />}
    </Pressable>
  );
}
