// The browser tests in parts, so that several machines share them. The second of four: node .github/browser-tests.mjs 2/4
// It finds the number of every test in e2e/run.cjs and e2e/more/ and gives each to one part, so a new test needs no change here.
import { spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.join(import.meta.dirname, "..");

/** Seconds of each test, only to make the parts even. Each run writes the real ones at its end. A test that is not here counts as 7. */
const SECONDS = {
  1: 12, 2: 10, "2b": 2, "2c": 1, "2d": 34, 3: 5, "3b": 2, "3c": 12, "3d": 1, 4: 9, "4b": 3, 5: 6, 6: 1, 7: 11, 8: 1, 9: 1, 10: 3, 11: 2, "11b": 8,
  "11c": 1, 12: 6, 13: 2, 14: 2, 15: 40, 16: 6, "16b": 4, 17: 5, "17b": 8, "17c": 6, 18: 30, "18b": 6, "18c": 11, 19: 2, "19b": 3, 20: 4, 21: 5,
  "21b": 10, 22: 5, 23: 8, 24: 1, 25: 4, 26: 1, 27: 8, 28: 15, 29: 1, "29b": 8, 30: 10, "30b": 4, 31: 10, "31b": 8, 32: 12, 33: 14, 34: 1, "34b": 8,
};

/** Tests that get their number from a loop, by file. All others have it as the first word of the call: test("2b", … */
const IN_A_LOOP = { "run.cjs": ["19", "19b"], "more/wmine.cjs": ["35e", "35i"], "more/wspeed.cjs": ["53e", "53f"], "more/wlook.cjs": ["61b", "61c"], "more/wask.cjs": ["95h", "95i"] };

/** The numbers of all tests in one file */
function numbersIn(name) {
  const code = readFileSync(path.join(root, "e2e", name), "utf8").replace(/^\s*(?:\/\/|\/?\*).*$/gm, ""); // comments speak of tests too
  const first = [...code.matchAll(/(?<!function )(?:\bkit\.|(?<![.\w]))test\(\s*("[^"]*"|[^\s,()]+)/g)].map(([, word]) => word.replaceAll('"', ""));
  const numbers = first.filter((word) => /^\d+[a-z]*$/.test(word));
  const loops = first.filter((word) => !numbers.includes(word));
  if (loops.length && !IN_A_LOOP[name]) throw new Error(`A test in e2e/${name} gets its number from "${loops[0]}". Write its numbers into IN_A_LOOP in .github/browser-tests.mjs, or no part would run it.`);
  return [...numbers, ...(loops.length ? IN_A_LOOP[name] : [])];
}

const more = path.join(root, "e2e/more");
const files = ["run.cjs", ...(existsSync(more) ? readdirSync(more).sort().map((name) => `more/${name}`) : [])];
const all = [...new Set(files.flatMap(numbersIn))];

const [part, parts] = (process.argv[2] ?? "").split("/").map(Number);
if (!(part >= 1 && part <= parts)) throw new Error("Which part? node .github/browser-tests.mjs 2/4");

// The longest first, each to the part that has the least to do so far
const shares = Array.from({ length: parts }, () => ({ seconds: 0, numbers: [] }));
const secondsOf = (number) => SECONDS[number] ?? 7;
for (const number of all.sort((a, b) => secondsOf(b) - secondsOf(a))) {
  const least = shares.reduce((a, b) => (b.seconds < a.seconds ? b : a));
  least.numbers.push(number);
  least.seconds += secondsOf(number);
}
const mine = shares[part - 1].numbers;
console.log(`${all.length} tests. Part ${part} of ${parts} has ${mine.length}, about ${shares[part - 1].seconds} seconds: ${mine.join(", ")}`);

// E2E_ON: it goes on after a test that fails, so that one run names all of them. It fails all the same
const run = spawn(process.execPath, [path.join(root, "e2e/run.cjs")], { env: { E2E_ON: "1", ...process.env, E2E_ONLY: mine.join(",") }, stdio: ["ignore", "pipe", "inherit"] });
const took = {};
let last = Date.now();
run.stdout.setEncoding("utf8").on("data", (text) => {
  process.stdout.write(text);
  for (const [, number] of text.matchAll(/^ok {2}(\w+)\. /gm)) {
    took[number] = (took[number] ?? 0) + Math.round((Date.now() - last) / 1000);
    last = Date.now();
  }
});
run.on("close", (code) => {
  console.log(`Seconds of each test, for SECONDS in .github/browser-tests.mjs: ${JSON.stringify(took)}`);
  const missing = mine.filter((number) => !(number in took));
  if (code === 0 && missing.length) console.error(`FAILED  these tests did not run: ${missing.join(", ")}. Does e2e/run.cjs load the file that they are in?`);
  process.exitCode = code === 0 && !missing.length ? 0 : 1;
});
