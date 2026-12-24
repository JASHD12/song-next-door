// The question if the app may tell us about likes and skips. Section 7.5 of HANDOVER-APP.md has its words.
import { StyleSheet, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import { Button } from "../parts/button.tsx";
import { Body, Heading } from "../parts/words.tsx";
import { CLIPS } from "../texts.ts";

/**
 * Nothing is chosen until the listener has answered, and both buttons look the same: Apple wants a clear yes. Later, in Settings,
 * the answer that holds is marked. onAnswer comes when the answer is stored; if the phone cannot store it, it stays as it was.
 */
export function Question({ onAnswer }: { onAnswer: () => void }) {
  const { store } = useApp();
  useWatch(store);
  const sent = store.setting("send");
  const answer = (send: "yes" | "no") => { store.set("send", send).then(onAnswer, () => { /* a second tap tries again */ }); };
  return (
    <View style={styles.question}>
      <Heading level={2}>{CLIPS.question}</Heading>
      <Body>{CLIPS.why}</Body>
      <Button label={CLIPS.yes} selected={sent === "yes"} onPress={() => answer("yes")} />
      <Button label={CLIPS.no} selected={sent === "no"} onPress={() => answer("no")} />
    </View>
  );
}

const styles = StyleSheet.create({ question: { gap: 12 } });
