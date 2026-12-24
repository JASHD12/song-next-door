// The file of "Save my library" on its way out of the app and back in: test 21 of HANDOVER-APP.md. Nothing may stay in the cache folder, and nothing of the listener's own may be deleted.
import path from "node:path";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Directory, File, Paths } from "expo-file-system";
import { shareAsync } from "expo-sharing";
import { Platform } from "react-native";
import { pickFile, saveToPhone, tidy } from "./file.ts";
import { MOST } from "./save.ts";

jest.mock("expo-sharing", () => ({ shareAsync: jest.fn() }));
const share = jest.mocked(shareAsync);
/** jest-expo's pretend phone, with files in memory. The package does not give out this part of it */
const phone = (require(path.join(path.dirname(require.resolve("expo-file-system/package.json")), "build/ExpoFileSystem.js")) as { default: { cacheDirectory: string; pickFileAsync: () => Promise<{ uri: string }> } }).default;
const { cacheDirectory } = phone;

const on = (system: "ios" | "android") => { jest.replaceProperty(Platform, "OS", system); };
const NAME = "Song Next Door 2027-02-01.json";
const TEXT = '{"title": "तुम ही हो 🎵"}';
const inCache = () => new Directory(Paths.cache).list().map(({ uri }) => uri);
/** Puts a file somewhere and lets the listener choose it */
function choose(uri: string, content: string | Uint8Array): File {
  const file = new File(uri);
  file.create({ intermediates: true, overwrite: true });
  file.writeSync(content);
  phone.pickFileAsync = async () => ({ uri });
  return file;
}

beforeEach(() => {
  jest.restoreAllMocks();
  share.mockReset();
  phone.cacheDirectory = cacheDirectory;
  for (const one of new Directory(Paths.cache).list()) one.delete();
});

describe("out", () => {
  it.each(["ios", "android"] as const)("%s: the share window gets one file with this name and text", async (system) => {
    on(system);
    let seen: string[] = [];
    share.mockImplementation(async (uri) => { const file = new File(uri); seen = [file.name, await file.text(), uri.startsWith(Paths.cache.uri) ? "in the cache" : uri]; });
    await saveToPhone(TEXT, NAME);
    expect(seen).toEqual([NAME, TEXT, "in the cache"]);
    expect(share.mock.calls.map(([, options]) => options)).toEqual([{ mimeType: "application/json", UTI: "public.json" }]);
  });

  it("an iPhone keeps nothing of it. Android keeps the last one, because the other app may read it only now, until the next save, restore or start", async () => {
    on("ios");
    await saveToPhone(TEXT, NAME);
    expect(inCache()).toEqual([]);
    on("android");
    await saveToPhone(TEXT, "first.json");
    await saveToPhone(TEXT, "second.json");
    expect(new Directory(Paths.cache, "save").list().map(({ name }) => name)).toEqual(["second.json"]);
    tidy();
    expect(inCache()).toEqual([]);
    tidy(); // nothing to do
    await saveToPhone(TEXT, NAME);
    choose("content://com.android.providers.downloads/document/12", TEXT);
    await pickFile();
    expect(inCache()).toEqual([]);
  });

  it.each(["ios", "android"] as const)("%s: a window that does not open says so and leaves nothing", async (system) => {
    on(system);
    share.mockRejectedValue(new Error("no window"));
    await expect(saveToPhone(TEXT, NAME)).rejects.toThrow("no window");
    expect(inCache()).toEqual([]);
  });

  it("other things in the cache folder stay", async () => {
    on("ios");
    const next = new File(Paths.cache, "next", "12.json");
    next.create({ intermediates: true });
    await saveToPhone(TEXT, NAME);
    choose("content://documents/1", TEXT);
    await pickFile();
    expect(next.exists).toBe(true);
  });
});

describe("in", () => {
  it("null if the listener chooses nothing", async () => {
    phone.pickFileAsync = async () => { throw new Error("canceled"); };
    expect(await pickFile()).toBeNull();
  });

  it("Android gives us the listener's own file, and that one is never deleted", async () => {
    on("android");
    for (const uri of ["content://com.android.providers.downloads/document/12", "file:///storage/emulated/0/Download/library.json"]) {
      const own = choose(uri, TEXT);
      expect([await pickFile(), own.exists]).toEqual([TEXT, true]);
    }
  });

  it.each(["file:///var", "file:///private/var"])("an iPhone gives us a copy, and that one goes, at %s", async (start) => {
    on("ios");
    const app = "/mobile/Containers/Data/Application/0A1B-2C3D";
    phone.cacheDirectory = `file:///var${app}/Library/Caches/`;
    const copy = choose(`${start}${app}/tmp/com.example.app-Inbox/library.json`, TEXT);
    expect([await pickFile(), copy.exists]).toEqual([TEXT, false]);
    // Of another app, and so not ours to delete
    const other = choose(`${start}/mobile/Containers/Data/Application/FFFF/tmp/library.json`, TEXT);
    expect([await pickFile(), other.exists]).toEqual([TEXT, true]);
  });

  it("one that is too big is not even read, and one that hides its size not taken", async () => {
    const bytes = jest.spyOn(File.prototype, "bytes");
    const big = choose(`${cacheDirectory}picked.json`, new Uint8Array(MOST + 1));
    expect([await pickFile(), bytes.mock.calls.length, big.exists]).toEqual(["too big", 0, false]);
    choose("content://drive/1", new Uint8Array(MOST + 1));
    jest.spyOn(File.prototype, "size", "get").mockReturnValue(0);
    expect(await pickFile()).toBe("too big");
    choose("content://drive/2", new Uint8Array(MOST).fill(120));
    expect(await pickFile()).toHaveLength(MOST);
  });

  it("what is no text is an empty one, and the mark that some programs put in front goes", async () => {
    choose("content://pictures/1", Uint8Array.of(0xff, 0xd8, 0xff, 0xe0));
    expect(await pickFile()).toBe("");
    choose("content://documents/1", Uint8Array.of(0xef, 0xbb, 0xbf, 0x7b, 0x7d));
    expect(await pickFile()).toBe("{}");
  });

  it("one that cannot be read fails, and its copy goes all the same", async () => {
    choose("content://drive/1", TEXT).delete();
    await expect(pickFile()).rejects.toThrow();
    const copy = choose(`${cacheDirectory}picked.json`, TEXT);
    jest.spyOn(File.prototype, "bytes").mockRejectedValue(new Error("no connection"));
    await expect(pickFile()).rejects.toThrow("no connection");
    expect(copy.exists).toBe(false);
  });
});
