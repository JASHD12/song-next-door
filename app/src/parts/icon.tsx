// Small signs, drawn with plain views, so that they need no package and no file. Each is drawn on a field of 24 by 24 and then made as large as it is wanted.
// They say nothing to the screen reader: the button around them does.
import type { ReactNode } from "react";
import { View, type ViewStyle } from "react-native";
import { useTheme } from "./theme.ts";

/** How thick the lines are, on the field of 24 */
const PEN = 2.4;

/** Draws shapes in one colour. All measures are those of the field */
class Brush {
  constructor(private readonly unit: number, private readonly colour: string) {}

  private shape(key: string, left: number, top: number, width: number, height: number, style: ViewStyle): ReactNode {
    const { unit } = this;
    return <View key={key} style={[{ position: "absolute", left: left * unit, top: top * unit, width: width * unit, height: height * unit }, style]} />;
  }
  /** Lines from point to point, with round ends */
  line(...points: [x: number, y: number][]): ReactNode[] {
    return points.slice(1).map(([x2, y2], i) => {
      const [x1, y1] = points[i] ?? [0, 0];
      const length = Math.hypot(x2 - x1, y2 - y1) + PEN;
      return this.shape(`line ${x1} ${y1} ${x2} ${y2}`, (x1 + x2 - length) / 2, (y1 + y2 - PEN) / 2, length, PEN, {
        backgroundColor: this.colour, borderRadius: (PEN / 2) * this.unit, transform: [{ rotate: `${Math.atan2(y2 - y1, x2 - x1)}rad` }],
      });
    });
  }
  dot(x: number, y: number, r: number): ReactNode {
    return this.shape(`dot ${x} ${y}`, x - r, y - r, 2 * r, 2 * r, { backgroundColor: this.colour, borderRadius: r * this.unit });
  }
  ring(x: number, y: number, r: number, pen = PEN): ReactNode {
    return this.shape(`ring ${x} ${y}`, x - r, y - r, 2 * r, 2 * r, { borderColor: this.colour, borderWidth: pen * this.unit, borderRadius: r * this.unit });
  }
  box(left: number, top: number, width: number, height: number, round = 0): ReactNode {
    return this.shape(`box ${left} ${top}`, left, top, width, height, { backgroundColor: this.colour, borderRadius: round * this.unit });
  }
  /** A box that stands on a ring around the middle of the field and points outwards. turn: where, in full turns */
  tooth(turn: number, r: number, width: number, height: number): ReactNode {
    const angle = 2 * Math.PI * turn;
    return this.shape(`tooth ${turn}`, 12 + r * Math.sin(angle) - width / 2, 12 - r * Math.cos(angle) - height / 2, width, height, {
      backgroundColor: this.colour, borderRadius: 0.8 * this.unit, transform: [{ rotate: `${angle}rad` }],
    });
  }
  /** A box of lines. round: its four corners, from the top left one on, clockwise. open: sides without a line */
  frame(left: number, top: number, width: number, height: number, round: [number, number, number, number], ...open: ("Top" | "Right" | "Bottom" | "Left")[]): ReactNode {
    const [a, b, c, d] = round.map((r) => r * this.unit) as [number, number, number, number];
    return this.shape(`frame ${left} ${top}`, left, top, width, height, {
      borderColor: this.colour, borderWidth: PEN * this.unit, borderTopLeftRadius: a, borderTopRightRadius: b, borderBottomRightRadius: c, borderBottomLeftRadius: d,
      ...Object.fromEntries(open.map((side) => [`border${side}Width`, 0])),
    });
  }
  /** A triangle that points to the right, or to the left with a width below zero. x, y: the middle of its upright side */
  arrow(x: number, y: number, width: number, height: number): ReactNode {
    const side = (height / 2) * this.unit;
    const point = Math.abs(width) * this.unit;
    return this.shape(`arrow ${x} ${y}`, Math.min(x, x + width), y - height / 2, 0, 0, {
      borderTopWidth: side, borderBottomWidth: side, borderTopColor: "transparent", borderBottomColor: "transparent",
      ...(width > 0 ? { borderLeftWidth: point, borderLeftColor: this.colour } : { borderRightWidth: point, borderRightColor: this.colour }),
    });
  }
  /** Shapes on a square of their own that stands on its corner. x, y: its middle */
  diamond(x: number, y: number, size: number, ...shapes: ReactNode[]): ReactNode {
    const { unit } = this;
    return <View key="diamond" style={{ position: "absolute", left: (x - size / 2) * unit, top: (y - size / 2) * unit, width: size * unit, height: size * unit, transform: [{ rotate: "45deg" }] }}>{shapes}</View>;
  }
}

/** The side of the square in a heart. A half circle stands on each of its two upper sides */
const SIDE = 11.4;
const HALF = SIDE / 2;
/** The middle of the line around that heart, from the notch over the left half to the point below and back */
const HEART = ((): [number, number][] => {
  const r = HALF - PEN / 2;
  const [away, up] = [HALF * Math.SQRT1_2, Math.sqrt(r * r - (HALF * HALF) / 2)]; // of the middle of a half circle from the middle of the heart, and of the notch from there
  const [first, last] = [Math.atan2(up, away), 1.25 * Math.PI];
  const left = [0, 1, 2, 3, 4, 5, 6, 7].map((n): [number, number] => {
    const turn = first + (n / 7) * (last - first);
    return [12 - away + r * Math.cos(turn), 12.7 - away - r * Math.sin(turn)];
  });
  const right = left.map(([x, y]): [number, number] => [24 - x, y]).reverse();
  return [...left, [12, 12.7 + (SIDE - PEN) * Math.SQRT1_2], ...right];
})();

