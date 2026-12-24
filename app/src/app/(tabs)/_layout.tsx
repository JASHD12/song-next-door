// The three tabs. The mini-player stands above their bar, on every page.
import { BottomTabBar, Tabs } from "expo-router/js-tabs";
import { MiniPlayer } from "../../player/mini.tsx";
import { WORDS } from "../../texts.ts";

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <><MiniPlayer /><BottomTabBar {...props} /></>}>
      <Tabs.Screen name="(home)" options={{ title: WORDS.home }} />
      <Tabs.Screen name="(search)" options={{ title: WORDS.search }} />
      <Tabs.Screen name="(library)" options={{ title: WORDS.library }} />
    </Tabs>
  );
}
