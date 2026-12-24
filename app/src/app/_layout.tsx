// The outermost layout: makes the app, then shows the tabs, with the player and Welcome over them.
import { Stack } from "expo-router";
import { useEffect, useState } from "react";
import { AppProvider } from "../app-context.tsx";
import type { App } from "../contracts.ts";
import { makeApp } from "../start.ts";

/** The page that Back leads to after a link */
export const unstable_settings = { anchor: "(tabs)" };

export default function Root() {
  const [app, setApp] = useState<App | null>(null);
  useEffect(() => {
    void makeApp().then((made) => {
      setApp(made);
      void made.songs.open();
    });
  }, []);
  if (!app) return null;
  return <AppProvider app={app}><Stack screenOptions={{ headerShown: false }} /></AppProvider>;
}
