// A line of a panel that can be tapped: in the menu of a song, and one for each playlist.
import { Pressable, StyleSheet, View } from "react-native";
import { Icon, type IconName } from "./icon.tsx";
import { PAD, ROUND, useGrow, useTheme } from "./theme.ts";
import { Body, Quiet } from "./words.tsx";

export interface LineProps {
  label: string;
  onPress: () => void;
  icon?: IconName | undefined;
  /** What a screen reader reads in place of the label */
  says?: string | undefined;
  /** In smaller letters below the label */
  below?: string | undefined;
  /** This has been done, or is so already */
  selected?: boolean | undefined;
  /** It is one of several choices: it has a box with a tick in place of an icon */
  checked?: boolean | undefined;
}

export function Line({ label, onPress, icon, says, below, selected, checked }: LineProps) {
  const theme = useTheme();
  /** Signs grow with the words, but take less of their room */
  const grow = Math.sqrt(useGrow());
  return (
    <Pressable
      accessibilityRole={checked === undefined ? "button" : "checkbox"} accessibilityLabel={says ?? [label, below].filter(Boolean).join(", ")}
      accessibilityState={{ ...(checked !== undefined && { checked }), ...(selected !== undefined && { selected }) }} onPress={onPress}
      style={({ pressed }) => [styles.line, { borderColor: theme.line }, pressed && { backgroundColor: theme.soft }]}
    >
      {checked === undefined ? icon && <Icon name={icon} size={24 * grow} /> : (
        <View style={[styles.box, { width: 28 * grow, height: 28 * grow, borderColor: theme.text, backgroundColor: checked ? theme.text : theme.card }]}>{checked && <Icon name="check" size={20 * grow} colour={theme.page} />}</View>
      )}
      <View style={styles.words}>
        <Body style={{ fontWeight: "600" }}>{label}</Body>
        {below && <Quiet>{below}</Quiet>}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { minHeight: 58, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: PAD, paddingVertical: 8, borderBottomWidth: 1 },
  box: { borderWidth: 2, borderRadius: ROUND, alignItems: "center", justifyContent: "center" },
  words: { flex: 1 },
});
