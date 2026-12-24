// The phone around the app: the room for its own bars, and the clock in the colour that the page asks for. Takes the place of expo-status-bar and of
// the part of expo-router that measures this room, which says "none" in every browser.
import { createElement, useEffect } from "react";
import { SafeAreaFrameContext, SafeAreaInsetsContext } from "react-native-safe-area-context";
import { useWindowDimensions, View } from "react-native-web";

const EDGES = { top: 28, bottom: 20, left: 0, right: 0 };

export function SafeAreaProvider({ children, style }) {
  const { width, height } = useWindowDimensions();
  const inside = createElement(SafeAreaInsetsContext.Provider, { value: EDGES }, children);
  return createElement(View, { style: [{ flex: 1 }, style] }, createElement(SafeAreaFrameContext.Provider, { value: { x: 0, y: 0, width, height } }, inside));
}

export function StatusBar({ style = "auto" }) {
  useEffect(() => globalThis.look.bar(style), [style]);
  return null;
}
export const setStatusBarStyle = globalThis.look.bar;
