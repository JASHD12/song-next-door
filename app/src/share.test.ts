// "Share", of test 12 in HANDOVER-APP.md: it gives the address that the website uses.
import { beforeEach, expect, it, jest } from "@jest/globals";
import { Share } from "react-native";
import { addressOf, shareSong } from "./share.ts";
import { addChart, asked, type Library } from "./shared.ts";
import { ARTIST_SONGS, CHART_SONG, pretendApp, ROW } from "./test/pretend.tsx";

const SITE = "https://site.example";
const share = jest.spyOn(Share, "share");
const texts = () => share.mock.calls.map(([content]) => (content as { message: string }).message);
let time = 1_800_000_000_000;
beforeEach(() => {
  share.mockReset().mockResolvedValue({ action: "sharedAction", activityType: undefined });
  jest.spyOn(Date, "now").mockImplementation(() => time);
  time += 60_000;
});

it("a song goes out with its page on the website. A song of the chart, and one that has left our list, have none", async () => {
  const { songs } = await pretendApp();
  const [chart = -1] = addChart(songs.lib as Library, [CHART_SONG]);
  const gone = { ...songs.kept(ROW.first), key: "a:77", title: "Gone" } as const;
  const all = [songs.kept(ROW.first), songs.kept(chart), gone];
  expect(all.map((song) => addressOf(song, songs, SITE))).toEqual([`${SITE}/song/first-song-1001`, `${SITE}/?song=2001`, `${SITE}/?song=77`]);
  // Each of them leads back to the same song
  for (const song of all) expect(asked(new URL(addressOf(song, songs, SITE)))).toEqual({ song: Number(song.key.slice(2)) });
  shareSong(songs.kept(ROW.first), songs, SITE);
  expect(texts()).toEqual([`${SITE}/song/first-song-1001`]);
});

it("a song from the chart of a language goes out with the name of that chart", async () => {
  const { songs } = await pretendApp();
  const [row = -1] = addChart(songs.lib as Library, [{ ...CHART_SONG, genre: "Kannada" }], "kn");
  expect(addressOf(songs.kept(row), songs, SITE)).toBe(`${SITE}/?song=2001&chart=kn`);
});

it("before the songs are open, a stored song goes out with its page", async () => {
  const { songs } = await pretendApp();
  const song = songs.kept(ROW.duet);
  songs.lib = null;
  expect(addressOf(song, songs, SITE)).toBe(`${SITE}/song/duet-1004`);
});

it("an artist song goes out with title and artist, because the website has no page for it", async () => {
  const { songs, artists } = await pretendApp();
  shareSong(artists.kept(ARTIST_SONGS[0]!), songs, SITE);
  expect(texts()).toEqual(["Own Song by Farah"]);
});

it("nothing goes out while the website has no address, and two quick taps open one window", async () => {
  const { songs, artists } = await pretendApp();
  shareSong(songs.kept(ROW.first), songs, "");
  shareSong(artists.kept(ARTIST_SONGS[0]!), songs, "");
  expect(share).not.toHaveBeenCalled();
  share.mockRejectedValue(new Error("no window"));
  shareSong(songs.kept(ROW.first), songs, SITE);
  shareSong(songs.kept(ROW.first), songs, SITE);
  expect(share).toHaveBeenCalledTimes(1);
  time += 1500;
  shareSong(songs.kept(ROW.duet), songs, SITE);
  await Promise.resolve();
  expect(texts()).toEqual([`${SITE}/song/first-song-1001`, `${SITE}/song/duet-1004`]);
});
