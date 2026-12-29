// The limits and checks of section 7.5 of HANDOVER.md, with a made-up Apple and a made-up clock.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Apple, ownNumber, readTrack } from "../src/apple.ts";

const GOOD = {
  trackId: 7,
  trackViewUrl: "https://music.apple.com/in/album/x/2?i=7&uo=4",
  artworkUrl100: "https://is1-ssl.mzstatic.com/image/thumb/7/100x100bb.jpg",
  previewUrl: "https://audio-ssl.itunes.apple.com/itunes-assets/7.m4a",
};

describe("only Apple's own addresses are used", () => {
  it("a good answer", () => expect(readTrack(GOOD)).toEqual({ link: GOOD.trackViewUrl, cover: GOOD.artworkUrl100, clip: GOOD.previewUrl }));
  it("the badge may also lead to itunes.apple.com", () => expect(readTrack({ ...GOOD, trackViewUrl: "https://itunes.apple.com/in/7" })?.link).toBe("https://itunes.apple.com/in/7"));
  it("without a good link for the badge there is no cover and no clip either", () => {
    for (const trackViewUrl of [undefined, 5, "", "nonsense", "http://music.apple.com/7", "https://music.apple.com.evil.test/7", "https://evil.test/music.apple.com", "https://music.apple.com@evil.test/", "https://www.apple.com/7", "javascript:alert(1)"]) {
      expect(readTrack({ ...GOOD, trackViewUrl }), String(trackViewUrl)).toBeNull();
    }
  });
  it("a cover or clip from elsewhere counts as missing", () => {
    for (const artworkUrl100 of [undefined, "http://is1-ssl.mzstatic.com/a.jpg", "https://mzstatic.com/a.jpg", "https://evilmzstatic.com/a.jpg", "https://a.mzstatic.com.evil.test/a.jpg", "data:image/png;base64,AA"]) {
      expect(readTrack({ ...GOOD, artworkUrl100 }), String(artworkUrl100)).toMatchObject({ cover: "", clip: GOOD.previewUrl });
    }
    for (const previewUrl of [null, "http://audio-ssl.itunes.apple.com/7.m4a", "https://itunes.apple.com/7.m4a", "https://evilitunes.apple.com/7.m4a", "https://audio.itunes.apple.com.evil.test/7.m4a"]) {
      expect(readTrack({ ...GOOD, previewUrl }), String(previewUrl)).toMatchObject({ clip: "", cover: GOOD.artworkUrl100 });
    }
  });
});

describe("calls to Apple", () => {
  const ask = vi.fn<(address: string, init?: RequestInit) => Promise<Response>>();
  const answer = (address: string) => {
    const ids = new URL(address).searchParams.get("id")!.split(",").map(Number);
    return Promise.resolve(Response.json({ results: ids.filter((id) => id < 900).map((trackId) => ({ ...GOOD, trackId })) }));
  };
  const asked = () => ask.mock.calls.map(([address]) => new URL(address).searchParams.get("id"));
  const told = vi.fn();
  let apple: Apple;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", ask);
    ask.mockReset().mockImplementation(answer);
    told.mockReset();
    apple = new Apple(told);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  /** A set of six new songs, far from those of any other set */
  const set = (n: number) => [1, 2, 3, 4, 5, 6].map((k) => n * 10 + k);

  it("one call per set of cards, at the address that Apple describes, and nothing goes into the browser's cache", async () => {
    apple.want([1, 2, 3, 4, 5, 6]);
    await pass(0);
    expect(ask.mock.calls).toEqual([["https://itunes.apple.com/lookup?id=1,2,3,4,5,6&country=IN", { cache: "no-store" }]]);
    expect(told).toHaveBeenCalledTimes(1);
    expect(apple.track(3)).toMatchObject({ link: GOOD.trackViewUrl });
  });

  it("asks only for songs that it has not asked about, also when Apple did not know them, and never for more than six", async () => {
    apple.want([1, 2, 901]);
    apple.want([1, 3, 901]); // the first call has no answer yet
    await pass(0);
    expect(asked()).toEqual(["1,2,901", "3"]);
    expect(apple.track(901)).toBeUndefined();
    apple.want([901, 2, 3]);
    apple.want([]);
    expect(ask).toHaveBeenCalledTimes(2);
    apple.want([11, 12, 13, 14, 15, 16, 17]);
    expect(asked().at(-1)).toBe("11,12,13,14,15,16");
  });

  it("at most 15 calls in any 60 seconds; the newest set of cards waits, an older one is dropped", async () => {
    const at: number[] = [];
    ask.mockImplementation((address) => { at.push(performance.now()); return answer(address); });
    for (let n = 0; n < 20; n++) {
      apple.want(set(n));
      await pass(1000);
    }
    expect(ask).toHaveBeenCalledTimes(15);
    await pass(39_000); // 59 seconds after the first call
    expect(ask).toHaveBeenCalledTimes(15);
    await pass(2000);
    expect(asked().slice(15)).toEqual([set(19).join()]);
    for (let n = 20; n < 200; n++) {
      apple.want(set(n % 80));
      await pass(700);
    }
    for (const t of at) expect(at.filter((x) => x >= t && x <= t + 60_000).length).toBeLessThanOrEqual(15);
    expect(at.length).toBeGreaterThan(25);
  });

  it("a visitor who leaves the cards while a call waits: the call is dropped", async () => {
    for (let n = 0; n < 16; n++) apple.want(set(n));
    apple.want([]);
    await pass(120_000);
    expect(ask).toHaveBeenCalledTimes(15);
  });

  for (const [what, fail] of [
    ["an error", () => Promise.reject(new TypeError("no connection"))],
    ["a 403", () => Promise.resolve(new Response("", { status: 403 }))],
    ["an answer that makes no sense", () => Promise.resolve(new Response("<html>"))],
  ] as const) {
    it(`after ${what}: no call for 60 seconds, none by itself, and then the next set of cards asks for the same songs too`, async () => {
      ask.mockImplementationOnce(fail);
      apple.want([1, 2, 3]);
      await pass(10);
      expect(apple.track(1)).toBeUndefined();
      apple.want([1, 4, 5]);
      await pass(59_000);
      apple.want([1, 6]);
      await pass(120_000);
      expect(ask).toHaveBeenCalledTimes(1);
      apple.want([1, 7]);
      await pass(0);
      expect(asked()).toEqual(["1,2,3", "1,7"]);
      expect(apple.track(1)).toBeDefined();
    });
  }
  it("never names a song that has a number of our own: Apple does not have it", async () => {
    apple.want([900_001, 5, 999_999]);
    await vi.advanceTimersByTimeAsync(0);
    apple.want([900_001]);
    await vi.advanceTimersByTimeAsync(0);
    expect(asked()).toEqual(["5"]);
    expect([ownNumber(900_000), ownNumber(900_001), ownNumber(999_999), ownNumber(1_000_000), ownNumber(24_073_947)]).toEqual([false, true, true, false, false]);
  });
});
