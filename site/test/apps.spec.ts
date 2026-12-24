import { expect, it } from "vitest";
import { appLinks, usualLink } from "../src/apps.ts";

it("five apps, each with a search for title and main singer", () => {
  expect(appLinks("Tum Hi Ho", "Arijit Singh", true)).toEqual([
    ["YouTube", "https://www.youtube.com/results?search_query=Tum%20Hi%20Ho%20Arijit%20Singh"],
    ["Spotify", "https://open.spotify.com/search/Tum%20Hi%20Ho%20Arijit%20Singh"],
    ["YouTube Music", "https://music.youtube.com/search?q=Tum%20Hi%20Ho%20Arijit%20Singh"],
    ["Amazon Music", "https://music.amazon.in/search/Tum%20Hi%20Ho%20Arijit%20Singh"],
    ["JioSaavn", "https://www.jiosaavn.com/search/song/Tum%20Hi%20Ho%20Arijit%20Singh"],
  ]);
});

it("signs that mean something in an address stay part of the title", () => {
  const [youtube, spotify, music, amazon] = appLinks("50/50 & More? #1", "A+B", true).map(([, address]) => new URL(address)) as [URL, URL, URL, URL];
  expect(spotify.pathname).toBe("/search/50%2F50%20%26%20More%3F%20%231%20A%2BB");
  expect(amazon.pathname).toBe(spotify.pathname);
  expect(youtube.searchParams.get("search_query")).toBe("50/50 & More? #1 A+B");
  expect(music.searchParams.get("q")).toBe("50/50 & More? #1 A+B");
});

it("without clips, Apple Music is one more plain link", () => {
  expect(appLinks("Duet", "", false).at(-1)).toEqual(["Apple Music", "https://music.apple.com/in/search?term=Duet"]);
});

it("the usual app gets the address that the panel has for it", () => {
  for (const clips of [true, false]) for (const [name, address] of appLinks("50/50 & More?", "Asha", clips)) expect(usualLink(name, "50/50 & More?", "Asha", clips)).toBe(address);
});

it("no app, an unknown one, and one that the panel may not name lead nowhere, so the panel asks", () => {
  for (const app of [undefined, "", "spotify", "Gaana", "javascript:alert(1)", "__proto__"]) expect(usualLink(app, "Duet", "", false)).toBe("");
  expect(usualLink("Apple Music", "Duet", "", true)).toBe("");
  expect(usualLink("Apple Music", "Duet", "", false)).toBe("https://music.apple.com/in/search?term=Duet");
});

it("half a letter in a title does not break the page: a card asks for the address while it is drawn", () => {
  expect(usualLink("Spotify", "Duet \ud83d", "Asha", true)).toBe("https://open.spotify.com/search/Duet%20%20Asha");
});
