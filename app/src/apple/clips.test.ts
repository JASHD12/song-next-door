// Tests 25, 28 and 29 of HANDOVER-APP.md, with a made-up Apple, sound, screen and clock.
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { PretendSwitches } from "../test/pretend.tsx";
import { PretendScreen } from "../test/screen.ts";
import { PhoneClips } from "./clips.ts";
import type { Heard, Sound } from "./sound.ts";

jest.mock("expo-audio", () => ({})); // its phone half is missing here, and the sound is a pretend one

class PretendSound implements Sound {
  /** Every address that was played, in order, and what sounds now */
  played: string[] = [];
  now = "";
  say: (now: Heard) => void = () => {};
  play(address: string, tell: (now: Heard) => void) { this.played.push(address); this.now = address; this.say = (now) => { if (now === "over") this.now = ""; tell(now); }; }
  stop() { this.now = ""; }
}

const clipOf = (id: number) => `https://audio-ssl.itunes.apple.com/itunes-assets/test/${id}.m4a`;
/** Apple has no song from 900 to 999, and no clip for those from 800 on */
const result = (trackId: number) => ({
  wrapperType: "track", kind: "song", trackId, trackViewUrl: `https://music.apple.com/in/album/test-song/2?i=${trackId}&uo=4`,
  artworkUrl100: `https://is1-ssl.mzstatic.com/image/thumb/Music/test/${trackId}/100x100bb.jpg`, previewUrl: trackId >= 800 && trackId < 900 ? undefined : clipOf(trackId),
});
const apple = jest.fn<(address: string, init: RequestInit) => Promise<Response>>();
const asked = () => apple.mock.calls.map(([address]) => new URL(address).searchParams.get("id"));
const pass = (ms = 0) => jest.advanceTimersByTimeAsync(ms);
/** A page with a song and its five cards, far from those of any other page */
const page = (n: number) => [1, 2, 3, 4, 5, 6].map((k) => n * 10 + k);

const before = globalThis.fetch;
const told = jest.fn();
let switches: PretendSwitches, screen: PretendScreen, sound: PretendSound, clips: PhoneClips;
beforeEach(() => {
  jest.useFakeTimers();
  globalThis.fetch = apple as unknown as typeof fetch;
  apple.mockReset().mockImplementation(async (address) => {
    const ids = new URL(address).searchParams.get("id")!.split(",").map(Number);
    return Response.json({ results: ids.filter((id) => id < 900 || id > 999).map(result) });
  });
  told.mockReset();
  [switches, screen, sound] = [new PretendSwitches(), new PretendScreen(), new PretendSound()];
  clips = new PhoneClips({ switches, sound, screen });
  clips.watch(told);
  flip(true);
});
afterEach(() => { globalThis.fetch = before; });
const flip = (on: boolean) => { switches.clips = on; switches.tell(); };

