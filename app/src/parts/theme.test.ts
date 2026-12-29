// The colours are those that the website had, and all words can be read on them. Test 14 of section 13 of HANDOVER-APP.md
import { describe, expect, it } from "@jest/globals";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Theme } from "../contracts.ts";
import { COLOURS } from "../shared.ts";
import { contrast } from "../test/contrast.ts";
import { DARK, LIGHT, mix } from "./theme.ts";

const WALLS = Array.from({ length: COLOURS }, (_, n) => n);
const css = readFileSync(path.join(__dirname, "../test/look-before.css"), "utf8") // the website has a new look, and the app gets it later;
const night = css.indexOf("@media (prefers-color-scheme: dark)");
/** What the style sheet gives to a name, from there on. #fff is #ffffff */
const value = (name: string, from: number) => new RegExp(`--${name}: #([0-9a-f]+)`).exec(css.slice(from))?.[1]?.replace(/^(.)(.)(.)$/, "$1$1$2$2$3$3");

describe.each<[string, Theme, number]>([["by day", LIGHT, css.indexOf(":root {")], ["by night", DARK, night]])("%s", (_, theme, from) => {
  it("the colours equal those of the website before its new look", () => {
    const names = { page: "page", text: "ink", quiet: "quiet", line: "line", card: "card", soft: "soft", onWall: "on-wall" } as const;
    for (const [ours, theirs] of Object.entries(names)) expect([ours, theme[ours as keyof typeof names]]).toEqual([ours, `#${value(theirs, from)}`]);
    expect([theme.yellow, theme.onYellow]).toEqual([`#${value("yellow", 0)}`, `#${value("on-yellow", 0)}`]);
    for (const n of WALLS) {
      const at = css.indexOf(`.c${n} {`, from);
      expect([theme.wall(n), theme.foot(n)]).toEqual([`#${value("wall", at)}`, `#${value("foot", at)}`]);
    }
  });

  it("words can be read on everything that they stand on", () => {
    const pairs = [theme.page, theme.card, theme.soft].flatMap((ground) => [[theme.text, ground], [theme.quiet, ground]]);
    pairs.push([theme.onYellow, theme.yellow], ...WALLS.flatMap((n) => [[theme.onWall, theme.wall(n)], [theme.onWall, theme.foot(n)]]));
    for (const [words = "", ground = ""] of pairs) expect([words, ground, contrast(words, ground) >= 4.5]).toEqual([words, ground, true]);
  });

  it("so can those of a skipped card, which have faded with their wall", () => {
    for (const n of WALLS) {
      const wall = mix(theme.wall(n), theme.page, 0.45);
      expect(contrast(mix(theme.onWall, wall, 0.75), wall)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

it("contrast is counted as everybody counts it", () => {
  expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
  expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  expect(contrast("#ffffff", "#ffffff")).toBe(1);
});

it("mixes two colours", () => {
  expect(mix("#ffffff", "#000000", 0.5)).toBe("#808080");
  expect(mix("#102030", "#ffffff", 1)).toBe("#102030");
  expect(mix("#102030", "#0a0b0c", 0)).toBe("#0a0b0c");
});
