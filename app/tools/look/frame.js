// The phone around the app: the room for its own bars, and the clock in the colour that the page asks for. Takes the place of expo-status-bar and of
// the part of react-native-safe-area-context that measures.
import { createElement, useEffect } from "react";
import { View } from "react-native-web";

const EDGES = { top: 28, bottom: 20, left: 0, right: 0 };

export function NativeSafeAreaProvider({ children, style, onInsetsChange, ref }) {
  useEffect(() => {
    const tell = () => onInsetsChange({ nativeEvent: { insets: EDGES, frame: { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight } } });
    tell();
    window.addEventListener("resize", tell);
    return () => window.removeEventListener("resize", tell);
  }, [onInsetsChange]);
  return createElement(View, { ref, style }, children);
}

export function StatusBar({ style = "auto" }) {
  useEffect(() => globalThis.look.bar(style), [style]);
  return null;
}
export const setStatusBarStyle = globalThis.look.bar;
