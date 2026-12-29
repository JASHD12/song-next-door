// A painted title: as large as its wall allows, short ones in wide letters and long ones in narrow letters. The sizes are the website's.
import { useMemo, useState } from "react";
import { Text, type TextStyle, useWindowDimensions } from "react-native";
import { sign } from "../shared.ts";
import { PAD } from "./theme.ts";

/** How high a title may be, as a part of its width: on the wall of the song on screen, of the next song and of the four smaller ones. sign.test.tsx compares them with those of the website before its new look */
export const ROOM = { song: 0.17, next: 0.28, small: 0.21 } as const;

/** The letters that our title font has: Latin with all its accents, and the signs of a text. The phone has all others */
const OURS = /^[\u0000-\u017f\u2000-\u206f]*$/;
/** Height of a line, in letter sizes: that of sign.ts, and the one that Tamil, Telugu and Hindi need for their signs above and below */
const [LINE, TALL] = [0.92, 1.3];
/** Nobody can read less. Only titles much longer than any in our list come to it, and they get more lines */
const LEAST = 14;
/** iPhones cut off what stands higher than its line, such as the accent of an É. So the text gets room above and below, and gives it back outside. Android needs "overflow" for that, or it cuts the tail of a g */
const ACCENT = 0.16;

/** The painted letters for a text: ours, or the thickest that the phone has. Never both at once: Android then takes neither */
export const painted = (text: string, stretch: 75 | 100 | 125 = 100): TextStyle => (OURS.test(text) ? { fontFamily: `Anek-${stretch}` } : { fontWeight: "800" });

export interface SignProps {
  title: string;
  /** How high it may be, as a part of the width that it has: see ROOM */
  room: number;
  colour: string;
  /** Only if you know its room. It measures that by itself */
  width?: number | undefined;
  /** What it begins with until it has measured, so that it does not jump: the width of the screen without its two edges, if there is none */
  about?: number | undefined;
}

/** It does not grow with the phone's setting: it fills its wall already */
export function Sign({ title, room, colour, width, about }: SignProps) {
  const screen = useWindowDimensions().width;
  const [measured, setMeasured] = useState(0);
  const ours = OURS.test(title);
  const line = ours ? LINE : TALL;
  const [stretch, share] = useMemo(() => {
    const [, letters, whole, half] = /^w(\d+) s(\d+)(-5)?$/.exec(sign(title, (room * LINE) / line)) ?? [];
    const wide = letters === "125" ? 125 : letters === "75" ? 75 : 100;
    // The phone's own letters come in one width only, about that of our widest. So a title that would need narrow ones gets smaller ones
    return [wide, ((Number(whole ?? 0) + (half ? 0.5 : 0)) / 100) * (ours ? 1 : wide / 125)] as const;
  }, [title, room, line, ours]);
  const fontSize = Math.max(LEAST, share * (width ?? (measured || (about ?? screen - 2 * PAD))));
  return (
    <Text
      accessibilityRole="header" allowFontScaling={false} textBreakStrategy="balanced" lineBreakStrategyIOS="push-out"
      onLayout={width === undefined ? ({ nativeEvent: { layout } }) => setMeasured((before) => (Math.abs(layout.width - before) < 1 ? before : layout.width)) : undefined}
      style={[
        { alignSelf: "stretch", color: colour, fontSize, lineHeight: fontSize * line, paddingVertical: fontSize * ACCENT, marginVertical: -fontSize * ACCENT, includeFontPadding: false, overflow: "visible" },
        painted(title, stretch),
      ]}
    >
      {title}
    </Text>
  );
}
