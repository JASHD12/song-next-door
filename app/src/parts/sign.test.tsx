// Painted titles and tiles. Test 15 of section 13 of HANDOVER-APP.md
import { expect, it } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { StyleSheet } from "react-native";
import { sign } from "../shared.ts";
import { DRAWN_FROM, PATTERNS } from "./patterns.ts";
import { ROOM, Sign } from "./sign.tsx";
import { DARK, LIGHT } from "./theme.ts";
import { firstLetter, patternOf, Tile } from "./tile.tsx";

const styleOf = (text: string) => StyleSheet.flatten(screen.getByText(text, { includeHiddenElements: true }).props.style);
const measured = (text: string, width: number) => fireEvent(screen.getByText(text), "layout", { nativeEvent: { layout: { x: 0, y: 0, width, height: 0 } } });

it("titles have the room that they have on the website", () => {
  const site = readFileSync(path.join(__dirname, "../../../site/src/song.tsx"), "utf8");
  const [, song, next, small] = /ROOM = \{ song: ([\d.]+), next: ([\d.]+), small: ([\d.]+)/.exec(site) ?? [];
  expect([song, next, small].map(Number)).toEqual([ROOM.song, ROOM.next, ROOM.small]);
});

it("a title is as large as sign.ts says, for the width that it has", async () => {
  await render(<Sign title="Tum Hi Ho" room={ROOM.next} colour="#123456" />);
  await measured("Tum Hi Ho", 300);
  const [, letters, size, half] = /^w(\d+) s(\d+)(-5)?$/.exec(sign("Tum Hi Ho", ROOM.next)) ?? [];
  const wanted = (300 * (Number(size) + (half ? 0.5 : 0))) / 100;
  expect(styleOf("Tum Hi Ho")).toMatchObject({ color: "#123456", fontFamily: `Anek-${letters}`, fontSize: wanted });
  expect(styleOf("Tum Hi Ho").lineHeight).toBeCloseTo(0.92 * wanted, 6);
  expect(screen.getByRole("header", { name: "Tum Hi Ho" })).toBeTruthy();
});

it("Android draws the tail of a g too, which reaches below its line", async () => {
  await render(<Sign title="Mast Magan" room={ROOM.small} colour="#123456" width={300} />);
  expect(styleOf("Mast Magan").overflow).toBe("visible"); // by itself, React Native cuts a text off at its lines
});

it("whoever knows the width gets the right size at once", async () => {
  await render(<Sign title="Tum Hi Ho" room={ROOM.next} colour="#123456" width={600} />);
  const size = styleOf("Tum Hi Ho").fontSize;
  await measured("Tum Hi Ho", 300);
  expect(styleOf("Tum Hi Ho").fontSize).toBe(size);
});

const LONG = "A song with a very long name that goes on and on ".repeat(7).slice(0, 300);
it.each([["300 letters", LONG], ["300 letters without a gap", "a".repeat(300)], ["a tag", "Dil <b>Se</b> & more"], ["Tamil", "கண்ணே கலைமானே"], ["Telugu", "సామజవరగమన"], ["Hindi", "तुम ही हो"], ["two scripts", "Amsham - അംശം"], ["nothing", ""]])("%s: shown in full, and not too small to read", async (_, title) => {
  await render(<Sign title={title} room={ROOM.small} colour="#123456" />);
  await measured(title, 200);
  const text = screen.getByText(title, { normalizer: (all) => all });
  expect(text.props).not.toHaveProperty("numberOfLines");
  expect(StyleSheet.flatten(text.props.style).fontSize).toBeGreaterThanOrEqual(14);
});

it("letters that our font does not have come from the phone, thick and with room for their signs", async () => {
  await render(<Sign title="கண்ணே கலைமானே" room={ROOM.next} colour="#123456" width={300} />);
  const style = styleOf("கண்ணே கலைமானே");
  expect(style.fontFamily).toBeUndefined();
  expect(style.fontWeight).toBe("800");
  expect(style.lineHeight).toBeCloseTo(1.3 * Number(style.fontSize), 6);
});

it.each([
  ["Tum Hi Ho", "T"], ["zikr", "Z"], ["\"Awargi\" Yeh Dil", "A"], ["‘Kesariya’", "K"], ["(One Side Love)", "O"], ["9:45", "9"], [".45", "4"], ["\u2060\u2060Ranjha", "R"], ["Élan", "É"],
  ["கண்ணே", "க"], ["సామజ", "స"], ["हो", "ह"], ["ß", "S"], ["?!", "?"], ["❤️", "❤"], ["", ""],
])("the first letter of %s is %s", (title, letter) => expect(firstLetter(title)).toBe(letter));

it("a tile is as large as a finger needs it, on the colour of its wall, and a screen reader passes over it", async () => {
  await render(<Tile title="Tum Hi Ho" wall={2} />);
  expect(screen.queryByText("T")).toBeNull();
  const tile = screen.getByText("T", { includeHiddenElements: true }).parent;
  expect(StyleSheet.flatten(tile?.props.style)).toMatchObject({ width: 48, height: 48, backgroundColor: LIGHT.wall(2) });
});

it("the patterns were drawn from the website's artwork and its colours as they are now. If not: node app/tools/patterns.mjs", () => {
  const svg = readFileSync(path.join(__dirname, "../../../site/public/art.svg"), "utf8");
  const colours = [DARK, LIGHT].flatMap((theme) => [0, 1, 2, 3, 4, 5].flatMap((n) => [theme.foot(n), theme.glow(n), theme.tint(n)]));
  expect(DRAWN_FROM).toBe(createHash("sha256").update(svg + colours.join()).digest("hex").slice(0, 16));
  expect(Object.keys(PATTERNS).sort()).toEqual([...svg.matchAll(/<symbol id="([^"]+)"/g)].map(([, id]) => id).sort());
  for (const files of Object.values(PATTERNS)) expect(files).toHaveLength(12);
});

it("a song has the pattern that it has on the website", () => {
  const site = readFileSync(path.join(__dirname, "../../../site/src/art.tsx"), "utf8");
  const [more = ""] = /^const MORE.*$/m.exec(site) ?? [];
  const [theirs = ""] = /^export function patternOf.*?^}/ms.exec(site) ?? [];
  const run = new Function(`${ts.transpile(`${more}\n${theirs}`.replace("export ", ""))}; return patternOf;`)() as typeof patternOf;
  for (const year of [0, 1931, 1950, 1969, 1987, 1990, 2004, 2010, 2019, 2020, 2026, 2031]) for (const id of [0, 1, 2, 1440, 1073359419]) {
    expect([year, id, patternOf(year, id)]).toEqual([year, id, run(year, id)]);
    expect(PATTERNS).toHaveProperty([patternOf(year, id)]);
  }
});
