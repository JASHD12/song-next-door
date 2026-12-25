// The pages that are drawn while the site is built. Section 7.3 of HANDOVER.md.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { asked } from "../src/address.ts";
import { drawShared, drawSong, drawStart, drawText, oldPages } from "../src/draw.tsx";
import { openLibrary } from "../src/library.ts";
import type { Ready } from "../src/page.ts";
import type { Next } from "../src/rank.ts";
import { FILE, ROW, small } from "./small.ts";

const shell = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const NEXT = new Map<number, Next[]>([[ROW.first, [[ROW.otherSinger, 900, 0], [ROW.sameFilm, 500, 1], [ROW.sameAlbum, 400, 2], [ROW.duet, 300, 2]]]]);
const ready = (html: string) => JSON.parse(/<script type="application\/json" id="ready">(.*?)<\/script>/s.exec(html)![1]!) as Ready;
const says = (html: string, name: string) => new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`).exec(html)?.[1];

it("the start page says why, with the measured numbers", async () => {
  const { site } = JSON.parse(readFileSync(new URL("../../docs/results.json", import.meta.url), "utf8"));
  const html = drawStart(shell, await openLibrary(structuredClone(FILE), NEXT)).replace(/<[^>]+>/g, "");
  const oneIn = (name: string) => Math.round(100 / site[name].right);
  expect(html).toContain(`among our five in about 1 of ${oneIn("Song Next Door")} cases`);
  expect(html).toContain(`by the same singer: 1 of ${oneIn("same singer")}.`);
});

describe("the page of a song", async () => {
  const lib = await openLibrary(structuredClone(FILE), NEXT);
  const { address, html } = drawSong(shell, lib, ROW.first, "https://x.test");
  it("says in its head what WhatsApp shows", () => {
    expect(address).toBe("/song/first-song-1001");
    expect(html).toContain("<title>First Song | Song Next Door</title>");
    expect(says(html, "og:title")).toBe("First Song by Asha");
    expect(says(html, "og:description")).toBe("Songs next door: Other Song, Second Song, Album Song");
    expect(says(html, "og:url")).toBe("https://x.test/song/first-song-1001");
    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(html.match(/og:title/g)).toHaveLength(1);
  });
  it("stays out of search engines for now, as shared lists do, and the start page does not", () => {
    expect(says(html, "robots")).toBe("noindex");
    expect(says(drawStart(shell, lib), "robots")).toBeUndefined();
  });
  it("shows the song and the best pick, with its reason, before any script runs", () => {
    const page = html.slice(html.indexOf('<div id="app">'), html.indexOf("<script type=\"application/json\""));
    expect(page).toMatch(/<h1 [^>]*>First Song<\/h1>/);
    expect(page).toContain('<a href="/song/other-song-1005">Other Song</a>');
    expect(page).toContain("Often played with First Song");
    expect(page).not.toContain("Second Song");
  });
  it("carries what it was drawn from", () => {
    const { version, view, cards } = ready(html);
    expect(version).toBe(FILE.version);
    expect(view).toMatchObject({ at: "song", song: { id: 1001, row: 0, page: address } });
    expect(cards).toMatchObject([{ song: { id: 1005 }, card: { src: "engine" }, reason: "Often played with First Song", mark: "" }]);
  });
  it("works for a song without singer, year, film and next songs", () => {
    const { html } = drawSong(shell, lib, ROW.lonely, "");
    expect(says(html, "og:title")).toBe("Lonely Song");
    expect(says(html, "og:url")).toBeUndefined();
  });
  it("never turns a name into page code", async () => {
    const file = structuredClone(FILE);
    file.songs[ROW.first]![1] = "</script><img src=x>\"$&$'";
    file.singers[0] = "<b>Asha</b>";
    const { html } = drawSong(shell, await openLibrary(file, NEXT), ROW.first, "");
    expect(html).not.toMatch(/<img src=x|<b>Asha/);
    expect(html.match(/<\/script>/g)).toHaveLength(3); // of the colours, of the data and of the page
    const { view } = ready(html);
    expect(view.at === "song" && view.song.facts).toMatchObject({ title: "</script><img src=x>\"$&$'", singers: ["<b>Asha</b>", "Music Man"] });
  });
});

it("the page for shared lists has a plain name and picture, and tells no address, because that would be one without the list", async () => {
  const lib = await small();
  const { address, html } = drawShared(shell, lib);
  expect(address).toBe("/list");
  expect(html).toContain("<title>A shared list | Song Next Door</title>");
  expect(["og:title", "og:description", "og:url", "robots"].map((name) => says(html, name))).toEqual(["A list of songs for you", "Somebody shared a list of songs with you. Open the link to see them.", undefined, "noindex"]);
  expect(html.match(/<title>|og:title/g)).toHaveLength(2);
  expect(html).toContain("<!--sharing picture-->"); // the build has filled it before: see tools/pages.ts
  expect(html).toMatch(/<p class="notice" role="status">Loading songs…<\/p>/);
  expect(ready(html)).toEqual({ version: FILE.version, view: { at: "waiting", chart: false }, cards: [] });
  // The rest of the page is that of the start page: the same scripts, fonts and styles. Only the start page can stand at an address that asks for something else
  const files = (page: string) => page.match(/<(?:script|link)\b[^>]*>/g);
  expect([...files(html)!, '<script src="/asked.js">'].sort()).toEqual([...files(drawStart(shell, lib))!].sort());
});

it("the start page is complete before any script runs", async () => {
  const lib = await small();
  const html = drawStart(shell, lib);
  expect(html).toContain('<h2 id="examples">Start with one of these</h2>');
  expect(html).toContain("<title>Song Next Door</title>");
  expect(ready(html)).toMatchObject({ version: FILE.version, view: { at: "start", gone: "" }, cards: [] });
  expect(html).not.toMatch(/<!--(page|ready)-->/);
});

it("every page leads to Privacy and Terms, as YouTube asks of every site with its player", async () => {
  // Section III.A of https://developers.google.com/youtube/terms/developer-policies
  const pages = ["about", "privacy", "terms", "404"].map((name) => drawText(readFileSync(new URL(`../${name}.html`, import.meta.url), "utf8")));
  for (const html of [drawStart(shell, await small()), ...pages]) for (const link of ["/privacy", "/terms"]) expect(html).toContain(`<a href="${link}">`);
});

it("every page leads to the visitor's own songs before any script runs", async () => {
  const lib = await small();
  const pages = ["about", "privacy", "terms", "404"].map((name) => drawText(readFileSync(new URL(`../${name}.html`, import.meta.url), "utf8")));
  for (const html of [drawStart(shell, lib), drawSong(shell, lib, ROW.first, "").html, ...pages]) expect(html).toMatch(/<a class="yours" href="\/\?my=songs"><svg.*?<\/svg><span>Your songs<\/span><\/a>/);
});

it("About, Privacy, Terms and \"not found\" get the same head and foot as the rest", () => {
  for (const name of ["about", "privacy", "terms", "404"]) {
    const html = drawText(readFileSync(new URL(`../${name}.html`, import.meta.url), "utf8"));
    expect(html, name).toContain('<a class="brand" href="/">');
    expect(html, name).toContain('<footer class="foot">');
    expect(html, name).not.toMatch(/<!--(top|foot|door|\d+ doors)-->/);
  }
});

describe("the old address of a song whose number was wrong", async () => {
  const lib = await openLibrary({ ...structuredClone(FILE), moved: [[5001, 1001], [5005, 1005, "Wrong Name"], [5009, 4444]] }, NEXT);
  it("has the page of the song, which tells the new address. A song that we do not have any more has none", () => {
    expect(oldPages(lib)).toEqual([{ address: "/song/first-song-5001", row: ROW.first }, { address: "/song/wrong-name-5005", row: ROW.otherSinger }]);
    expect(says(drawSong(shell, lib, oldPages(lib)[0]!.row, "https://x.test").html, "og:url")).toBe("https://x.test/song/first-song-1001");
    expect(oldPages({ ...lib, file: FILE })).toEqual([]);
  });
});

it("the start page keeps back what the build has drawn while its address asks for something else", async () => {
  const lib = await small();
  expect(drawStart("<head></head>", lib)).toBe('<head><script src="/asked.js"></script></head>');
  const script = readFileSync(new URL("../public/asked.js", import.meta.url), "utf8");
  expect(drawShared("<head></head>", lib).html + drawSong("<head></head>", lib, ROW.first, "").html).not.toContain("asked.js");
  /** Is the page kept back at this address, and does it show in the end, whatever happens? */
  const kept = (search: string) => {
    const classes = new Set<string>();
    let end = () => {};
    const root = { classList: { add: (name: string) => classes.add(name), remove: (name: string) => classes.delete(name) } };
    new Function("location", "document", "addEventListener", script)({ search }, { documentElement: root }, (when: string, run: () => void) => { if (when === "DOMContentLoaded") end = run; });
    const before = classes.has("asked");
    end();
    expect(classes.size).toBe(0);
    return before;
  };
  const all = ["song=1&chart=kn", "language=Tamil", "singer=A", "film=B&of=1", "find=c", "best=hi-1990", "chart=india", "my=songs"];
  for (const search of all) expect([search, asked({ pathname: "/", search: `?${search}` }) !== null, kept(`?${search}`), kept(`?utm_source=x&${search}`)]).toEqual([search, true, true, true]);
  for (const search of ["", "?", "?utm_source=chat", "?song=", "?mysong=1", "?x=song"]) expect([search, asked({ pathname: "/", search }), kept(search)]).toEqual([search, null, false]);
});
