// The colours of the street, by night and by day, and the few measures that all pages share. They are the website's:
// theme.test.ts compares them with site/src/style.css.
import { useColorScheme, useWindowDimensions } from "react-native";
import type { Theme } from "../contracts.ts";

/** Between two things that belong together: buttons, tiles */
export const GAP = 8;
/** From the edge of the screen, or of a wall, to what stands on it */
export const PAD = 16;
/** Everything that can be tapped is at least so high and so wide */
export const TARGET = 48;
/** The corners of buttons, tiles and covers */
export const ROUND = 8;
/** The corners of what is larger: a box, a house, a reason */
export const BIG = 16;
/** How strong something still is while a finger is on it. It never moves and never gets smaller */
export const PRESSED = 0.75;
/** Text grows with the phone's setting, up to so many times its size: maxFontSizeMultiplier={GROW}. The words of words.tsx do it by themselves */
export const GROW = 2;

/** The six colours. Each list has one for each wall */
const street = (colours: Record<"wall" | "foot" | "deep" | "glow" | "rim" | "tint", string[]>): Pick<Theme, keyof typeof colours> => {
  const of = (list: string[]) => (n: number) => list[n % list.length] ?? "";
  return { wall: of(colours.wall), foot: of(colours.foot), deep: of(colours.deep), glow: of(colours.glow), rim: of(colours.rim), tint: of(colours.tint) };
};

export const LIGHT: Theme = {
  dark: false,
  page: "#fbf8f3", text: "#1c1436", quiet: "#594f78",
  line: "#ddd4ea", card: "#ffffff", soft: "#eee8f6", edge: "#7d7199",
  yellow: "#ffc31f", onYellow: "#1a1230", lamp: "#1c1436",
  onWall: "#1c1436",
  ...street({
    wall: ["#ffb3c6", "#ff9b55", "#bddb82", "#6bb8ea", "#5ecaa8", "#cbb0f2"], foot: ["#ff8fab", "#f5813a", "#a3c95f", "#4ba3dd", "#3fb591", "#b491e8"],
    deep: ["#ffd3de", "#ffd0a8", "#dcefb8", "#b5def8", "#b0ead6", "#e4d5fb"], glow: ["#d6336c", "#c94f0a", "#4e8a12", "#1467b8", "#0d7f6d", "#6a3fd0"],
    rim: ["#f0799a", "#e58344", "#8db546", "#4a9bd4", "#3aab8a", "#a37fdf"], tint: ["#8c1c47", "#853407", "#365f0c", "#0f4b86", "#0a5a4e", "#4c2a9e"],
  }),
};
export const DARK: Theme = {
  dark: true,
  page: "#100d1f", text: "#fff6e6", quiet: "#bcb3d8",
  line: "#362e5c", card: "#1b1732", soft: "#29224a", edge: "#8075ab",
  yellow: "#ffc31f", onYellow: "#1a1230", lamp: "#ffc31f",
  onWall: "#fff6e6",
  ...street({
    wall: ["#842a56", "#843a11", "#33601f", "#1a5490", "#0c5759", "#4c35a3"], foot: ["#9e3d6c", "#9b4c1d", "#44772c", "#2766a4", "#17696a", "#5e45b6"],
    deep: ["#35122e", "#3a180e", "#142c19", "#0f224c", "#0a2935", "#201851"], glow: ["#ff6fa5", "#ff9142", "#a6e05a", "#5fb4ff", "#3fdcc0", "#a78bff"],
    rim: ["#b8487d", "#bd6330", "#5c9a3a", "#3b82c4", "#2a8f8b", "#7c62d6"], tint: ["#ffc6da", "#ffd2af", "#d6f2b0", "#c3e3ff", "#b4f2e4", "#dacfff"],
  }),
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

/**
 * A ground that fades from one colour into another, for a style. The first colour is also the plain ground below: a phone that does not
 * draw the fading shows that one. way: as in a style sheet, "160deg". to: where the second colour is reached, "140%" is beyond the edge
 */
export const fade = (first: string, second: string, way = "160deg", to = "100%") => ({ backgroundColor: first, backgroundImage: `linear-gradient(${way}, ${first} 0%, ${second} ${to})` }) as const;

/** The ground of a card: its wall, which grows darker towards the lower right */
export const wallOf = (theme: Theme, n: number) => fade(theme.wall(n), theme.deep(n), "160deg", "140%");

/** The head of a list or a page: its colour fades into the page */
export const headOf = (theme: Theme, n: number) => fade(theme.wall(n), theme.page, "180deg");

/**
 * The sky over Home and Welcome. The light comes from the upper right corner, not from above it: Android does not take a place outside of the
 * picture. At 75% of the 130% it is the page, so it ends before the picture does. React Native counts "transparent" as black, so it fades into the page itself
 */
export const skyOf = ({ dark, page }: Theme) => ({
  backgroundColor: page,
  backgroundImage: `radial-gradient(120% 130% at 85% 0%, ${dark ? "#4a2f86 0%, #2b1d5c 38%" : "#ffd98a 0%, #ffe9c6 40%"}, ${page} 75%)`,
}) as const;
/** The app speaks: the second sentence of its line, on the sky */
export const voiceOf = ({ dark, yellow }: Theme): string => (dark ? yellow : "#a3246b");
