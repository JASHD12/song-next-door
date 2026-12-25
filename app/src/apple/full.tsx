// "Open in app": the way into the music app that the listener uses already. Section 7.6 of HANDOVER-APP.md.
// On the page itself no service is ever named, because Apple's clip and cover stand beside this button. The names are only on
// the panel, which covers everything and shows nothing of Apple's.
import { type ReactNode, useState } from "react";
import { Pressable, type StyleProp, StyleSheet, useWindowDimensions, View, type ViewStyle } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import type { Kept } from "../contracts.ts";
import { Button } from "../parts/button.tsx";
import { Icon } from "../parts/icon.tsx";
import { Panel } from "../parts/panel.tsx";
import { PAD, ROUND, TARGET, useTheme } from "../parts/theme.ts";
import { Body, Quiet } from "../parts/words.tsx";
import { ONE_TAP } from "../settings.ts";
import { CLIPS, WORDS } from "../texts.ts";
import { appLinks, APPS, usualLink } from "./apps.ts";
import { leave } from "./leave.ts";

/** The button, with its panel. Needs nothing but the song as it was stored, so it works for one that has left our list too. onOpen: another app opens */
export function OpenFull({ song, wall, quiet = false, style, onOpen }: { song: Kept; wall: number; /** Only words, on a card, where Like and Skip come first */ quiet?: boolean | undefined; style?: StyleProp<ViewStyle>; onOpen?: (() => void) | undefined }) {
  const { clips, store } = useApp();
  const [asking, setAsking] = useState(false);
  const open = (address: string) => {
    onOpen?.();
    void leave(address);
  };
  const tap = () => {
    clips.stop();
    const badge = clips.track(Number(song.key.slice(2)))?.link;
    const usual = ONE_TAP && usualLink(store.setting("usual_app") ?? "", song, badge);
    if (usual) open(usual);
    else setAsking(true);
  };
  return (
    <>
      <Button kind={quiet ? "quiet" : "wall"} wall={wall} label={WORDS.openFull} says={CLIPS.openFullOf(song.title)} style={style} onPress={tap} />
      {asking && <OtherApps song={song} wall={wall} onChoose={open} onClose={() => setAsking(false)} />}
    </>
  );
}

/** Never put a cover, a clip or a badge on this panel */
function OtherApps({ song, wall, onChoose, onClose }: { song: Kept; wall: number; onChoose: (address: string) => void; onClose: () => void }) {
  const { store, switches } = useApp();
  useWatch(switches);
  const [remember, setRemember] = useState(false);
  const choose = (name: string, address: string) => {
    if (remember) store.set("usual_app", name).catch(() => { /* not remembered: then the panel asks again */ });
    onChoose(address);
    onClose();
  };
  return (
    <Panel title={song.title} wall={wall} onClose={onClose}>
      <View style={styles.panel}>
        {song.singers[0] && <Body>{song.singers[0]}</Body>}
        <Quiet>{CLIPS.searches}</Quiet>
        <Apps>{appLinks(song, switches.clips).map(([name, address]) => <Button key={name} label={name} onPress={() => choose(name, address)} />)}</Apps>
        {/* While the panel always asks, there is nothing to remember */}
        {ONE_TAP && <Remember on={remember} onChange={setRemember} />}
      </View>
    </Panel>
  );
}

function Remember({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={CLIPS.remember} accessibilityHint={CLIPS.change} accessibilityState={{ checked: on }} onPress={() => onChange(!on)} style={styles.remember}>
      <View style={[styles.box, { borderColor: theme.text, backgroundColor: on ? theme.text : theme.card }]}>{on && <Icon name="check" size={20} colour={theme.page} />}</View>
      <View style={styles.words}>
        <Body>{CLIPS.remember}</Body>
        <Quiet>{CLIPS.change}</Quiet>
      </View>
    </Pressable>
  );
}

/** Buttons with the names of apps: two beside each other, or one below the other when the phone's text is large */
function Apps({ children }: { children: ReactNode[] }) {
  const width = useWindowDimensions().fontScale > 1.3 ? "100%" : "45%";
  return <View style={styles.apps}>{children.map((button, i) => <View key={i} style={[styles.app, { flexBasis: width }]}>{button}</View>)}</View>;
}

/** The usual app, for Welcome and Settings. value: what `usual_app` holds. "" and undefined: "Ask me each time" */
export function UsualApp({ value, onChange }: { value: string | undefined; onChange: (name: string) => void }) {
  return (
    <Apps>{[...APPS, ""].map((name) => <Button key={name} label={name || CLIPS.askEachTime} selected={name === (value ?? "")} onPress={() => onChange(name)} />)}</Apps>
  );
}

const styles = StyleSheet.create({
  panel: { padding: PAD, gap: 12 },
  apps: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  app: { flexGrow: 1 },
  remember: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: TARGET },
  box: { width: 28, height: 28, borderWidth: 2, borderRadius: ROUND, alignItems: "center", justifyContent: "center" },
  words: { flex: 1 },
});
