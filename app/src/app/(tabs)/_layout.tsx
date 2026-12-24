// The three tabs. The mini-player stands above their bar, on every page.
import { BottomTabBar, Tabs } from "expo-router/js-tabs";
import { Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "../../parts/icon.tsx";
import { useTheme } from "../../parts/theme.ts";
import { MiniPlayer } from "../../player/mini.tsx";
import { WORDS } from "../../texts.ts";

const ICON = 28; // height of a tab's icon with the yellow behind it
const LINE = 16; // of its name, at the phone's normal size of letters

export default function TabsLayout() {
  const theme = useTheme();
  const { bottom } = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const tab = (title: string, icon: IconName) => ({
    title,
    tabBarAccessibilityLabel: title,
    tabBarIcon: ({ focused }: { focused: boolean }) => (
      <View style={{ width: 56, height: ICON, borderRadius: ICON / 2, alignItems: "center", justifyContent: "center", backgroundColor: focused ? theme.yellow : "transparent" }}>
        <Icon name={icon} size={24} colour={focused ? theme.onYellow : theme.quiet} />
      </View>
    ),
    tabBarLabel: ({ focused }: { focused: boolean }) => (
      <Text maxFontSizeMultiplier={2} numberOfLines={1} style={{ fontSize: 12, lineHeight: LINE, fontWeight: focused ? "700" : "400", color: focused ? theme.text : theme.quiet }}>{title}</Text>
    ),
  });
  // The bar grows with the phone's letters. By itself it would cut them off
  const height = 14 + ICON + LINE * Math.min(Math.max(fontScale, 1), 2) + bottom;
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarStyle: { height, elevation: 0 } }} tabBar={(props) => <><MiniPlayer /><BottomTabBar {...props} /></>}>
      <Tabs.Screen name="(home)" options={tab(WORDS.home, "home")} />
      <Tabs.Screen name="(search)" options={tab(WORDS.search, "search")} />
      <Tabs.Screen name="(library)" options={tab(WORDS.library, "library")} />
    </Tabs>
  );
}
