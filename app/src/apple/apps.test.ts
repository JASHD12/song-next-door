// Test 31 of HANDOVER-APP.md, the links. The panel and the one tap are in full.test.tsx.
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "@jest/globals";
import type { Kept } from "../contracts.ts";
import { appLinks, APPS, usualLink } from "./apps.ts";

const song: Kept = { key: "a:1", title: "Tum Hi Ho (From \"Aashiqui 2\")", singers: ["Arijit Singh", "Mithoon"], film: "Aashiqui 2", year: 2013, language: "hi" };
const text = "Tum%20Hi%20Ho%20(From%20%22Aashiqui%202%22)%20Arijit%20Singh";
const LINKS = [
  ["YouTube", `https://www.youtube.com/results?search_query=${text}`],
  ["Spotify", `https://open.spotify.com/search/${text}`],
  ["YouTube Music", `https://music.youtube.com/search?q=${text}`],
  ["Amazon Music", `https://music.amazon.in/search/${text}`],
  ["JioSaavn", `https://www.jiosaavn.com/search/song/${text}`],
  ["Apple Music", `https://music.apple.com/in/search?term=${text}`],
];

it("31: a search for title and main singer at each of the six apps, in the order of Welcome", () => {
  expect(APPS).toEqual(["YouTube", "Spotify", "YouTube Music", "Amazon Music", "JioSaavn", "Apple Music"]);
  expect(appLinks(song, false)).toEqual(LINKS);
});

it("31: while clips are on, the panel does not name Apple Music", () => expect(appLinks(song, true)).toEqual(LINKS.slice(0, 5)));

it("the addresses are the website's", () => {
  const site = readFileSync(path.join(__dirname, "../../../site/src/apps.ts"), "utf8");
  for (const [name, address] of LINKS) expect(site).toContain(`["${name}", \`${address!.replace(text, "${text}")}\`]`);
});

it("31: one tap leads to the search of the usual app, and for Apple Music to the link of the badge", () => {
  const badge = "https://music.apple.com/in/album/x/2?i=1&uo=4";
  for (const [name, address] of LINKS) expect(usualLink(name!, song)).toBe(address);
  expect(usualLink("Apple Music", song, badge)).toBe(badge);
  expect(usualLink("Apple Music", song, "")).toBe(LINKS[5]![1]);
  expect(usualLink("Spotify", song, badge)).toBe(LINKS[1]![1]);
  for (const name of ["", "Ask me each time", "Winamp", "constructor"]) expect(usualLink(name, song, badge)).toBe("");
});

it("songs without a singer, in other scripts, and cut in the middle of a letter", () => {
  expect(usualLink("Spotify", { ...song, title: "Lonely Song", singers: [] })).toBe("https://open.spotify.com/search/Lonely%20Song");
  expect(decodeURIComponent(usualLink("Spotify", { ...song, title: "कल हो ना हो / 100% & more?", singers: ["சித்ரா"] }))).toBe("https://open.spotify.com/search/कल हो ना हो / 100% & more? சித்ரா");
  expect(usualLink("Spotify", { ...song, title: "Heart 💛 \ud83d", singers: [] })).toBe(`https://open.spotify.com/search/${encodeURIComponent("Heart 💛")}`);
});
