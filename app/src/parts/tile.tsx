// Where other apps show a cover: our own artwork, as on the website. The colour is that of the film, the pattern that of the decade, and in the calm
// corner stands the first letter of the title. The patterns are drawn in site/public/art.svg, and tools/patterns.mjs makes the pictures from them.
import { Image, StyleSheet, Text, View } from "react-native";
import type { Key } from "../contracts.ts";
import { Icon, type IconName } from "./icon.tsx";
import { PATTERNS } from "./patterns.ts";
import { painted } from "./sign.tsx";
import { fade, ROUND, TARGET, useTheme } from "./theme.ts";

/** The first letter or number: no quote, no dot. Of a Tamil or Hindi syllable its letter, without the signs around it. A title without any gets its first sign */
export const firstLetter = (title: string): string => [...(/[\p{L}\p{N}]/u.exec(title)?.[0].toUpperCase() ?? title.trim())][0] ?? "";

/** The newest decades have more patterns than one, because most songs are from them */
const MORE: Record<number, number> = { 2010: 2, 2020: 3 };

/** The pattern of a year, one for each decade from the 1950s to the 2020s. Without a year: a door. id: of the song, which keeps its pattern everywhere. The same as in site/src/art.tsx, and a test compares them */
export function patternOf(year: number, id = 0): string {
  if (!year) return "door";
  const decade = Math.min(Math.max(year - (year % 10), 1950), 2020);
  const one = id % (MORE[decade] ?? 1);
  return `t${decade}${one ? `-${one}` : ""}`;
}

/** What a tile shows of a song besides its colour */
export const artOf = ({ key, title, year }: { key: Key; title: string; year?: number | undefined }) => ({ title, year: year ?? 0, id: Number(key.slice(2)) || 0 });

export interface TileProps {
  /** Its first letter stands on the tile. "" for none */
  title: string;
  /** 0 to 5 */
  wall: number;
  /** How wide it is. An arch is higher than that by a quarter */
  size?: number | undefined;
  /** 0: unknown */
  year?: number | undefined;
  /** The number of the song */
  id?: number | undefined;
  /** round: a singer. arch: a decade, or a door of a mix. Without one it is a square */
  form?: "round" | "arch" | undefined;
  /** Higher than wide, for the left side of a tile with words */
  high?: number | undefined;
}

/** A screen reader passes over it: the title stands beside it */
export function Tile({ title, wall, size = TARGET, year = 0, id = 0, form, high }: TileProps) {
  const theme = useTheme();
  const letter = firstLetter(title);
  const latin = "fontFamily" in painted(letter);
  const height = form === "arch" ? size * 1.25 : (high ?? size);
  const fontSize = size * (form === "round" ? 0.46 : latin ? 0.56 : 0.46);
  /** Letters of the phone's own font need higher lines for the signs above and below them */
  const lineHeight = fontSize * (latin ? 1 : 1.35);
  const round = form === "round" ? { borderRadius: size / 2 } : form === "arch" ? { borderTopLeftRadius: size / 2, borderTopRightRadius: size / 2 } : { borderRadius: ROUND };
  return (
    <View aria-hidden style={[styles.tile, round, { width: size, height }, fade(theme.wall(wall), theme.deep(wall), "150deg")]}>
      <Image
        source={PATTERNS[patternOf(year, id)]?.[(wall % 6) + (theme.dark ? 0 : 6)] ?? 0} fadeDuration={0} resizeMode="cover"
        style={[styles.pattern, { width: height, height }, form === "round" && styles.behind]}
      />
      {letter !== "" && (
        <Text allowFontScaling={false} style={[styles.letter, painted(letter), form === "round" ? { width: size, textAlign: "center", bottom: (size - lineHeight) / 2 } : { left: size * 0.08, bottom: latin ? 0 : -size * 0.02 }, { fontSize, lineHeight, color: theme.onWall }]}>{letter}</Text>
      )}
    </View>
  );
}

/** A sign on a wall, for a list or a page of the listener's own that has no song to show */
export function MarkTile({ icon, wall, size = TARGET }: { icon: IconName; wall: number; size?: number | undefined }) {
  const theme = useTheme();
  return <View aria-hidden style={[styles.mark, { width: size, height: size }, fade(theme.foot(wall), theme.deep(wall), "150deg")]}><Icon name={icon} size={size / 2} colour={theme.onWall} /></View>;
}

/** Over an empty page: five doors, each with the pattern of another decade. The one in the middle is the highest */
export function Doorway() {
  const { line } = useTheme();
  return (
    <View aria-hidden style={[styles.doorway, { borderColor: line }]}>
      {([[4, 1990, 44], [0, 1950, 52], [5, 0, 64], [1, 1970, 52], [3, 2010, 44]] as const).map(([wall, year, size]) => <Tile key={wall} title="" wall={wall} year={year} size={size} form="arch" />)}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { overflow: "hidden" },
  doorway: { flexDirection: "row", alignItems: "flex-end", gap: 4, borderBottomWidth: 2 },
  mark: { borderRadius: ROUND, alignItems: "center", justifyContent: "center" },
  /** In the upper right. In an arch, which is higher than wide, it is cut off on the left */
  pattern: { position: "absolute", top: 0, right: 0 },
  behind: { opacity: 0.45 },
  letter: { position: "absolute", includeFontPadding: false },
});
