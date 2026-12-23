import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { LINE, NAME } from "../src/settings.ts";

it("the page head carries the same name and line as settings.ts", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  expect(html).toContain(`<title>${NAME}</title>`);
  expect(html).toContain(`content="${LINE}"`);
});
