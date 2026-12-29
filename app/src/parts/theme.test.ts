// The colours are those of the website, and all words can be read on them. Test 14 of section 13 of HANDOVER-APP.md
import { describe, expect, it } from "@jest/globals";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Theme } from "../contracts.ts";
import { COLOURS } from "../shared.ts";
import { contrast } from "../test/contrast.ts";
import { DARK, LIGHT, mix, skyOf } from "./theme.ts";

const WALLS = Array.from({ length: COLOURS }, (_, n) => n);
const css = readFileSync(path.join(__dirname, "../../../site/src/style.css"), "utf8");
/** What the style sheet gives to a name, in the first rule with this beginning. #fff is #ffffff */
function value(rule: string, name: string): string {
  const all = [...css.matchAll(/^([.:][^{\n]*) \{([^}]*)\}/gm)].filter(([, selector]) => selector === rule).map(([, , inside]) => inside).join();
  const colour = new RegExp(`--${name}: #([0-9a-f]+)`).exec(all)?.[1] ?? "none";
  return `#${colour.replace(/^(.)(.)(.)$/, "$1$1$2$2$3$3")}`;
}

describe.each<[string, Theme, string, string]>([["by day", LIGHT, ".light", ".light .c"], ["by night", DARK, ":root", ".c"]])("%s", (_, theme, all, one) => {
  it("the colours equal those of the website", () => {
    const names = { page: "page", text: "ink", quiet: "quiet", line: "line", card: "card", soft: "soft", edge: "edge", lamp: "lamp", onWall: "on-wall" } as const;
    for (const [ours, theirs] of Object.entries(names)) expect([ours, theme[ours as keyof typeof names]]).toEqual([ours, value(all, theirs)]);
    expect([theme.yellow, theme.onYellow]).toEqual([value(":root", "yellow"), value(":root", "on-yellow")]);
    for (const n of WALLS) for (const name of ["wall", "foot", "deep", "glow", "rim", "tint"] as const) expect([name, n, theme[name](n)]).toEqual([name, n, value(`${one}${n}`, name)]);
  });

  it("words can be read on everything that they stand on", () => {
    const pairs = [theme.page, theme.card, theme.soft].flatMap((ground) => [[theme.text, ground], [theme.quiet, ground]]);
    pairs.push([theme.onYellow, theme.yellow], ...WALLS.flatMap((n) => [[theme.onWall, theme.wall(n)], [theme.onWall, theme.foot(n)]]));
    // Where a wall has faded, a head with the text of the page on it, a reason in its own colour, and what is painted the other way round
    pairs.push(...WALLS.flatMap((n) => [[theme.onWall, theme.deep(n)], [theme.text, theme.wall(n)], [theme.wall(n), theme.onWall]]));
    pairs.push(...[theme.page, theme.card, theme.soft].flatMap((ground) => [[theme.lamp, ground], ...WALLS.map((n) => [theme.tint(n), ground])]));
    for (const [words = "", ground = ""] of pairs) expect([words, ground, contrast(words, ground) >= 4.5]).toEqual([words, ground, true]);
  });

  it("the line around what can be tapped can be seen", () => {
    for (const ground of [theme.page, theme.card]) expect(contrast(theme.edge, ground)).toBeGreaterThanOrEqual(3);
  });

  it("the words of a skipped card can be read too, which have faded with their wall", () => {
    for (const n of WALLS) {
      for (const ground of [theme.wall(n), theme.deep(n)]) {
        const wall = mix(ground, theme.page, 0.45);
        expect(contrast(mix(theme.onWall, wall, 0.75), wall)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

it("the sky over Home: a plain fade, which has become the page before it ends, on a phone and on a tablet", () => {
  const HEIGHT = 420; // as in home.tsx and welcome.tsx
  for (const theme of [LIGHT, DARK]) {
    const { backgroundImage } = skyOf(theme);
    const [, way, end] = /^linear-gradient\((\d+)deg, .* (\d+)%\)$/.exec(backgroundImage) ?? [];
    expect(backgroundImage).toContain(`${theme.page} ${end}%)`);
    const turn = (Number(way) * Math.PI) / 180;
    for (const width of [320, 412, 800, 1000]) {
      const [across, down] = [Math.abs(width * Math.sin(turn)), Math.abs(HEIGHT * Math.cos(turn))];
      expect(Number(end) / 100).toBeLessThanOrEqual(down / (across + down)); // where the lower right corner lies on its way
    }
  }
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
