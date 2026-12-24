// The question if the app may tell us about likes and skips. Section 7.5 of HANDOVER-APP.md has its words.
import { useState } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import { Button } from "../parts/button.tsx";
import { Body, Heading } from "../parts/words.tsx";
import { CLIPS } from "../texts.ts";

/**
 * Nothing is chosen until the listener has answered, and both buttons look the same: Apple wants a clear yes. Later, in Settings,
 * the answer that holds is marked. onAnswer comes when the answer is stored; if the phone cannot store it, the question says so. A no counts
 * at once all the same (store.ts), a yes does not.
 */
export function Question({ onAnswer }: { onAnswer: () => void }) {
  const { store } = useApp();
  useWatch(store);
  const sent = store.setting("send");
  const [failed, setFailed] = useState("");
  const answer = (send: "yes" | "no") => {
    setFailed("");
    store.set("send", send).then(onAnswer, () => {
      const words = send === "no" ? CLIPS.noNotKept : CLIPS.notKept;
      setFailed(words);
      AccessibilityInfo.announceForAccessibilityWithOptions(words, { queue: true });
    });
  };
  return (
    <View style={styles.question}>
      <Heading level={2}>{CLIPS.question}</Heading>
      <Body>{CLIPS.why}</Body>
      <Button label={CLIPS.yes} selected={sent === "yes"} onPress={() => answer("yes")} />
      <Button label={CLIPS.no} selected={sent === "no"} onPress={() => answer("no")} />
      {failed !== "" && <Body>{failed}</Body>}
    </View>
  );
}

const styles = StyleSheet.create({ question: { gap: 12 } });
