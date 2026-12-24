// Text on a page. Headings are painted in the letters of the website, everything else is in the phone's own font.
// All of it grows with the phone's setting. A colour of its own, such as on a wall: style={{ color: theme.onWall }}.
import { Text, type TextProps } from "react-native";
import { GROW, useTheme } from "./theme.ts";

const LEVELS = {
  /** The title of a page: as at the head of the website's lists */
  1: { fontFamily: "Anek-75", fontSize: 36, lineHeight: 36 },
  /** Over a part of a page: as "Next songs" */
  2: { fontFamily: "Anek-100", fontSize: 21, lineHeight: 25 },
  /** Over a few lines, such as in Settings */
  3: { fontSize: 16, lineHeight: 22, fontWeight: "700" },
} as const;

export function Heading({ level = 1, style, ...props }: TextProps & { level?: 1 | 2 | 3 | undefined }) {
  return <Text accessibilityRole="header" maxFontSizeMultiplier={GROW} {...props} style={[{ color: useTheme().text, includeFontPadding: false }, LEVELS[level], style]} />;
}

export function Body({ style, ...props }: TextProps) {
  return <Text maxFontSizeMultiplier={GROW} {...props} style={[{ color: useTheme().text, fontSize: 16, lineHeight: 22 }, style]} />;
}

/** What matters less: facts, hints, small print */
export function Quiet({ style, ...props }: TextProps) {
  return <Text maxFontSizeMultiplier={GROW} {...props} style={[{ color: useTheme().quiet, fontSize: 14, lineHeight: 19 }, style]} />;
}
