import { expect, it } from "vitest";
import { appLinks } from "../src/apps.ts";

it("three apps, each with a search for title and main singer", () => {
  expect(appLinks("Tum Hi Ho", "Arijit Singh", true)).toEqual([
    ["Spotify", "https://open.spotify.com/search/Tum%20Hi%20Ho%20Arijit%20Singh"],
    ["YouTube Music", "https://music.youtube.com/search?q=Tum%20Hi%20Ho%20Arijit%20Singh"],
    ["JioSaavn", "https://www.jiosaavn.com/search/song/Tum%20Hi%20Ho%20Arijit%20Singh"],
  ]);
});

it("signs that mean something in an address stay part of the title", () => {
  const [[, spotify], [, youtube]] = appLinks("50/50 & More? #1", "A+B", true) as [[string, string], [string, string]];
  expect(new URL(spotify).pathname).toBe("/search/50%2F50%20%26%20More%3F%20%231%20A%2BB");
  expect(new URL(youtube).searchParams.get("q")).toBe("50/50 & More? #1 A+B");
});

it("without clips, Apple Music is one more plain link", () => {
  expect(appLinks("Duet", "", false).at(-1)).toEqual(["Apple Music", "https://music.apple.com/in/search?term=Duet"]);
});
