// What the app is made of, with the licence of each part. The list is in ../licences.ts, and a tool writes it.
import { useState } from "react";
import { FlatList, Pressable, StyleSheet } from "react-native";
import { type Licence, LICENCES } from "../licences.ts";
import { Panel } from "../parts/panel.tsx";
import { Screen, useEdges } from "../parts/screen.tsx";
import { PAD, TARGET, useTheme } from "../parts/theme.ts";
import { Body, Quiet } from "../parts/words.tsx";
import { ABOUT, SETTINGS } from "../texts.ts";

export function LicencesPage() {
  const theme = useTheme();
  const edges = useEdges();
  const [open, setOpen] = useState<Licence | null>(null);
  return (
    <Screen title={SETTINGS.licences} back scroll={false}>
      <FlatList
        data={LICENCES}
        keyExtractor={({ name, version }) => `${name} ${version}`}
        contentContainerStyle={{ paddingBottom: edges.bottom + PAD }}
        ListHeaderComponent={<Body style={styles.head}>{ABOUT.licences}</Body>}
        renderItem={({ item }) => {
          const { name, version, licence } = item;
          return (
            <Pressable
              accessibilityRole="button" accessibilityLabel={`${name} ${version}, ${licence}`} accessibilityHint={ABOUT.showsLicence} onPress={() => setOpen(item)}
              style={({ pressed }) => [styles.line, { borderColor: theme.line, backgroundColor: pressed ? theme.soft : theme.page }]}
            >
              <Body>{name}</Body>
              <Quiet>{[version, licence].filter(Boolean).join(" · ")}</Quiet>
            </Pressable>
          );
        }}
      />
      {open && <Panel title={open.name} onClose={() => setOpen(null)}><Body selectable style={styles.text}>{open.text}</Body></Panel>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: PAD, paddingBottom: 12 },
  line: { minHeight: TARGET, justifyContent: "center", paddingHorizontal: PAD, paddingVertical: 8, borderTopWidth: 1 },
  text: { paddingHorizontal: PAD, lineHeight: 24 },
});
