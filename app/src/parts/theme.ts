// Placeholder until the real part arrives. Its owner replaces the whole file.
import { useColorScheme } from "react-native";
import type { Theme } from "../contracts.ts";

const WALLS = { light: ["#ffb3c6", "#ff9b55", "#bddb82", "#6bb8ea", "#5ecaa8", "#cbb0f2"], dark: ["#82305a", "#6e2d0d", "#335f1e", "#1a5488", "#0b454a", "#43308c"] };
const FEET = { light: ["#ff8fab", "#f5813a", "#a3c95f", "#4ba3dd", "#3fb591", "#b491e8"], dark: ["#9b3f6d", "#8a3d17", "#44762b", "#2768a1", "#155a60", "#5641a6"] };
const both = { yellow: "#ffc31f", onYellow: "#14204a" };
export const LIGHT: Theme = { ...both, dark: false, page: "#ffffff", text: "#14204a", quiet: "#4a5270", line: "#d9ddea", card: "#ffffff", soft: "#eceff6", onWall: "#14204a", wall: (n) => WALLS.light[n % 6] ?? "", foot: (n) => FEET.light[n % 6] ?? "" };
export const DARK: Theme = { ...both, dark: true, page: "#0f1836", text: "#fff6e6", quiet: "#f0dcc0", line: "#34406a", card: "#17224a", soft: "#1c2850", onWall: "#fff6e6", wall: (n) => WALLS.dark[n % 6] ?? "", foot: (n) => FEET.dark[n % 6] ?? "" };

export const useTheme = (): Theme => (useColorScheme() === "dark" ? DARK : LIGHT);
