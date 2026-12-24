// The picture of the visitor's songs in numbers has the colours of the site by day. How it looks is a browser test: 43c.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { HIGH, INK, WALLS, WIDE, YELLOW } from "../src/picture.ts";

it("the colours of the picture are those of the style sheet", () => {
  const css = readFileSync(new URL("../src/style.css", import.meta.url), "utf8");
  for (const [i, [wall, foot]] of WALLS.entries()) expect(css).toContain(`.c${i} { --wall: ${wall}; --foot: ${foot}; }`);
  expect(css).toContain(`--on-wall: ${INK};`);
  expect(css).toContain(`--yellow: ${YELLOW};`);
});
it("it has the size of a story", () => expect([WIDE, HIGH]).toEqual([1080, 1920]));
