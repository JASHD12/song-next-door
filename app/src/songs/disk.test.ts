// The real cache folder on the pretend files of expo-file-system, and the pretend one of our tests: both do the same.
import { afterEach, beforeEach, expect, it, jest } from "@jest/globals";
import { Directory, File, Paths } from "expo-file-system";
import { PretendDisk } from "../test/disk.ts";
import { PhoneDisk } from "./disk.ts";

beforeEach(() => { for (const thing of new Directory(Paths.cache).list()) thing.delete(); });
afterEach(() => { jest.restoreAllMocks(); });

it.each([["real", () => new PhoneDisk()], ["pretend", () => new PretendDisk()]])("the %s one writes, reads, moves, lists and removes", async (_, make) => {
  const disk = make();
  expect([await disk.read("next/v1/12.json"), await disk.list("next/v1")]).toEqual([null, []]);
  await disk.remove("next/v1");
  await disk.write("next/v1/12.json.part", "गाना");
  await disk.write("next/v1/12.json", "old");
  await disk.move("next/v1/12.json.part", "next/v1/12.json");
  await disk.write("next/v2/7.json", "seven");
  await disk.write("next/v2/7.json", "7");
  await disk.write("catalog.json", "{}");
  expect([await disk.read("next/v1/12.json"), await disk.read("next/v1/12.json.part"), await disk.read("next/v2/7.json"), await disk.read("next/v1")]).toEqual(["गाना", null, "7", null]);
  expect([(await disk.list("next")).sort(), await disk.list("next/v1")]).toEqual([["v1", "v2"], ["12.json"]]);
  await disk.remove("next/v1");
  await disk.remove("catalog.json");
  expect([await disk.list("next"), await disk.read("catalog.json"), await disk.read("next/v1/12.json")]).toEqual([["v2"], null, null]);
  await expect(disk.move("next/v1/12.json", "next/v3/12.json")).rejects.toThrow();
});

it("nothing leads out of the cache folder, or removes all of it", async () => {
  const disk = new PhoneDisk();
  await disk.write("../../a/./b.json", "b");
  expect(await disk.read("a/b.json")).toBe("b");
  await disk.remove("..");
  await disk.remove("");
  expect(await disk.read("a/b.json")).toBe("b");
});

it("write ends when the text is in the file, and fails when the phone is full: a real phone takes a moment, the pretend files do not", async () => {
  const disk = new PhoneDisk();
  const write = jest.spyOn(File.prototype, "write").mockImplementation(async function (this: File, content) {
    await new Promise((done) => { setTimeout(done, 20); });
    this.writeSync(content);
  });
  await disk.write("catalog.json.new", "{}");
  await disk.move("catalog.json.new", "catalog.json");
  expect([await disk.read("catalog.json"), await disk.read("catalog.json.new")]).toEqual(["{}", null]);
  write.mockImplementation(async () => { throw new Error("ENOSPC"); });
  await expect(disk.write("catalog.json", "[]")).rejects.toThrow("ENOSPC");
});
