// The first start: three questions, one after the other, and each can be skipped. Section 7.1 of HANDOVER-APP.md has them.
// They need nothing but the phone's own store, so nobody waits here for the songs. The app's name for "done" is in the setting `welcome`:
// whoever leaves before the last question sees this page again at the next start.
import { router, Stack, useFocusEffect, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, BackHandler, type HostInstance, ScrollView, StyleSheet, View } from "react-native";
import { useApp } from "../app-context.tsx";
import { Question, UsualApp } from "../apple/parts.tsx";
import type { Setting } from "../contracts.ts";
import { Button } from "../parts/button.tsx";
import { Door, Nameplate } from "../parts/door.tsx";
import { chosenLanguages, keepLanguages, Languages } from "../parts/languages.tsx";
import { useEdges } from "../parts/screen.tsx";
import { GAP, LIGHT, PAD, useTheme } from "../parts/theme.ts";
import { Body, Heading, Quiet } from "../parts/words.tsx";
import { ONE_TAP } from "../settings.ts";
import { WELCOME, WORDS } from "../texts.ts";

type Asking = "languages" | "app" | "question";

export function WelcomePage() {
  const { store, site } = useApp();
  const theme = useTheme();
  const edges = useEdges();
  const inSight = useIsFocused();

  // Without one tap the panel asks every time, and without a site nothing could be sent: then these two make no sense
  const questions: Asking[] = ["languages", ...(ONE_TAP ? ["app" as const] : []), ...(site ? ["question" as const] : [])];
  const [at, setAt] = useState(0);
  const asking = questions[at] ?? "languages";
  const last = at === questions.length - 1;

  // What was tapped shows at once, and is stored behind that. A phone that is full forgets it, but nobody gets stuck here
  const [languages, setLanguages] = useState(() => chosenLanguages(store));
  const [usual, setUsual] = useState(() => store.setting("usual_app"));
  const keep = (name: Setting, value: string) => void store.set(name, value).catch(() => {});

  const gone = useRef(false);
  const leave = () => {
    if (gone.current) return; // a second tap would lead one page further back
    gone.current = true;
    keep("welcome", "done");
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };
  const next = () => {
    if (asking === "question") keep("question", String(Date.now())); // no answer means no: section 7.5
    if (last) leave();
    else setAt(at + 1);
  };

  // Android's own Back leads one question back too. From the first one it leaves the page, as everywhere
  useFocusEffect(useCallback(() => {
    const listening = BackHandler.addEventListener("hardwareBackPress", () => {
      if (at > 0) setAt(at - 1);
      return at > 0;
    });
    return () => listening.remove();
  }, [at]));

  // A screen reader goes on at the new question, and not at the button at the foot of the old one
  const title = useRef<HostInstance>(null);
  const asked = useRef(at);
  useEffect(() => {
    if (asked.current !== at && title.current) AccessibilityInfo.sendAccessibilityEvent(title.current, "focus");
    asked.current = at;
  }, [at]);

  const answered = asking === "languages" ? languages.length > 0 : asking === "app" && usual !== undefined;
  return (
    <View style={{ flex: 1, backgroundColor: theme.page }}>
      {/* An iPhone's swipe from the edge would leave all questions at once */}
      <Stack.Screen options={{ gestureEnabled: at === 0 }} />
      {inSight && <StatusBar style="dark" />}
      <View style={[styles.top, { paddingTop: edges.top + 8, backgroundColor: theme.yellow }]}>
        <Nameplate />
        {questions.length > 1 && <Steps at={at} of={questions.length} />}
      </View>

      {/* Large letters need more than the screen, so the title goes up with the answers. Every question begins at its top */}
      <ScrollView key={asking} style={{ flex: 1 }} contentContainerStyle={styles.all}>
        <View style={[styles.head, { backgroundColor: theme.yellow }]}>
          <View ref={title} accessible accessibilityRole="header" accessibilityLabel={WELCOME.title[asking]}>
            <Heading accessibilityRole="none" style={{ color: theme.onYellow }}>{WELCOME.title[asking]}</Heading>
          </View>
          {WELCOME.more[asking] !== "" && <Body style={{ color: theme.onYellow }}>{WELCOME.more[asking]}</Body>}
        </View>
        {asking === "languages"
          ? <Languages value={languages} onChange={(codes) => { setLanguages(codes); void keepLanguages(store, codes).catch(() => {}); }} />
          : (
            <>
              <View style={styles.answers}>
                {asking === "app" ? <UsualApp value={usual} onChange={(name) => { setUsual(name); keep("usual_app", name); }} /> : <Question onAnswer={leave} />}
              </View>
              <Doors />
            </>
          )}
      </ScrollView>

      {/* Near the thumb. The way on says "Skip" until there is an answer. It is never louder than the two answers of the last question */}
      <View style={[styles.foot, { paddingBottom: edges.bottom + 12, borderColor: theme.line }]}>
        {at > 0 && <Button label={WORDS.back} icon="back" says={WELCOME.before} onPress={() => setAt(at - 1)} style={styles.way} />}
        <Button
          kind={answered ? "yellow" : "plain"} label={answered ? (last ? WORDS.done : WELCOME.next) : WORDS.skip} says={answered ? undefined : WELCOME.skip}
          onPress={next} style={[styles.way, styles.on]}
        />
      </View>
    </View>
  );
}

/** How many questions there are: a door for each. Those that were opened are filled, and it stands beside them in words */
function Steps({ at, of }: { at: number; of: number }) {
  const { yellow, onYellow } = useTheme();
  return (
    <View accessible accessibilityLabel={WELCOME.step(at + 1, of)} style={styles.steps}>
      <Quiet style={{ color: onYellow }}>{WELCOME.count(at + 1, of)}</Quiet>
      {Array.from({ length: of }, (_, i) => <Door key={i} width={16} frame={onYellow} wings={i < at ? onYellow : i === at ? LIGHT.card : yellow} />)}
    </View>
  );
}

/** The street of the app at the foot of a question, where the answers leave room */
function Doors() {
  const theme = useTheme();
  return (
    <View style={styles.doors}>
      {[0, 1, 2, 3, 4, 5].map((wall) => <View key={wall} style={[styles.wall, { backgroundColor: theme.wall(wall) }]}><Door width={32} frame={theme.onWall} wings={theme.foot(wall)} /></View>)}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, paddingHorizontal: PAD, paddingBottom: 8 },
  all: { flexGrow: 1 },
  head: { paddingHorizontal: PAD, paddingTop: 2, paddingBottom: PAD, gap: 10 },
  steps: { flexDirection: "row", alignItems: "center", gap: 4 },
  answers: { flexGrow: 1, padding: PAD },
  doors: { flexDirection: "row", gap: GAP },
  wall: { flex: 1, alignItems: "center", paddingTop: 12 },
  foot: { flexDirection: "row", gap: 8, paddingHorizontal: PAD, paddingTop: 12, borderTopWidth: 1 },
  /** Both are equally high, also when one of them is yellow */
  way: { minHeight: 54 },
  on: { flex: 1 },
});
