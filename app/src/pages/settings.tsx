// Settings: the choices of Welcome once more, what the app may send, the library as a file, and what there is to know about the app.
import Constants from "expo-constants";
import { router } from "expo-router";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Platform, Pressable, StyleSheet, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import { Question, UsualApp } from "../apple/parts.tsx";
import type { Kept, Key, Store } from "../contracts.ts";
import { Button } from "../parts/button.tsx";
import { Icon } from "../parts/icon.tsx";
import { chosenLanguages, keepLanguages, Languages } from "../parts/languages.tsx";
import { Panel } from "../parts/panel.tsx";
import { Screen } from "../parts/screen.tsx";
import { PAD, ROUND, TARGET, useTheme } from "../parts/theme.ts";
import { Body, Heading, Quiet } from "../parts/words.tsx";
import { TITLE } from "../privacy-text.ts";
import { BUILD, CONTACT, ONE_TAP } from "../settings.ts";
import { pickFile, saveToPhone } from "../store/file.ts";
import { SETTINGS, STORE, WORDS } from "../texts.ts";
import { findsOf } from "./finds.ts";
import { Line, openAddress } from "./reading.tsx";

/** What the phone cannot store stays as it was, and the page shows that. A second tap tries again */
const quietly = (work: Promise<void>): void => { work.catch(() => {}); };

export function SettingsPage() {
  const { store, player } = useApp();
  useWatch(store, player);
  const send = store.setting("send");
  return (
    <Screen title={WORDS.settings} back>
      <Group title={SETTINGS.languages} hint={SETTINGS.languagesHint}>
        <Languages value={chosenLanguages(store)} onChange={(codes) => quietly(keepLanguages(store, codes))} />
      </Group>
      {ONE_TAP && (
        <Group title={SETTINGS.usualApp} hint={SETTINGS.usualAppHint}>
          <View style={styles.inside}><UsualApp value={store.setting("usual_app")} onChange={(name) => quietly(store.set("usual_app", name))} /></View>
        </Group>
      )}
      <View style={[styles.group, styles.inside]}>
        <Question onAnswer={() => { /* the page watches the store */ }} />
        <Body accessibilityLiveRegion="polite">{send === "yes" ? SETTINGS.sends : send === "no" ? SETTINGS.sendsNot : SETTINGS.noAnswer}</Body>
      </View>
      {player.on && (
        <Group title={SETTINGS.data}>
          <SaveData on={store.setting("save_data") === "yes"} onChange={(on) => quietly(store.set("save_data", on ? "yes" : null))} />
        </Group>
      )}
      <YourLibrary />
      <Group title={SETTINGS.app}>
        <View>
          <Line title={SETTINGS.about} onPress={() => router.push("/about")} />
          <Line title={TITLE} onPress={() => router.push("/app-privacy")} />
          <Line title={SETTINGS.licences} onPress={() => router.push("/licences")} />
          <Line title={SETTINGS.contact} under={SETTINGS.contactHint} onPress={() => openAddress(CONTACT)} />
        </View>
        <Quiet style={styles.inside}>{SETTINGS.version(Constants.expoConfig?.version ?? "", BUILD)}</Quiet>
      </Group>
    </Screen>
  );
}

/** Walls and lines in it reach the sides of the screen. Everything else goes into styles.inside */
function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <View style={[styles.inside, styles.head]}>
        <Heading level={2}>{title}</Heading>
        {hint && <Quiet>{hint}</Quiet>}
      </View>
      {children}
    </View>
  );
}

function SaveData({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="switch" accessibilityLabel={SETTINGS.saveData} accessibilityHint={SETTINGS.saveDataHint} accessibilityState={{ checked: on }} onPress={() => onChange(!on)}
      style={({ pressed }) => [styles.switch, styles.inside, pressed && { backgroundColor: theme.soft }]}
    >
      <View style={[styles.box, { borderColor: theme.text, backgroundColor: on ? theme.text : theme.card }]}>{on && <Icon name="check" size={20} colour={theme.page} />}</View>
      <View style={styles.rest}>
        <Body>{SETTINGS.saveData}</Body>
        <Quiet>{SETTINGS.saveDataHint}</Quiet>
      </View>
    </Pressable>
  );
}

/** song-next-door-2026-12-24.json, with the day on this phone */
const fileName = (day: Date): string => `song-next-door-${[day.getFullYear(), day.getMonth() + 1, day.getDate()].map((n) => String(n).padStart(2, "0")).join("-")}.json`;

