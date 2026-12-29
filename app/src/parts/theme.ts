// The colours of the street, by day and by night, and the few measures that all pages share. The colours are those of
// the website before its new look, until the app gets that look too: theme.test.ts compares them with src/test/look-before.css.
import { useColorScheme, useWindowDimensions } from "react-native";
import type { Theme } from "../contracts.ts";

/** Between two houses */
export const GAP = 3;
/** From the edge of the screen, or of a wall, to what stands on it */
export const PAD = 16;
/** Everything that can be tapped is at least so high and so wide */
export const TARGET = 48;
/** The corners of buttons, tiles and covers. Walls have none */
export const ROUND = 4;
/** Text grows with the phone's setting, up to so many times its size: maxFontSizeMultiplier={GROW}. The words of words.tsx do it by themselves */
export const GROW = 2;

/** Six walls, and the foot of each, which is painted a little stronger */
const street = (walls: string[], feet: string[]): Pick<Theme, "wall" | "foot"> => ({
  wall: (n) => walls[n % walls.length] ?? "",
  foot: (n) => feet[n % feet.length] ?? "",
});

export const LIGHT: Theme = {
  dark: false,
  page: "#ffffff", text: "#14204a", quiet: "#4a5270",
  line: "#d9ddea", card: "#ffffff", soft: "#eceff6",
  yellow: "#ffc31f", onYellow: "#14204a",
  onWall: "#14204a",
  ...street(["#ffb3c6", "#ff9b55", "#bddb82", "#6bb8ea", "#5ecaa8", "#cbb0f2"], ["#ff8fab", "#f5813a", "#a3c95f", "#4ba3dd", "#3fb591", "#b491e8"]),
};
export const DARK: Theme = {
  dark: true,
  page: "#0f1836", text: "#fff6e6", quiet: "#f0dcc0",
  line: "#34406a", card: "#17224a", soft: "#1c2850",
  yellow: "#ffc31f", onYellow: "#14204a",
  onWall: "#fff6e6",
  ...street(["#82305a", "#6e2d0d", "#335f1e", "#1a5488", "#0b454a", "#43308c"], ["#9b3f6d", "#8a3d17", "#44762b", "#2768a1", "#155a60", "#5641a6"]),
};

/** Follows the phone */
export const useTheme = (): Theme => (useColorScheme() === "dark" ? DARK : LIGHT);

/** How much larger the phone's setting makes text, 1 to GROW. For what stands beside words and has to grow with them, such as an icon */
export const useGrow = (): number => Math.min(Math.max(useWindowDimensions().fontScale, 1), GROW);

/** A colour between two: so much of the first, the rest of the second. Like color-mix in a style sheet, for walls and words that fade */
export function mix(first: string, second: string, part: number): string {
  const parts = (colour: string) => [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16));
  const other = parts(second);
  return `#${parts(first).map((value, i) => Math.round(value * part + (other[i] ?? 0) * (1 - part)).toString(16).padStart(2, "0")).join("")}`;
}
