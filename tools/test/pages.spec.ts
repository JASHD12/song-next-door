import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { fill } from "../pages.ts";

const read = (file: string) => readFileSync(path.join(import.meta.dirname, "../..", file), "utf8");
const all = { contact: "songs@example.com", address: "https://x.workers.dev", clips: true };

it("the Privacy page says how to reach the owner", () => {
  expect(fill("%CONTACT%", all)).toBe('Write to us: <a href="mailto:songs@example.com">songs@example.com</a>');
  const page = fill("%CONTACT%", { ...all, contact: "https://example.com/a?b=1&c=2" });
  expect(page).toContain('href="https://example.com/a?b=1&#38;c=2"');
  expect(page).toContain("Write to us on this public page: ");
  expect(fill("%CONTACT%", { ...all, contact: 'a"><b>@x.y' })).not.toContain("<b>");
  expect(fill(read("site/privacy.html"), all)).not.toContain("%CONTACT%");
});

it("without clips no page speaks of Apple's covers and clips", () => {
  for (const page of ["site/about.html", "site/privacy.html"]) {
    expect(fill(read(page), all)).toMatch(/Apple (for|sees)|asks Apple/);
    expect(fill(read(page), { ...all, clips: false })).not.toMatch(/Apple (for|sees)|asks Apple|iTunes/);
  }
});

it("the sharing picture is there once the address is known", () => {
  expect(fill("<!--sharing picture-->", all)).toContain('content="https://x.workers.dev/sharing.png"');
  expect(fill("<!--sharing picture-->", { ...all, address: "" })).toBe("");
});

it("the numbers on the About page are the measured ones", () => {
  const { data, site } = JSON.parse(read("docs/results.json"));
  const about = read("site/about.html");
  const oneIn = (percent: number) => Math.round(100 / percent);
  for (const [ours, whose] of [[site["Song Next Door"], "songs from Song Next Door"], [site["same singer"], "popular songs by the same singer"]]) {
    const n = oneIn(ours.right);
    expect(about).toContain(`<b>1 of ${n}</b><p>With five ${whose}</p><div class="doors" aria-hidden="true"><!--${n} doors--></div>`);
  }
  expect(about).toContain(`listening of ${data.strangers} people`);
  expect(about).toContain(`by ${data.listeners.toLocaleString("en")} members`);
  expect(about).toContain(`${(data.plays / 1e6).toFixed(1)} million plays`);
});
