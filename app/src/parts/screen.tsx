// The frame of a page: a head with its title, room for the phone's own bars, and what stands below it. The keyboard never covers a field.
import { router, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { type ReactNode, type Ref, useContext } from "react";
import { KeyboardAvoidingView, ScrollView, type TextInstance, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { WORDS } from "../texts.ts";
import { IconButton } from "./button.tsx";
import { headOf, PAD, useTheme } from "./theme.ts";
import { Heading } from "./words.tsx";

export interface ScreenProps {
  /** "" for a page whose title stands on a wall of its own. Without back and right, the head then begins with `under`: the box of Search */
  title: string;
  /** Shows a button that leads back */
  back?: boolean | undefined;
  /** wall: in the colour of a song or a list. With a title on it the colour fades into the page. Without one, a board or a stage goes on below it */
  head?: "plain" | "wall" | undefined;
  /** The wall of head="wall", 0 to 5 */
  wall?: number | undefined;
  /** false: the page brings its own list that scrolls. Otherwise the frame scrolls */
  scroll?: boolean | undefined;
  /** At the right end of the head, such as the wheel of the Library */
  right?: ReactNode;
  /** The title, for whoever leads the screen reader to it */
  heading?: Ref<TextInstance> | undefined;
  /** In the head, below the title: a search box, or how many songs there are */
  under?: ReactNode;
  children?: ReactNode;
}

/** The room that the phone's own bars take */
export const useEdges = () => useContext(SafeAreaInsetsContext) ?? { top: 0, bottom: 0, left: 0, right: 0 };

/** Is this page in sight, with no other one on top? Always yes outside of the pages, as in a panel */
function useInSight(): boolean {
  try { return useIsFocused(); } catch { return true; }
}

const goBack = () => { if (router.canGoBack()) router.back(); else router.replace("/"); };

export function Screen({ title, back = false, head = "plain", wall = 0, scroll = true, right, heading, under, children }: ScreenProps) {
  const theme = useTheme();
  const edges = useEdges();
  const inSight = useInSight();
  const top = title !== "" || back || !!right;
  const words = theme.text; // on a wall too: onWall is the same colour
  const ground = head === "plain" ? { backgroundColor: theme.page } : title === "" ? { backgroundColor: theme.wall(wall) } : headOf(theme, wall);
  return (
    <View style={{ flex: 1, backgroundColor: theme.page }}>
      {inSight && <StatusBar style={!theme.dark ? "dark" : "light"} />}
      <View style={[{ paddingTop: edges.top }, ground]}>
        {top && <View style={{ flexDirection: "row", alignItems: "flex-start", paddingLeft: back ? 4 : PAD, paddingRight: right ? 4 : PAD }}>
          {back && <IconButton icon="back" label={WORDS.back} colour={words} onPress={goBack} style={{ marginTop: 4 }} />}
          <View style={{ flex: 1, minHeight: 56, justifyContent: "center", paddingVertical: 9, paddingLeft: back ? 4 : 0 }}>
            {/* ref goes on to the Text of the heading, which is all that a heading is */}
            {title !== "" && <Heading style={{ color: words }} {...(heading && { ref: heading })}>{title}</Heading>}
          </View>
          {right && <View style={{ marginTop: 4 }}>{right}</View>}
        </View>}
        {under && <View style={{ paddingHorizontal: PAD, paddingTop: top ? 0 : 8, paddingBottom: PAD }}>{under}</View>}
      </View>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        {scroll ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: edges.bottom + PAD }}>{children}</ScrollView> : children}
      </KeyboardAvoidingView>
    </View>
  );
}
