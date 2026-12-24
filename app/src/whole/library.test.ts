// The listener's own library: a playlist made, sorted, shared, saved as a file and restored on an empty phone. Tests 19, 21 and 23 of HANDOVER-APP.md.
import { afterEach, beforeEach, expect, it, jest } from "@jest/globals";
import { LIBRARY, PANELS, PLAYLIST, SETTINGS, SHARE, WORDS } from "../texts.ts";
import { Phone } from "./phone.ts";
import { SITE } from "./web.ts";

jest.setTimeout(120_000);
let phone: Phone;
beforeEach(() => { phone = new Phone(); });
afterEach(async () => { await phone.end(); });

const TITLES = ["Tum Hi Ho", "Kesariya", "Naatu Naatu"];
/** The titles of a list, from top to bottom, by the menus beside them */
const listed = () => phone.names().flatMap((name) => /^More for (.+)$/.exec(name)?.[1] ?? []);
const sorting = () => phone.names().flatMap((name) => /^Take (.+) out$/.exec(name)?.[1] ?? []);
const openList = async (name: string) => {
  await phone.tab(WORDS.library, "/library");
  await phone.tap(new RegExp(`^${name}, `));
};
const settings = async () => {
  await phone.tab(WORDS.library, "/library");
  await phone.tap(WORDS.settings);
};

it("a playlist is made, sorted, shared and saved, and comes back on an empty phone", async () => {
  await phone.start();
  await phone.welcome();
  for (const [i, title] of TITLES.entries()) {
    await phone.find(title.toLowerCase(), title);
    await phone.tap(`Add to playlist: ${title}`);
    if (!i) {
      await phone.type(PANELS.nameOfNew, "Night drive");
      await phone.tap(PANELS.make);
    } else await phone.tap(/^Night drive/);
    await phone.see(WORDS.songs(i + 1));
    await phone.back();
  }
  await phone.tap("Like Naatu Naatu");
  await openList("Night drive");
  await phone.see("3 songs");
  expect(listed()).toEqual(TITLES);

  await phone.tap(PLAYLIST.edit);
  await phone.tap(PLAYLIST.up("Naatu Naatu"));
  await phone.pass(1000);
  await phone.tap(PLAYLIST.up("Naatu Naatu"));
  await phone.see(PLAYLIST.moved("Naatu Naatu", 1, 3));
  await phone.tap(PLAYLIST.out("Kesariya"));
  expect(sorting()).toEqual(["Naatu Naatu", "Tum Hi Ho"]);
  await phone.tap(PLAYLIST.undo);
  const order = ["Naatu Naatu", "Tum Hi Ho", "Kesariya"];
  expect(sorting()).toEqual(order);
  await phone.tap(WORDS.done);
  expect(listed()).toEqual(order);

  // The app is closed by force a moment later
  await phone.stop();
  await phone.start();
  await openList("Night drive");
  await phone.see("3 songs");
  expect(listed()).toEqual(order);
  await phone.tap(SHARE.says("Night drive"));
  const [shared = ""] = phone.shared;
  expect(shared).toContain("Night drive: 3 songs");
  const link = /https:\S+/.exec(shared)?.[0] ?? "";
  expect(link.startsWith(`${SITE}/`)).toBe(true);

  await settings();
  await phone.tap(SETTINGS.save);
  await phone.until(() => phone.sent.length === 1, "no file was sent");
  const [file] = phone.sent;
  expect(file!.name).toBe("song-next-door-2027-01-15.json");
  expect(phone.files.size).toBeGreaterThan(0);

  // Another phone, with nothing on it but one song that is liked
  await phone.end();
  phone = new Phone();
  await phone.start();
  await phone.welcome({ languages: [] });
  await phone.find("kabira", "Kabira");
  await phone.tap("Like Kabira");

  await settings();
  phone.picks = null; // the window is closed again
  await phone.tap(SETTINGS.restore);
  await phone.pass(500);
  expect(phone.screen().some((text) => /^Added|not a saved/.test(text))).toBe(false);
  for (const text of ["", "{", "[]", "null", JSON.stringify({ app: "another" }), file!.text.slice(0, -20), file!.text.replace("Tum Hi Ho", "\u0000".repeat(9)).replace('"format":1', '"format":2'), "x".repeat(6_000_000)]) {
    phone.picks = { name: "some.json", text };
    await phone.tap(SETTINGS.restore);
    await phone.see(`${SETTINGS.noLibrary} ${SETTINGS.unchanged}`);
  }
  phone.picks = file!;
  await phone.tap(SETTINGS.restore);
  await phone.see("Added 1 liked song, 1 playlist, 3 songs in playlists and 3 songs in your history.");
  await phone.tap(SETTINGS.restore);
  await phone.see(SETTINGS.nothingNew);

  await openList("Night drive");
  await phone.see("3 songs");
  expect(listed()).toEqual(order);
  await openList(WORDS.likedSongs);
  await phone.see("Kabira");
  expect(listed().sort()).toEqual(["Kabira", "Naatu Naatu"]);
  await openList(WORDS.history);
  await phone.see(/^4 songs/);

  // The link that was shared shows the same list, and "Keep" makes a second one
  await phone.link(link);
  await phone.see(SHARE.from);
  await phone.until(() => listed().length === 3, "the shared songs did not come");
  expect(listed()).toEqual(order);
  await phone.tap(SHARE.keep);
  await phone.tap(SHARE.toKept);
  await phone.see(PLAYLIST.edit);
  expect(listed()).toEqual(order);
  await openList("Night drive 2");
  await phone.tap(PLAYLIST.edit);
  await phone.tap(PLAYLIST.delete);
  await phone.see(PLAYLIST.deleteQuestion);
  await phone.tap(PLAYLIST.delete);
  await phone.see(PLAYLIST.all);
  await phone.until(() => !phone.has("Night drive 2, 3 songs"), "the playlist is still there", 200);
  expect(phone.has("Night drive, 3 songs")).toBe(true);

  // The history goes, and Home has forgotten the visit with it
  await settings();
  await phone.tap(SETTINGS.clear);
  await phone.tap(SETTINGS.clearYes);
  await phone.see(SETTINGS.cleared);
  await openList(WORDS.history);
  await phone.see(LIBRARY.noHistory);
  await phone.tap(WORDS.home);
  await phone.notSee(/^Next after/);
});
