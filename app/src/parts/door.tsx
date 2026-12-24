// The closed door with two wings that stands at the foot of a house, as on the website's start page. Drawn with plain views, and silent for a screen reader.
import { View } from "react-native";

/** width: 40 as on the website. It is one and a half times as high. frame, wings: their colours, on a wall theme.onWall and theme.foot(wall) */
export function Door({ frame, wings, width = 40 }: { frame: string; wings: string; width?: number | undefined }) {
  const unit = width / 40;
  const knob = <View style={{ width: 4 * unit, height: 4 * unit, borderRadius: 2 * unit, backgroundColor: frame }} />;
  const wing = { flex: 1, paddingTop: 29 * unit, paddingHorizontal: 2 * unit, backgroundColor: wings } as const;
  return (
    <View
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{
        width, height: 60 * unit, flexDirection: "row", gap: 2 * unit, paddingTop: 5 * unit, paddingHorizontal: 5 * unit,
        borderTopLeftRadius: 20 * unit, borderTopRightRadius: 20 * unit, backgroundColor: frame,
      }}
    >
      <View style={[wing, { alignItems: "flex-end", borderTopLeftRadius: 14 * unit }]}>{knob}</View>
      <View style={[wing, { alignItems: "flex-start", borderTopRightRadius: 14 * unit }]}>{knob}</View>
    </View>
  );
}
