// The outermost layout: the letters of the painted titles, the app itself, and the pile with the tabs, the player and Welcome.
import { useFonts } from "expo-font";
import { DefaultTheme, router, Stack, ThemeProvider, usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { AppProvider, useApp } from "../app-context.tsx";
import type { App } from "../contracts.ts";
import { useHere } from "../go.ts";
import { useTheme } from "../parts/theme.ts";
import { makeApp } from "../start.ts";

export { Broken as ErrorBoundary } from "../broken.tsx";

/** The page that Back leads to after a link */
export const unstable_settings = { anchor: "(tabs)" };

export default function Root() {
  const theme = useTheme();
  const [app, setApp] = useState<App | null>(null);
  // Phones cannot set how wide the letters of a font are, so there are three. If they fail, the phone's own letters do
  const [letters, noLetters] = useFonts({
    "Anek-75": require("../../assets/fonts/Anek-75.ttf"), "Anek-100": require("../../assets/fonts/Anek-100.ttf"), "Anek-125": require("../../assets/fonts/Anek-125.ttf"),
  });
  useEffect(() => void makeApp().then(setApp), []);
  const colours = { ...DefaultTheme.colors, primary: theme.text, background: theme.page, card: theme.page, text: theme.text, border: theme.line };
  return (
    <ThemeProvider value={{ ...DefaultTheme, dark: theme.dark, colors: colours }}>
      <StatusBar style="auto" />
      {app && (letters || noLetters) ? <AppProvider app={app}><Pages /></AppProvider> : <View style={{ flex: 1, backgroundColor: theme.page }} />}
    </ThemeProvider>
  );
}

/** Drawn as soon as the listener's library is open. The songs come after that, so that nobody waits for them to see Home */
function Pages() {
  const app = useApp();
  const [opened] = useState(usePathname());
  useHere();
  useEffect(() => {
    // Whoever comes by a link sees the song first. Then Welcome waits for the next start
    if (opened === "/" && app.store.setting("welcome") !== "done") router.push("/welcome");
    const drawn = setTimeout(() => {
      void app.songs.open();
      void app.artists.open();
      void app.switches.ask();
    }, 0);
    return () => clearTimeout(drawn);
  }, [app, opened]);
  return (
    // Every touch keeps the visit alive: section 6.6 of HANDOVER-APP.md
    <View style={{ flex: 1 }} onTouchStart={() => app.visit.tap()}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="player" options={{ animation: "slide_from_bottom" }} />
        <Stack.Screen name="welcome" options={{ animation: "none" }} />
      </Stack>
    </View>
  );
}
