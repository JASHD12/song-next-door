// About: what the app is, where songs and picks come from, and whom we thank. Its numbers are those of docs/results.json, and a test compares them.
import { StyleSheet, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import { Button } from "../parts/button.tsx";
import { Screen } from "../parts/screen.tsx";
import { PAD } from "../parts/theme.ts";
import { ABOUT, SETTINGS } from "../texts.ts";
import { openAddress, Reading } from "./reading.tsx";

const SOURCES = { ListenBrainz: "https://listenbrainz.org", MusicBrainz: "https://musicbrainz.org", Wikidata: "https://www.wikidata.org" };

export function AboutPage() {
  const { switches, player, site } = useApp();
  useWatch(switches, player);
  return (
    <Screen title={SETTINGS.about} back>
      <Reading
        parts={[
          { title: "", text: [`${ABOUT.what} ${switches.clips ? ABOUT.clip : ABOUT.noClip}`, ABOUT.free] },
          { title: ABOUT.songs, text: [ABOUT.known, ...(site ? [ABOUT.chart] : []), ...(player.on ? [ABOUT.artists] : [])] },
          { title: ABOUT.picks, text: [ABOUT.learned, [ABOUT.clues, ABOUT.visit, ABOUT.sides, ABOUT.chance, ABOUT.offline], ABOUT.tested, ABOUT.weaker] },
          { title: ABOUT.thanks, text: [[ABOUT.data, ...(switches.clips ? [ABOUT.apple] : []), ABOUT.letters, ABOUT.code]] },
        ]}
      />
      <View style={styles.sources}>
        {Object.entries(SOURCES).map(([name, address]) => <Button key={name} label={name} hint={ABOUT.opens} onPress={() => openAddress(address)} />)}
      </View>
      <Reading parts={[{ title: "", text: [ABOUT.notConnected, ABOUT.marks] }]} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sources: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: PAD, paddingVertical: 20 },
});