describe("28: calls to Apple", () => {
  it("one for the page in sight, with nothing in it that would stay on the phone", async () => {
    clips.want(page(1));
    expect(globalThis.fetch).toBe(apple); // the way around it was for that one call
    expect(clips.answered(11)).toBe(false);
    await pass();
    expect(apple.mock.calls.map(([address, { credentials, headers }]) => [address, credentials, headers])).toEqual([
      ["https://itunes.apple.com/lookup?id=11,12,13,14,15,16&country=IN", "omit", { "cache-control": "no-store" }],
    ]);
    expect(clips.track(12)).toEqual({ link: result(12).trackViewUrl, cover: result(12).artworkUrl100, clip: clipOf(12) });
    expect([clips.answered(12), clips.answered(21)]).toEqual([true, false]);
    expect(told).toHaveBeenCalled();
  });

  it("a song that Apple does not have: answered, and no track", async () => {
    clips.want([901, 11]);
    await pass();
    expect([clips.answered(901), clips.track(901), clips.answered(11)]).toEqual([true, undefined, true]);
  });

  it("a song with a number of our own: nobody asks about it, and the page does not wait", async () => {
    clips.want([900_001]);
    expect([clips.answered(900_001), clips.track(900_001)]).toEqual([true, undefined]);
    clips.want([11, 900_002, 12]);
    await pass();
    expect([asked(), clips.answered(900_002), clips.answered(11)]).toEqual([["11,12"], true, true]);
  });

  it("many song pages quickly: at most 15 in 60 seconds, and pages that are hidden by then are not asked about", async () => {
    let end = () => {};
    for (let n = 1; n <= 20; n++) {
      const next = clips.want(page(n)); // the next page asks before the last one loses sight
      end();
      end = next;
      await pass(1000);
    }
    expect(asked()).toEqual(Array.from({ length: 15 }, (_, i) => page(i + 1).join(",")));
    expect(clips.answered(201)).toBe(false); // it waits for its turn, and its room is kept
    await pass(60_000);
    expect(asked().slice(15)).toEqual([page(20).join(",")]);
    expect(clips.track(201)).toBeDefined();
  });

  it("a page that has lost sight is not asked about later either, and neither is one while the app is not on the screen", async () => {
    let end = () => {};
    for (let n = 1; n <= 16; n++) { end(); end = clips.want(page(n)); }
    screen.become("background");
    await pass(120_000);
    expect(asked()).toHaveLength(15);
    screen.become("active");
    expect(asked()).toHaveLength(16); // it is still in sight
    for (let n = 17; n <= 40; n++) { end(); end = clips.want(page(n)); }
    end();
    await pass(120_000);
    expect(asked()).toHaveLength(30);
  });

  it("after an error nobody is asked for a minute, and no page keeps room for what will not come", async () => {
    apple.mockImplementationOnce(async () => new Response("", { status: 403 }));
    clips.want(page(1));
    await pass();
    expect([clips.track(11), clips.answered(11)]).toEqual([undefined, true]);
    told.mockClear();
    clips.want(page(2));
    expect(told).toHaveBeenCalledTimes(1);
    expect(clips.answered(21)).toBe(true);
    await pass(59_999);
    clips.want(page(3));
    await pass();
    expect(asked()).toHaveLength(1);
    await pass(1);
    clips.want(page(2));
    expect(clips.answered(21)).toBe(false); // on its way now
    await pass();
    expect([asked().length, clips.answered(21), clips.track(21)?.clip]).toEqual([2, true, clipOf(21)]);
  });

  it("no connection, nonsense, and an Apple that never answers count as errors", async () => {
    const bad: ((address: string, init: RequestInit) => Promise<Response>)[] = [
      () => Promise.reject(new Error("no connection")), async () => new Response("<html>"), async () => Response.json(null),
      (_, { signal }) => new Promise((_done, fail) => { signal?.addEventListener("abort", () => fail(new Error("given up"))); }),
    ];
    for (const [n, answer] of bad.entries()) {
      apple.mockImplementationOnce(answer);
      clips.want(page(n + 1));
      await pass(20_000);
      expect([asked().length, clips.answered(page(n + 1)[0]!), clips.track(page(n + 1)[0]!)]).toEqual([n + 1, true, undefined]);
      await pass(60_000);
    }
  });
});

describe("29: clips are off", () => {
  it("no call to Apple, no clip, and no room that is kept free", async () => {
    flip(false);
    clips.want(page(1));
    clips.start(11);
    await pass(120_000);
    expect(apple).not.toHaveBeenCalled();
    expect([clips.track(11), clips.answered(11), clips.playing, sound.played]).toEqual([undefined, true, 0, []]);
  });

  it("the page in sight gets its covers when the yes comes, and loses everything when it runs out", async () => {
    flip(false);
    clips.want(page(1));
    flip(true);
    await pass();
    expect(asked()).toHaveLength(1);
    clips.start(11);
    expect(sound.now).toBe(clipOf(11));
    told.mockClear();
    flip(false);
    expect([clips.track(11), clips.playing, sound.now]).toEqual([undefined, 0, ""]);
    expect(told).toHaveBeenCalled();
    clips.start(11);
    expect(sound.played).toHaveLength(1);
  });

  it("a page that waits for its turn is not asked about any more", async () => {
    for (let n = 1; n <= 16; n++) clips.want(page(n));
    flip(false);
    await pass(120_000);
    expect(asked()).toHaveLength(15);
  });
});

