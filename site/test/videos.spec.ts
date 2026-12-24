import { expect, it } from "vitest";
import { age, fresh } from "../src/videos.ts";

const file = { version: "0123456789", made: "2026-12-01", videos: [] };
const on = (day: string) => Date.parse(day);

it("a list of videos may be used for 30 days, and only with its own version of the songs", () => {
  expect(fresh(file, "0123456789", on("2026-12-01T23:00:00Z"))).toBe(true);
  expect(fresh(file, "0123456789", on("2026-12-30T23:59:59Z"))).toBe(true);
  expect(fresh(file, "0123456789", on("2026-12-31T00:00:00Z"))).toBe(false);
  expect(fresh(file, "9876543210", on("2026-12-02T00:00:00Z"))).toBe(false);
  expect(Math.floor(age(file, on("2026-12-21T12:00:00Z")))).toBe(20);
});

it("a list without a day is never used", () => {
  expect(fresh({ version: "0123456789", made: "" }, "0123456789")).toBe(false);
});
