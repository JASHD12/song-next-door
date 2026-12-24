import { describe, expect, it } from "vitest";
import { asked, filmList, languageList, singerList, songLink, songPage } from "../src/address.ts";
import { listOf, moreOf } from "../src/lists.ts";
import { ROW, small } from "./small.ts";

const at = (address: string) => asked(new URL(address, "https://x.test"));

describe("addresses", () => {
  it("a song has a page with its name for people and its number for us", () => {
    expect(songPage("Tum Hi Ho", 7)).toBe("/song/tum-hi-ho-7");
    expect(songPage("Déjà Vu (From \"50/50\")", 7)).toBe("/song/deja-vu-from-50-50-7");
    expect(songPage("आओ", 7)).toBe("/song/song-7");
    for (const address of ["/song/tum-hi-ho-7", "/song/an-old-name-7", "/song/7", songPage("99 Luftballons", 7), songLink(7)]) expect(at(address), address).toEqual({ song: 7 });
  });
  it("the link to a song of one language's chart names that language, and no other word is taken for one", () => {
    expect(songLink(7, "kn")).toBe("/?song=7&chart=kn");
    expect(at(songLink(7, "kn"))).toEqual({ song: 7, chart: "kn" });
    for (const address of ["/?song=7&chart=xx", "/?song=7&chart="]) expect(at(address), address).toEqual({ song: 7 });
    expect(at("/?chart=kn")).toBeNull();
  });
  it("nothing else is a song", () => {
    for (const address of ["/", "/song/", "/song/tum-hi-ho", "/song/7/8", "/about", "/?q=7"]) expect(at(address), address).toBeNull();
    expect(at("/?song=seven")).toEqual({ song: NaN });
  });
  it("names keep every sign on the way into an address and back", () => {
    for (const name of ["A. R. Rahman", "Kapoor & Sons (Since 1921)", "50% + 1 = #1?", "अमित"]) {
      expect(at(languageList(name))).toEqual({ language: name });
      expect(at(singerList(name))).toEqual({ singer: name });
      expect(at(filmList(name, 7))).toEqual({ film: name, of: 7 });
    }
  });
});

describe("lists", async () => {
  const lib = await small();
  const list = (address: string) => listOf(lib, at(address) as Parameters<typeof listOf>[1]);
  it("the songs of a language, a singer or a film, best known first", () => {
    expect(list("/?language=Hindi")).toEqual({ title: "Hindi songs", rows: [0, 1, 2, 3, 4, 7, 8] });
    expect(list("/?singer=Asha")).toEqual({ title: "Songs by Asha", rows: [ROW.first, ROW.sameAlbum, ROW.duet] });
    expect(list("/?film=Big+Film&of=1002")).toEqual({ title: "Songs from Big Film", rows: [ROW.first, ROW.sameFilm] });
  });
  it("no list for what we do not have, and never for Other", () => {
    for (const address of ["/?language=Klingon", "/?language=Other", "/?singer=Nobody", "/?film=Big+Film", "/?film=Big+Film&of=1003", "/?film=Another&of=1001"]) expect(list(address), address).toBeNull();
  });
  it("names under a title lead to a list only when it has another song", () => {
    expect(moreOf(lib, ROW.first)).toEqual({ film: "/?film=Big+Film&of=1001", singers: ["/?singer=Asha", "/?singer=Music+Man"] });
    expect(moreOf(lib, ROW.otherSinger)).toEqual({ film: "", singers: ["/?singer=Chand"] });
    expect(moreOf(lib, 7)).toEqual({ film: "", singers: [""] });
    expect(moreOf(lib, ROW.lonely)).toEqual({ film: "", singers: [] });
  });
});