describe("25: the clip", () => {
  let end: () => void;
  beforeEach(async () => {
    end = clips.want(page(1));
    await pass();
  });

  it("nothing plays before a tap", async () => {
    await pass(600_000);
    expect(sound.played).toEqual([]);
    clips.start(99); // no such song on the page
    expect([clips.playing, sound.played]).toEqual([0, []]);
  });

  it("a song that has no clip stays silent", async () => {
    clips.want([801]);
    await pass();
    expect(clips.track(801)?.clip).toBe("");
    clips.start(801);
    expect([clips.playing, sound.played]).toEqual([0, []]);
  });

  it("one at a time, and the watchers hear of it before it sounds", () => {
    clips.watch(() => { if (clips.waiting) seen.push([clips.playing, sound.now]); });
    const seen: [number, string][] = [];
    clips.start(12);
    expect(seen).toEqual([[12, ""]]); // an artist song pauses now
    expect([clips.playing, clips.waiting, sound.now]).toEqual([12, true, clipOf(12)]);
    sound.say("playing");
    expect([clips.playing, clips.waiting]).toEqual([12, false]);
    clips.start(12); // already on
    clips.start(13);
    expect([clips.playing, clips.waiting, sound.now, sound.played]).toEqual([13, true, clipOf(13), [clipOf(12), clipOf(13)]]);
  });

  it("after its end nothing starts", async () => {
    clips.start(12);
    sound.say("playing");
    told.mockClear();
    sound.say("over");
    expect([clips.playing, clips.waiting, told.mock.calls.length]).toEqual([0, false, 1]);
    await pass(600_000);
    expect(sound.played).toHaveLength(1);
    clips.start(12); // and it can be heard again
    expect(sound.now).toBe(clipOf(12));
  });

  it("stops on stop, and when a watcher does not want it", () => {
    clips.start(12);
    clips.stop();
    expect([clips.playing, sound.now]).toEqual([0, ""]);
    const enough = clips.watch(() => clips.stop());
    clips.start(12);
    enough();
    expect([clips.playing, sound.now, sound.played.length]).toEqual([0, "", 1]);
  });

  it("stops when the app leaves the screen, and does not go on when it comes back", () => {
    for (const now of ["inactive", "background"] as const) {
      clips.start(12);
      expect(sound.now).not.toBe("");
      screen.become(now);
      expect([clips.playing, sound.now]).toEqual([0, ""]);
      clips.start(12);
      expect(sound.now).toBe("");
      screen.become("active");
      expect([clips.playing, sound.now]).toEqual([0, ""]);
    }
  });

  it("stops when its page loses sight, whichever page comes first, also if the new page has the same song", async () => {
    clips.start(12);
    end();
    await pass();
    expect([clips.playing, sound.now]).toEqual([0, ""]);

    end = clips.want(page(1));
    clips.start(12);
    const next = clips.want([12, 11, 21]); // its card was tapped
    expect(sound.now).toBe("");
    end();
    await pass();
    expect(asked().at(-1)).toBe("21"); // the new page is still wanted
    clips.start(12);
    next(); // and back again
    clips.want(page(1));
    await pass();
    expect([clips.playing, sound.now]).toEqual([0, ""]);
  });

  it("with five new cards the clip of the page's own song goes on, and one of an old card stops", async () => {
    clips.start(11);
    end();
    end = clips.want([11, 21, 22, 23, 24, 25]);
    await pass();
    expect(sound.now).toBe(clipOf(11));
    clips.start(21);
    end();
    clips.want([11, 31, 32, 33, 34, 35]);
    await pass();
    expect([clips.playing, sound.now]).toEqual([0, ""]);
  });
});
