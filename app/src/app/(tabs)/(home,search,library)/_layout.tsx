// Each tab has its own pile of pages, so a song opened in Search stays in Search.
import { Stack } from "expo-router";

/** A page that fails does not take the tabs with it */
export { Broken as ErrorBoundary } from "../../../broken.tsx";

/** The page that Back leads to after a link */
export const unstable_settings = { home: { anchor: "index" }, search: { anchor: "search" }, library: { anchor: "library" } };

export default function Pile() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
