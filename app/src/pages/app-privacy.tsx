// The privacy policy. Its words are in ../privacy-text.ts, because the website shows the same ones.
import { View } from "react-native";
import { Button } from "../parts/button.tsx";
import { Screen } from "../parts/screen.tsx";
import { PAD } from "../parts/theme.ts";
import { Quiet } from "../parts/words.tsx";
import { CHANGED, LEAD, PRIVACY, TITLE } from "../privacy-text.ts";
import { CONTACT } from "../settings.ts";
import { SETTINGS } from "../texts.ts";
import { openAddress, Reading } from "./reading.tsx";

export function AppPrivacyPage() {
  return (
    <Screen title={TITLE} back>
      <Reading parts={[{ title: "", text: LEAD }, ...PRIVACY]} />
      <View style={{ alignItems: "flex-start", gap: 28, padding: PAD }}>
        <Button label={SETTINGS.contact} hint={SETTINGS.contactHint} onPress={() => openAddress(CONTACT)} />
        <Quiet>{SETTINGS.changed(CHANGED)}</Quiet>
      </View>
    </Screen>
  );
}
