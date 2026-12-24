// What the app is made of, with the licence of each part. The list is in ../licences.ts, and a tool writes it.
import { useState } from "react";
import { FlatList, StyleSheet } from "react-native";
import { type Licence, LICENCES } from "../licences.ts";
import { Panel } from "../parts/panel.tsx";
import { Screen, useEdges } from "../parts/screen.tsx";
import { PAD } from "../parts/theme.ts";
import { Body } from "../parts/words.tsx";
import { ABOUT, SETTINGS } from "../texts.ts";
import { Line } from "./reading.tsx";

export function LicencesPage() {
  const edges = useEdges();
  const [open, setOpen] = useState<Licence | null>(null);
  return (
    <Screen title={SETTINGS.licences} back scroll={false}>
      <FlatList
        data={LICENCES}
        keyExtractor={({ name, version }) => `${name} ${version}`}
        contentContainerStyle={{ paddingBottom: edges.bottom + PAD }}
        ListHeaderComponent={<Body style={styles.head}>{ABOUT.licences}</Body>}
        renderItem={({ item }) => <Line title={item.name} under={[item.version, item.licence].filter(Boolean).join(", ")} hint={ABOUT.showsLicence} onPress={() => setOpen(item)} />}
      />
      {open && <Panel title={open.name} onClose={() => setOpen(null)}><Body selectable style={styles.text}>{open.text}</Body></Panel>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: PAD, paddingBottom: PAD },
  text: { paddingHorizontal: PAD, lineHeight: 24 },
});
