// Says what was wrong with the library when the app started. Nearly always there is nothing to say.
import { View } from "react-native";
import { useApp } from "../app-context.tsx";
import { BIG, PAD, useTheme } from "../parts/theme.ts";
import { Body } from "../parts/words.tsx";
import { STORE } from "../texts.ts";

/** For the top of Home */
export function StoreTrouble() {
  const { trouble } = useApp().store;
  const { card, lamp } = useTheme();
  if (!trouble) return null;
  return <View accessible accessibilityRole="alert" style={{ backgroundColor: card, borderWidth: 1, borderColor: lamp, borderRadius: BIG, padding: PAD }}><Body>{STORE[trouble]}</Body></View>;
}
