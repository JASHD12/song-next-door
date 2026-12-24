// Looks into the code that "npm run export" has just made: a normal build must not contain the self-check page and its examples.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const app = path.join(import.meta.dirname, "..");
const made = path.join(app, "dist/_expo/static/js");
// Words of the page. They are looked up in its source first, so that this check cannot go stale without a word.
const words = { "src/selfcheck/page.tsx": "Self-check on ", "src/selfcheck/run.ts": " wrong of " };

const problems = [];
for (const [file, word] of Object.entries(words)) if (!readFileSync(path.join(app, file), "utf8").includes(word)) problems.push(`${file} no longer says "${word}". Name another of its words in tools/look.mjs.`);
for (const phone of ["android", "ios"]) {
  const files = readdirSync(path.join(made, phone)).filter((name) => name.endsWith(".hbc"));
  if (!files.length) problems.push(`There is no code for ${phone}.`);
  for (const name of files) {
    const code = readFileSync(path.join(made, phone, name));
    if (Object.values(words).some((word) => code.includes(word))) problems.push(`The code for ${phone} contains the self-check page. Was it made with EXPO_PUBLIC_TEST=1?`);
    else console.log(`${phone}: ${(code.length / 1e6).toFixed(1)} MB, without the self-check page`);
  }
}
for (const problem of problems) console.error(problem);
if (problems.length) process.exitCode = 1;
