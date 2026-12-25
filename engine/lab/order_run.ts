// For order.py: one question per line on the way in, {"step": …, "pull": …}, one order per line on the way out.
// With --time: [milliseconds, order]. Node only, not for the browser.
import { createInterface } from "node:readline";
import { arrange } from "./order.ts";

const timed = process.argv.includes("--time");
for await (const line of createInterface({ input: process.stdin })) {
  const { step, pull } = JSON.parse(line);
  const start = performance.now();
  const order = arrange(step, pull);
  process.stdout.write(`${JSON.stringify(timed ? [performance.now() - start, order] : order)}\n`);
}
