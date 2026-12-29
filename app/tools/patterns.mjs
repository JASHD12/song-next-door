// Draws the patterns of the website's own artwork (site/public/art.svg) as small pictures, one for each colour by day and by night, because the app
// has no package that draws SVG. Run it from the folder of the website when art.svg or a colour changes: node app/tools/patterns.mjs
// It writes app/assets/patterns/ and app/src/parts/patterns.ts. sharp comes with the website's tools. A test (parts/art.test.tsx) notices when they are old.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

/** Sharp enough for the largest tile of a list on a phone with three dots for a point */
const SIZE = 240;
const app = path.join(import.meta.dirname, "..");
const folder = path.join(app, "assets/patterns");
const css = readFileSync(path.join(app, "../site/src/style.css"), "utf8");
/** A colour of the style sheet, by night or by day */
const colour = (name, n, day) => new RegExp(`^${day ? "\\.light " : ""}\\.c${n} \\{[^}]*--${name}: (#[0-9a-f]{6})`, "m").exec(css)[1];
const svg = readFileSync(path.join(app, "../site/public/art.svg"), "utf8");

rmSync(folder, { recursive: true, force: true });
mkdirSync(folder, { recursive: true });
const lines = [];
for (const [, id, shapes] of svg.matchAll(/<symbol id="([^"]+)"[^>]*>(.*?)<\/symbol>/gs)) {
  const files = [];
  for (const when of ["night", "day"]) for (let n = 0; n < 6; n++) {
    const file = `${id}-${when}-${n}.webp`;
    const painted = shapes.replace(/var\(--(\w+)\)/g, (_, name) => colour(name, n, when === "day"));
    const picture = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 120 120">${painted}</svg>`;
    await sharp(Buffer.from(picture)).webp({ nearLossless: true, quality: 40, effort: 6 }).toFile(path.join(folder, file));
    files.push(`require("../../assets/patterns/${file}")`);
  }
  lines.push(`  ${JSON.stringify(id)}: [\n    ${files.slice(0, 6).join(", ")},\n    ${files.slice(6).join(", ")},\n  ],`);
}
const colours = [false, true].flatMap((day) => [0, 1, 2, 3, 4, 5].flatMap((n) => ["foot", "glow", "tint"].map((name) => colour(name, n, day))));
writeFileSync(path.join(app, "src/parts/patterns.ts"), `// Written by tools/patterns.mjs. Do not change it by hand.

/** What the pictures were drawn from: art.svg and the colours */
export const DRAWN_FROM = "${createHash("sha256").update(svg + colours.join()).digest("hex").slice(0, 16)}";
/** For each pattern the six colours by night, then the six by day */
export const PATTERNS: Record<string, number[]> = {
${lines.join("\n")}
};
`);
console.log(`${lines.length} patterns drawn`);