/** Two arrows that go round */
const loop = (b: Brush): ReactNode[] => [
  b.frame(3, 4.8, 17, 7, [4.5, 0, 0, 0], "Right", "Bottom"), ...b.line([17, 2.8], [20.2, 6], [17, 9.2]),
  b.frame(4, 12.2, 17, 7, [0, 0, 4.5, 0], "Left", "Top"), ...b.line([7, 14.8], [3.8, 18], [7, 21.2]),
];

const ICONS = {
  home: (b) => [...b.line([3, 11.6], [12, 3.8], [21, 11.6]), b.frame(5, 10.5, 14, 10.4, [0, 0, 1.6, 1.6], "Top"), b.box(10, 14, 4, 6, 2)],
  search: (b) => [b.ring(10.4, 10.4, 7.2), ...b.line([15.8, 15.8], [20.6, 20.6])],
  library: (b) => [...b.line([4.4, 4], [4.4, 20]), ...b.line([9.4, 4], [9.4, 20]), ...b.line([14.2, 4.6], [19.4, 19.6])],
  settings: (b) => [b.ring(12, 12, 7.8, 3.8), ...[0, 1, 2, 3, 4, 5, 6, 7].map((n) => b.tooth(n / 8, 8.4, 4, 3.8))],
  back: (b) => [...b.line([20.4, 12], [4.2, 12]), ...b.line([11, 5], [4, 12], [11, 19])],
  go: (b) => b.line([9, 5], [16, 12], [9, 19]),
  up: (b) => b.line([5, 15.5], [12, 8.5], [19, 15.5]),
  down: (b) => b.line([5, 8.5], [12, 15.5], [19, 8.5]),
  close: (b) => [...b.line([5.6, 5.6], [18.4, 18.4]), ...b.line([18.4, 5.6], [5.6, 18.4])],
  menu: (b) => [b.dot(12, 5, 2), b.dot(12, 12, 2), b.dot(12, 19, 2)],
  plus: (b) => [...b.line([12, 4.5], [12, 19.5]), ...b.line([4.5, 12], [19.5, 12])],
  check: (b) => b.line([4.5, 12.5], [9.8, 17.8], [19.5, 6.5]),
  // Only lines, no box with some of its sides: turned on its corner, Android 7 draws of such a box a few dots
  heart: (b) => b.line(...HEART),
  "heart-full": (b) => [b.diamond(12, 12.7, SIDE, b.box(0, 0, SIDE, SIDE, 1.5), b.dot(HALF, 0, HALF), b.dot(0, HALF, HALF))],
  share: (b) => [b.dot(6, 12, 3), b.dot(17.5, 5.4, 3), b.dot(17.5, 18.6, 3), ...b.line([17.5, 5.4], [6, 12], [17.5, 18.6])],
  delete: (b) => [
    ...b.line([4.2, 6.6], [19.8, 6.6]), ...b.line([9.6, 3.4], [14.4, 3.4]), b.frame(6, 6.6, 12, 14.2, [0, 0, 2.4, 2.4], "Top"),
    ...b.line([10.2, 11], [10.2, 16.5]), ...b.line([13.8, 11], [13.8, 16.5]),
  ],
  edit: (b) => [...b.line([5, 19], [6, 14.8], [16.2, 4.6], [19.4, 7.8], [9.2, 18], [5, 19]), ...b.line([13.4, 7.4], [16.6, 10.6])],
  history: (b) => [b.ring(12, 12, 9), ...b.line([12, 7.2], [12, 12.2], [15.4, 14.4])],
  play: (b) => [b.arrow(6, 12, 14, 17)],
  stop: (b) => [b.box(5, 5, 14, 14, 1.5)],
  pause: (b) => [b.box(6, 4, 4.2, 16, 1), b.box(13.8, 4, 4.2, 16, 1)],
  next: (b) => [b.arrow(4.5, 12, 12, 15), b.box(17, 4.5, 2.8, 15, 1)],
  previous: (b) => [b.arrow(19.5, 12, -12, 15), b.box(4.2, 4.5, 2.8, 15, 1)],
  shuffle: (b) => [
    ...b.line([3, 7], [7, 7], [15, 17], [20.5, 17]), ...b.line([3, 17], [7, 17], [9.6, 13.8]), ...b.line([12.6, 10], [15, 7], [20.5, 7]),
    ...b.line([17.8, 4], [20.8, 7], [17.8, 10]), ...b.line([17.8, 14], [20.8, 17], [17.8, 20]),
  ],
  repeat: loop,
  "repeat-one": (b) => [...loop(b), ...b.line([10.9, 10.6], [12.4, 9.7], [12.4, 14.3])],
  sleep: (b) => [b.ring(12, 13.4, 8), ...b.line([12, 9.4], [12, 13.4], [14.6, 15]), ...b.line([9.8, 2.8], [14.2, 2.8])],
  queue: (b) => [...b.line([3.4, 5.5], [20.6, 5.5]), ...b.line([3.4, 12], [11.5, 12]), ...b.line([3.4, 18.5], [11.5, 18.5]), b.arrow(15, 15.3, 6.5, 8.4)],
} satisfies Record<string, (b: Brush) => ReactNode[]>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 24, colour }: { name: IconName; size?: number | undefined; colour?: string | undefined }) {
  const { text } = useTheme();
  return (
    <View testID="icon" accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ width: size, height: size, pointerEvents: "none" }}>
      {ICONS[name](new Brush(size / 24, colour ?? text))}
    </View>
  );
}
