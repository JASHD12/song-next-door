// The languages, as painted walls with their names in their own letters. Welcome and Settings let the listener choose among them.
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import type { Store } from "../contracts.ts";
import { LANGUAGES } from "../data.ts";
import { Icon } from "./icon.tsx";
import { useTheme } from "./theme.ts";

/** Their names in their own letters, by the codes of songs.json. The same as in site/src/start.tsx, and a test compares them */
export const OWN_NAMES: Record<string, string> = {
  hi: "हिन्दी", ta: "தமிழ்", pa: "ਪੰਜਾਬੀ", te: "తెలుగు", ml: "മലയാളം", ur: "اردو", bn: "বাংলা", hr: "हरियाणवी", kn: "ಕನ್ನಡ", mr: "मराठी", gu: "ગુજરાતી", or: "ଓଡ଼ିଆ", as: "অসমীয়া", bh: "भोजपुरी", ra: "राजस्थानी",
};

/** For a name without letters of its own: "International" is too long for a house in the usual size, and may not break */
export const ALONE = { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.6 };

/** The codes that the listener has chosen, the first choice first. The setting `languages` holds them with commas between them: "hi,ta" */
export function chosenLanguages(store: Pick<Store, "setting">): string[] {
  const codes = new Set((store.setting("languages") ?? "").split(","));
  return [...codes].filter((code) => LANGUAGES.some(([known]) => known === code));
}

export const keepLanguages = (store: Pick<Store, "set">, codes: string[]): Promise<void> => store.set("languages", codes.length ? codes.join(",") : null);

/** Several can be chosen. value: their codes. A chosen house is painted the other way round, and has a tick */
export function Languages({ value, onChange }: { value: string[]; onChange: (codes: string[]) => void }) {
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const least = 104 * Math.min(Math.max(fontScale, 1), 2);
  return (
    <View style={styles.street}>
      {LANGUAGES.map(([code, name], i) => {
        const on = value.includes(code);
        const [ground, paint] = on ? [theme.onWall, theme.wall(i)] : [theme.wall(i), theme.onWall];
        const own = OWN_NAMES[code];
        return (
          <Pressable
            key={code}
            accessibilityRole="checkbox"
            accessibilityLabel={name}
            accessibilityState={{ checked: on }}
            onPress={() => onChange(on ? value.filter((other) => other !== code) : [...value, code])}
            style={({ pressed }) => [styles.house, { flexBasis: least, backgroundColor: ground, opacity: pressed ? 0.8 : 1 }]}
          >
            <View style={styles.tick}>{on && <Icon name="check" size={20} colour={paint} />}</View>
            <Text maxFontSizeMultiplier={2} {...(own ? {} : ALONE)} style={[styles.own, !own && styles.alone, { color: paint }]}>{own ?? name}</Text>
            {own && <Text maxFontSizeMultiplier={2} style={[styles.name, { color: paint }]}>{name}</Text>}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  street: { flexDirection: "row", flexWrap: "wrap", gap: 3 },
  /** Less room on the right: on a small phone "മലയാളം" would break in two */
  house: { flexGrow: 1, minHeight: 76, justifyContent: "flex-end", paddingLeft: 12, paddingRight: 6, paddingVertical: 10 },
  tick: { position: "absolute", top: 8, right: 8 },
  /** With the phone's largest letters, Hindi, Tamil and Punjabi stand out of their line. Android would cut them off there */
  own: { fontSize: 20, lineHeight: 30, fontWeight: "700", overflow: "visible" },
  name: { fontSize: 14, lineHeight: 19 },
  alone: { fontSize: 14 },
});