/** What is in the library, to say afterwards what has come from a file. songs: how many are in playlists */
async function look(store: Store) {
  const keys = (songs: Kept[]) => new Set(songs.map(({ key }) => key));
  const playlists = await store.playlists();
  return { likes: keys(await store.likes()), history: keys(await store.history()), playlists: playlists.length, songs: playlists.reduce((sum, { count }) => sum + count, 0) };
}
/** How many are new. The history has room for 200, so new songs can take the place of old ones and its length stays the same */
const fresh = (now: Set<Key>, before: Set<Key>): number => [...now].filter((key) => !before.has(key)).length;

type Act = "save" | "restore" | "clear";

function YourLibrary() {
  const app = useApp();
  const { store, visit } = app;
  const [doing, setDoing] = useState<Act | null>(null);
  const [said, setSaid] = useState<{ of: Act; text: string } | null>(null);
  const [asking, setAsking] = useState(false);
  const running = useRef(false); // a second tap can come before the page is drawn again

  /** One thing at a time: the phone has only one window for sharing or choosing a file. work ends with what there is to say, "" for nothing */
  async function run(of: Act, work: () => Promise<string>) {
    if (running.current) return;
    // The store is only in memory then: a file of it would be empty, and what is added or cleared would be as before at the next start
    if (store.trouble === "newer" || store.trouble === "closed") return setSaid({ of, text: `${SETTINGS.notNow[of]} ${STORE[store.trouble]}` });
    running.current = true;
    setDoing(of);
    setSaid(null);
    // An error is not the same as a wrong file: whoever reads "not a saved library" may throw a good one away
    setSaid({ of, text: await work().catch(() => SETTINGS.failed) });
    setDoing(null);
    running.current = false;
  }

  async function save(): Promise<string> {
    await saveToPhone(await store.save(), fileName(new Date()));
    return ""; // nobody tells us if the file was sent somewhere
  }

  async function restore(): Promise<string> {
    const text = await pickFile();
    if (text === null) return "";
    const before = await look(store);
    if (!(await store.restore(text))) return `${SETTINGS.noLibrary} ${SETTINGS.unchanged}`;
    const after = await look(store);
    return SETTINGS.added({ likes: fresh(after.likes, before.likes), playlists: after.playlists - before.playlists, songs: after.songs - before.songs, history: fresh(after.history, before.history) });
  }

  async function clear(): Promise<string> {
    await store.clearHistory();
    visit.forget(); // or Home would still say "Next after" the last song
    findsOf(app).forget();
    return SETTINGS.cleared;
  }

  const all: [of: Act, label: string, hint: string, onPress: () => void][] = [
    ["save", SETTINGS.save, SETTINGS.saveHint, () => void run("save", save)],
    ["restore", SETTINGS.restore, SETTINGS.restoreHint, () => void run("restore", restore)],
    ["clear", SETTINGS.clear, SETTINGS.clearHint, () => setAsking(true)],
  ];
  return (
    <Group title={SETTINGS.library}>
      {all.map(([of, label, hint, onPress]) => (
        <View key={of} style={[styles.inside, styles.act]}>
          <Button label={label} hint={hint} busy={doing === of} disabled={doing !== null && doing !== of} onPress={onPress} />
          <Quiet>{hint}</Quiet>
          <Said text={said?.of === of ? said.text : ""} />
        </View>
      ))}
      {asking && (
        <Panel title={SETTINGS.clearAsk} onClose={() => setAsking(false)}>
          <View style={[styles.inside, styles.act]}>
            <Body>{SETTINGS.clearText}</Body>
            <Button label={SETTINGS.clearYes} onPress={() => { setAsking(false); void run("clear", clear); }} />
            <Button label={SETTINGS.clearNo} onPress={() => setAsking(false)} />
          </View>
        </Panel>
      )}
    </Group>
  );
}

/** What came of a tap. The screen reader says it by itself: Android because of the live region, an iPhone because we ask it to */
function Said({ text }: { text: string }) {
  useEffect(() => { if (text && Platform.OS === "ios") AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue: true }); }, [text]);
  return <View accessibilityLiveRegion="polite">{text !== "" && <Body style={styles.said}>{text}</Body>}</View>;
}

const styles = StyleSheet.create({
  group: { gap: 12, paddingBottom: 32 },
  /** From the sides as far as every text, and not too wide to read on a tablet */
  inside: { paddingHorizontal: PAD, maxWidth: 704 },
  head: { gap: 4 },
  act: { gap: 8 },
  said: { fontWeight: "700" },
  switch: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: TARGET },
  box: { width: 28, height: 28, borderWidth: 2, borderRadius: ROUND, alignItems: "center", justifyContent: "center" },
  rest: { flex: 1 },
});
