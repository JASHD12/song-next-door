// The test copy on GitHub Pages: in a folder, and without our server. Browser tests 58 to 58e walk through all of it.
import { afterEach, describe, expect, it, vi } from "vitest";
import { small } from "./small.ts";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

const at = (pathname: string, search = "") => vi.stubGlobal("location", { pathname, search });

describe("the folder", () => {
  it("is nowhere on the real site", async () => {
    const { placed, standing } = await import("../src/folder.ts");
    at("/song/x-1", "?a=b");
    expect([placed("/"), placed("/?my=songs"), standing()]).toEqual(["/", "/?my=songs", { pathname: "/song/x-1", search: "?a=b" }]);
  });
  it("is added on the way out and taken away on the way in", async () => {
    vi.stubEnv("VITE_FOLDER", "/copy");
    const { placed, standing } = await import("../src/folder.ts");
    expect(placed("/list#abc")).toBe("/copy/list#abc");
    for (const [there, here] of [["/copy/song/x-1", "/song/x-1"], ["/copy/", "/"], ["/copy", "/"]] as const) {
      at(there);
      expect(standing().pathname).toBe(here);
    }
  });
});

describe("without our server", () => {
  it("nothing is asked and nothing is sent", async () => {
    vi.stubEnv("VITE_SERVER", "off");
    const calls = vi.fn();
    vi.stubGlobal("fetch", calls);
    const { Files } = await import("../src/files.ts");
    const { send, sendWrong } = await import("../src/events.ts");
    const [files, lib] = [new Files(), await small()];
    files.apple = { chart: calls, song: calls };
    expect([await files.chart(lib), await files.language(lib, "kn"), await files.song(lib, "kn", 7)]).toEqual([[], false, false]);
    send({ kind: "like", from: 1, to: 2, card: 1, src: "engine", version: "x" });
    sendWrong(1, "video");
    expect(calls).not.toHaveBeenCalled();
  });
});
