// What stands in place of a page that has failed. It uses nothing of the app, because that may be what failed.
import type { ErrorBoundaryProps } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useTheme } from "./parts/theme.ts";
import { WORDS } from "./texts.ts";

export function Broken({ retry }: ErrorBoundaryProps) {
  const theme = useTheme();
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 24, backgroundColor: theme.page }}>
      <Text accessibilityRole="alert" maxFontSizeMultiplier={2} style={{ color: theme.text, fontSize: 18, textAlign: "center" }}>{WORDS.broken}</Text>
      <Pressable accessibilityRole="button" onPress={() => void retry()} style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: 24, borderRadius: 8, backgroundColor: theme.yellow }}>
        <Text maxFontSizeMultiplier={2} style={{ color: theme.onYellow, fontSize: 17, fontWeight: "700" }}>{WORDS.tryAgain}</Text>
      </Pressable>
    </View>
  );
}
