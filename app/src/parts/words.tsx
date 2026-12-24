// Placeholder until the real part arrives. Its owner replaces the whole file.
import { Text, type TextProps } from "react-native";
import { useTheme } from "./theme.ts";

export function Heading({ level = 1, style, ...props }: TextProps & { level?: 1 | 2 | 3 | undefined }) {
  return <Text accessibilityRole="header" {...props} style={[{ color: useTheme().text, fontSize: [28, 22, 18][level - 1], fontWeight: "700" }, style]} />;
}
export function Body({ style, ...props }: TextProps) { return <Text {...props} style={[{ color: useTheme().text, fontSize: 16 }, style]} />; }
export function Quiet({ style, ...props }: TextProps) { return <Text {...props} style={[{ color: useTheme().quiet, fontSize: 14 }, style]} />; }
