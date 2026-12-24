// The phone around the app: the room for its own bars, and the clock in the colour that the page asks for. Takes the place of expo-status-bar, of
// the part of expo-router that measures this room, which says "none" in every browser, and of expo-constants, which does not know a phone's build there.
import Constants from "expo-constants";
import { createElement, useEffect, useId } from "react";
import { SafeAreaFrameContext, SafeAreaInsetsContext } from "react-native-safe-area-context";
import { useColorScheme, useWindowDimensions, View } from "react-native-web";

const EDGES = { top: 28, bottom: 20, left: 0, right: 0 };

export function SafeAreaProvider({ children, style }) {
  const { width, height } = useWindowDimensions();
  const inside = createElement(SafeAreaInsetsContext.Provider, { value: EDGES }, children);
  return createElement(View, { style: [{ flex: 1 }, style] }, createElement(SafeAreaFrameContext.Provider, { value: { x: 0, y: 0, width, height } }, inside));
}

export default { ...Constants, expoConfig: { ...Constants.expoConfig, android: { versionCode: 1 }, ios: { buildNumber: "1" } } };

/** As on a phone the last one on the page decides, and the one before it as soon as that one is gone */
const styles = new Map();
const show = () => globalThis.look.bar([...styles.values()].at(-1) ?? "dark");
export function StatusBar({ style = "auto" }) {
  const me = useId();
  const dark = useColorScheme() === "dark";
  const now = style === "auto" ? (dark ? "light" : "dark") : style;
  useEffect(() => { styles.set(me, now); show(); }, [me, now]);
  useEffect(() => () => { styles.delete(me); show(); }, [me]);
  return null;
}
