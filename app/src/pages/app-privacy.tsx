// Privacy. The words are in ../privacy-text.ts, because the website shows the same ones.
import { View } from "react-native";
import { Screen } from "../parts/screen.tsx";
import { PAD } from "../parts/theme.ts";
import { Quiet } from "../parts/words.tsx";
import { CHANGED, LEAD, PRIVACY } from "../privacy-text.ts";
import { SETTINGS } from "../texts.ts";
import { Contact, Reading } from "./reading.tsx";

export function AppPrivacyPage() {
  return (
    <Screen title={SETTINGS.privacy} back>
      <Reading parts={[{ title: "", text: LEAD }, ...PRIVACY]} />
      <View style={{ alignItems: "flex-start", gap: 28, padding: PAD }}>
        <Contact />
        <Quiet>{SETTINGS.changed(CHANGED)}</Quiet>
      </View>
    </Screen>
  );
}
