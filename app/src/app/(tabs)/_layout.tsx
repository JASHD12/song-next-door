// The three tabs: the door of the app, the lens and the heart, as on the website. The mini-player stands above their bar, on every page.
import { BottomTabBar, Tabs } from "expo-router/js-tabs";
import { Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "../../parts/icon.tsx";
import { useTheme } from "../../parts/theme.ts";
import { MiniPlayer } from "../../player/mini.tsx";
import { WORDS } from "../../texts.ts";

const ICON = 32; // height of a tab's icon with the line over it, which says in another way than by its colour that the tab is open
const LINE = 16; // of its name, at the phone's normal size of letters

export default function TabsLayout() {
  const theme = useTheme();
  const { bottom } = useSafeAreaInsets();
  const { fontScale, width } = useWindowDimensions();
  /** How much its words may grow: "Your songs", 66 wide, has to fit into a third of the bar, which has edges */
  const largest = Math.min(2, (width / 3 - 16) / 66);
  const tab = (title: string, icon: IconName) => ({
    title,
    tabBarAccessibilityLabel: title,
    tabBarIcon: ({ focused }: { focused: boolean }) => (
      <View style={{ width: 56, height: ICON, alignItems: "center", justifyContent: "center" }}>
        {focused && <View style={{ position: "absolute", top: 0, width: 28, height: 3, borderRadius: 2, backgroundColor: theme.lamp }} />}
        <Icon name={icon} size={24} colour={focused ? theme.lamp : theme.quiet} />
      </View>
    ),
    tabBarLabel: ({ focused }: { focused: boolean }) => (
      <Text maxFontSizeMultiplier={largest} numberOfLines={1} style={{ fontSize: 12, lineHeight: LINE, fontWeight: focused ? "700" : "600", color: focused ? theme.lamp : theme.quiet }}>{title}</Text>
    ),
  });
  // The bar grows with the phone's letters. By itself it would cut them off
  const height = 14 + ICON + LINE * Math.min(Math.max(fontScale, 1), largest) + bottom;
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarStyle: { height, elevation: 0, backgroundColor: theme.card, borderTopColor: theme.line } }} tabBar={(props) => <><MiniPlayer /><BottomTabBar {...props} /></>}>
      <Tabs.Screen name="(home)" options={tab(WORDS.home, "door")} />
      <Tabs.Screen name="(search)" options={tab(WORDS.search, "search")} />
      <Tabs.Screen name="(library)" options={tab(WORDS.library, "heart")} />
    </Tabs>
  );
}
