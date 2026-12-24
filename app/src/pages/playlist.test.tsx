// The page of a playlist: tests 20, 40 and 41 of HANDOVER-APP.md as far as they concern it, sorting with a thumb and with a screen reader, names, and deleting.
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import type { Kept } from "../contracts.ts";
import { ARTIST_SONGS, pretendApp, type PretendApp, ROW, show } from "../test/pretend.tsx";
import { PlaylistPage } from "./playlist.tsx";

const GONE: Kept = { key: "a:9999", title: "Old Song", singers: ["Zeba"], film: "Old Film", year: 1999, language: "hi" };

let app: PretendApp;
let night = 0;

/** A playlist with these songs, and its page */
async function playlist(songs: Kept[], name = "Night") {
  night = await app.store.makePlaylist(name);
  for (const song of songs) await app.store.addTo(night, song);
  const shown = await show(<PlaylistPage />, `/playlist/${night}`, app);
  await screen.findByRole("header", { name });
  return shown;
}
const rows = (...names: (keyof typeof ROW)[]) => names.map((name) => app.songs.kept(ROW[name]));
const five = () => rows("first", "sameFilm", "duet", "lonely", "tamil"); // First Song, Second Song, Duet, Lonely Song, Tamil Song

const tap = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
/** What the store has */
const stored = async () => (await app.store.playlist(night))?.songs.map(({ title }) => title);
/** What stands on the page in the mode "Edit", from top to bottom */
const seen = () => screen.getAllByRole("button", { name: /^Take .* out$/ }).map((button) => /^Take (.*) out$/.exec(String(button.props["accessibilityLabel"]))?.[1]);
/** Says yes to the second question: the button there has the name of the one on the page */
const sure = () => {
  const yes = screen.getAllByRole("button", { name: "Delete playlist" }).at(-1);
  if (!yes) throw new Error("no second question");
  return fireEvent.press(yes);
};
const wait = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });

beforeEach(async () => { app = await pretendApp(); });

describe("a playlist", () => {
  it("shows name, number and songs, and a tap opens the page of a song", async () => {
    const { at } = await playlist(five());
    expect(screen.getByText("5 songs")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /Song|Duet/ }).map((row) => String(row.props["accessibilityLabel"])).filter((label) => /^(First|Second|Duet|Lonely|Tamil)/.test(label)).map((label) => label.split(",")[0]))
      .toEqual(["First Song", "Second Song", "Duet", "Lonely Song", "Tamil Song"]);
    await tap(/^Second Song/);
    expect(at()).toBe("/song/1002?from=playlist");
  });

  it("has friendly words and a way on while it is empty", async () => {
    const { at } = await playlist([]);
    expect(screen.getByText("0 songs")).toBeTruthy();
    expect(screen.getByText(/This playlist has no songs yet/)).toBeTruthy();
    await tap("Find a song");
    expect(at()).toMatch(/^\/search/);
  });

  it("says so when there is no such playlist, and leads to the library", async () => {
    const { at } = await show(<PlaylistPage />, "/playlist/77", app);
    expect(await screen.findByText("This playlist is not there any more.")).toBeTruthy();
    await tap("Go to your library");
    expect(at()).toBe("/library");
  });

  it("follows the store: a song that comes from elsewhere is there at once", async () => {
    await playlist(rows("first"));
    await act(() => app.store.addTo(night, app.songs.kept(ROW.duet)));
    expect(await screen.findByText("2 songs")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Duet/ })).toBeTruthy();
  });
});

describe("sorting", () => {
  it("moves a song up and down, one place for each tap, and says where it is", async () => {
    await playlist(five());
    await tap("Edit");
    expect(screen.getByText("Tap an arrow to move a song. Hold it to move it all the way.")).toBeTruthy();
    await tap("Move Duet up");
    expect(seen()).toEqual(["First Song", "Duet", "Second Song", "Lonely Song", "Tamil Song"]);
    expect(screen.getByText("Duet is number 2 of 5 now.")).toBeTruthy();
    await wait(1000);
    await tap("Move First Song down");
    expect(await stored()).toEqual(["Duet", "First Song", "Second Song", "Lonely Song", "Tamil Song"]);
    expect(seen()).toEqual(await stored());
  });

  it("two quick taps on Up move the song two places, also when the store is slow", async () => {
    await playlist(five());
    await tap("Edit");
    // The store takes its time, and is watched after every single change
    const order: string[] = [];
    const { move } = app.store;
    let go: (() => void)[] = [];
    app.store.move = async (...what) => {
      await new Promise<void>((done) => go.push(done));
      await move.apply(app.store, what);
      order.push((await stored())?.join() ?? "");
    };
    await tap("Move Lonely Song up");
    await tap("Move Lonely Song up");
    const wished = ["First Song", "Lonely Song", "Second Song", "Duet", "Tamil Song"];
    expect(seen()).toEqual(wished);
    for (let i = 0; i < 2; i++) {
      await act(async () => { go.shift()?.(); });
      expect(seen()).toEqual(wished); // the first answer does not bring the old order back
    }
    expect(order).toEqual(["First Song,Second Song,Lonely Song,Duet,Tamil Song", wished.join()]);
    expect(await stored()).toEqual(wished);
  });

  it("two taps that come before the page is drawn again count twice", async () => {
    await playlist(five());
    await tap("Edit");
    const up = screen.getByRole("button", { name: "Move Tamil Song up" });
    await act(async () => { for (let i = 0; i < 2; i++) up.props["onClick"]({ nativeEvent: {}, stopPropagation() {} }); });
    expect(seen()).toEqual(["First Song", "Second Song", "Tamil Song", "Duet", "Lonely Song"]);
    expect(await stored()).toEqual(seen());
  });

  it("a quick second tap at the same spot means the same song, although its neighbour stands there now", async () => {
    await playlist(five());
    await tap("Edit");
    await tap("Move Tamil Song up"); // now Lonely Song stands under the thumb
    await tap("Move Lonely Song up");
    await tap("Move Lonely Song up");
    expect(seen()).toEqual(["First Song", "Tamil Song", "Second Song", "Duet", "Lonely Song"]);
    // At the top it stays there, and the neighbour does not go off instead
    await tap("Move Lonely Song up");
    await tap("Move Lonely Song up");
    expect(seen()).toEqual(["Tamil Song", "First Song", "Second Song", "Duet", "Lonely Song"]);
    // After a moment the button belongs to its own song again
    await wait(1000);
    await tap("Move Lonely Song up");
    expect(seen()).toEqual(["Tamil Song", "First Song", "Second Song", "Lonely Song", "Duet"]);
    expect(await stored()).toEqual(seen());
  });

  it("a held arrow goes all the way, and Undo leads back to where the song was", async () => {
    await playlist(five());
    await tap("Edit");
    await fireEvent(screen.getByRole("button", { name: "Move Lonely Song up" }), "longPress");
    expect(seen()[0]).toBe("Lonely Song");
    await tap("Undo");
    expect(await stored()).toEqual(["First Song", "Second Song", "Duet", "Lonely Song", "Tamil Song"]);
    expect(seen()).toEqual(await stored());
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
    await fireEvent(screen.getByRole("button", { name: "Move First Song down" }), "longPress");
    expect(seen().at(-1)).toBe("First Song");
    // Several taps are one way
    await wait(1000);
    for (let i = 0; i < 3; i++) await tap("Move First Song up");
    expect(seen().indexOf("First Song")).toBe(1);
    await tap("Undo");
    expect(seen()).toEqual(["First Song", "Second Song", "Duet", "Lonely Song", "Tamil Song"]);
  });

  it("the first song has no way up, and the last none down", async () => {
    await playlist(five());
    await tap("Edit");
    const off = (name: string) => screen.getByRole("button", { name }).props["accessibilityState"].disabled;
    expect([off("Move First Song up"), off("Move First Song down"), off("Move Tamil Song up"), off("Move Tamil Song down")]).toEqual([true, false, false, true]);
    await tap("Move First Song up");
    expect(seen()[0]).toBe("First Song");
  });

  it("works with a screen reader: every button names its song, the whole way is an action, and the new place is read out", async () => {
    await playlist(five());
    await tap("Edit");
    const said = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    expect(screen.getByLabelText("3, Duet, Small Album, Bela, 2005")).toBeTruthy();
    for (const { title } of five()) for (const name of [`Move ${title} up`, `Move ${title} down`, `Take ${title} out`]) expect(screen.getByRole("button", { name })).toBeTruthy();
    const up = screen.getByRole("button", { name: "Move Tamil Song up" });
    expect(up.props["accessibilityActions"]).toEqual([{ name: "far", label: "Move to the top" }]);
    await fireEvent(up, "accessibilityAction", { nativeEvent: { actionName: "far" } });
    expect(seen()[0]).toBe("Tamil Song");
    expect(said).toHaveBeenLastCalledWith("Tamil Song is number 1 of 5 now.");
  });

  it("the mode ends with Done, and the songs are in the new order", async () => {
    await playlist(five());
    await tap("Edit");
    await tap("Move Duet up");
    await tap("Done");
    expect(screen.queryByRole("button", { name: "Move Duet up" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
    expect(screen.getByRole("button", { name: "Edit" })).toBeTruthy();
  });
});

describe("taking songs out", () => {
  it("takes a song out, says so, and Undo brings it back to its place", async () => {
    await app.store.like(app.songs.kept(ROW.duet));
    await playlist(five());
    await tap("Edit");
    await tap("Take Duet out");
    expect(await stored()).toEqual(["First Song", "Second Song", "Lonely Song", "Tamil Song"]);
    expect(screen.getByText("Duet is out of this playlist.")).toBeTruthy();
    expect(screen.getByText("4 songs")).toBeTruthy();
    expect(app.store.isLiked("a:1004")).toBe(true);
    await tap("Undo");
    expect(await stored()).toEqual(["First Song", "Second Song", "Duet", "Lonely Song", "Tamil Song"]);
    expect(seen()).toEqual(await stored());
  });

  it("two quick taps take out one song, or two if they are for two", async () => {
    await playlist(five());
    await tap("Edit");
    const out = screen.getByRole("button", { name: "Take Duet out" });
    await tap("Take Second Song out");
    await fireEvent.press(out);
    expect(await stored()).toEqual(["First Song", "Lonely Song", "Tamil Song"]);
  });

  it("the last one out leaves friendly words, and Undo still works", async () => {
    await playlist(rows("first"));
    await tap("Edit");
    expect(screen.queryByText(/Tap an arrow/)).toBeNull(); // nothing to sort
    await tap("Take First Song out");
    expect(screen.getByText(/This playlist has no songs yet/)).toBeTruthy();
    await tap("Undo");
    expect(await stored()).toEqual(["First Song"]);
  });
});

describe("a song that has left our list", () => {
  it("stays readable, opens its page, can be moved and taken out", async () => {
    const { at } = await playlist([...rows("first"), GONE, ...rows("duet")]);
    const row = screen.getByRole("button", { name: /^Old Song/ });
    expect(row.props["accessibilityLabel"]).toBe("Old Song, Old Film, Zeba, 1999");
    await tap("Edit");
    await tap("Move Old Song up");
    expect(await stored()).toEqual(["Old Song", "First Song", "Duet"]);
    await tap("Take Old Song out");
    expect(await stored()).toEqual(["First Song", "Duet"]);
    await tap("Undo");
    await tap("Done");
    await tap(/^Old Song/);
    expect(at()).toBe("/song/9999?from=playlist");
  });
});

describe("artist songs in a playlist", () => {
  const mixed = () => {
    app.artists.songs = ARTIST_SONGS;
    const [own, late, morning] = ARTIST_SONGS.map((song) => app.artists.kept(song));
    if (!own || !late || !morning) throw new Error("no artist songs");
    const [first, duet] = rows("first", "duet");
    if (!first || !duet) throw new Error("no songs");
    return [first, own, duet, late, morning];
  };

  it("Play takes only them, in the order of the list", async () => {
    app.player.on = true;
    await playlist(mixed());
    await tap("Play");
    expect([app.player.now?.title, app.player.queue.map(({ title }) => title), app.player.shuffled]).toEqual(["Own Song", ["Night Song", "Morning Song"], false]);
  });

  it("Shuffle begins anywhere, and each of them gets its turn", async () => {
    app.player.on = true;
    await playlist(mixed());
    jest.spyOn(Math, "random").mockReturnValueOnce(0.5);
    await tap("Shuffle");
    expect([app.player.now?.title, app.player.queue.map(({ title }) => title).sort(), app.player.shuffled]).toEqual(["Night Song", ["Morning Song", "Own Song"], true]);
    await tap("Play");
    expect([app.player.now?.title, app.player.shuffled]).toEqual(["Own Song", false]);
  });

  it("a tap on one plays it and what comes after it. A listed song opens its page", async () => {
    app.player.on = true;
    const { at } = await playlist(mixed());
    await tap(/^Night Song/);
    expect([app.player.now?.title, app.player.queue.map(({ title }) => title), at()]).toEqual(["Night Song", ["Morning Song"], `/playlist/${night}`]);
    await tap(/^Duet/);
    expect(at()).toBe("/song/1004?from=playlist");
  });

  it("without the player, or without such a song, there is no Play and no Shuffle", async () => {
    await playlist(mixed());
    expect([screen.queryByRole("button", { name: "Play" }), screen.queryByRole("button", { name: "Shuffle" })]).toEqual([null, null]);
    expect(screen.getAllByRole("button", { name: /No longer available/ })).toHaveLength(3);
    await screen.unmount();
    app = await pretendApp();
    app.player.on = true;
    await playlist(five());
    expect([screen.queryByRole("button", { name: "Play" }), screen.queryByRole("button", { name: "Shuffle" })]).toEqual([null, null]);
  });
});

describe("Share", () => {
  it("stands at the foot of the wall, names the playlist, and is away while somebody sorts", async () => {
    await playlist(five(), "Rainy \"day\"");
    expect(screen.getByRole("button", { name: "Share Rainy \"day\"" })).toBeTruthy();
    await tap("Edit");
    expect(screen.queryByRole("button", { name: /^Share/ })).toBeNull();
  });
});

describe("another name", () => {
  const rename = async (name: string) => {
    await tap("Rename");
    await fireEvent.changeText(screen.getByLabelText("Name"), name);
  };

  it("takes quotes, and cuts at 300 letters", async () => {
    await playlist(five());
    await tap("Edit");
    const quotes = `Bob's "best"; DROP TABLE songs; -- <b>`;
    await rename(`  ${quotes}  `);
    await tap("Save");
    expect(await screen.findByText(quotes)).toBeTruthy();
    expect((await app.store.playlist(night))?.playlist.name).toBe(quotes);
    const long = "Long name ".repeat(40).trim();
    await rename(long);
    await tap("Save");
    const name = (await app.store.playlist(night))?.playlist.name ?? "";
    expect([name.length, long.startsWith(name)]).toEqual([300, true]);
    expect(await screen.findByText(name)).toBeTruthy(); // in full
  });

  it("spaces alone are no name, and Close changes nothing", async () => {
    await playlist(five());
    await tap("Edit");
    await rename("   \n\t ");
    expect(screen.getByRole("button", { name: "Save" }).props["accessibilityState"].disabled).toBe(true);
    await fireEvent(screen.getByLabelText("Name"), "submitEditing");
    await tap("Save");
    await tap("Close");
    expect((await app.store.playlist(night))?.playlist.name).toBe("Night");
  });

  it("says when another playlist has the name, but not about itself", async () => {
    await app.store.makePlaylist("Wedding");
    await playlist(five());
    await tap("Edit");
    await rename("night");
    expect(screen.queryByText("You already have a playlist with this name.")).toBeNull();
    await fireEvent.changeText(screen.getByLabelText("Name"), " wedding ");
    expect(await screen.findByText("You already have a playlist with this name.")).toBeTruthy();
    await tap("Save"); // it is only a hint
    expect((await app.store.playlists()).map(({ name }) => name)).toEqual(["wedding", "Wedding"]);
  });
});

describe("deleting", () => {
  it("happens only after a second question, keeps the songs in other lists, and leads to the library", async () => {
    const other = await app.store.makePlaylist("Morning");
    await app.store.addTo(other, app.songs.kept(ROW.first));
    await app.store.like(app.songs.kept(ROW.duet));
    const { at } = await playlist(five());
    await tap("Edit");
    await tap("Delete playlist");
    expect(screen.getByRole("header", { name: "Delete this playlist?" })).toBeTruthy();
    await tap("Cancel");
    expect(await stored()).toHaveLength(5);
    await tap("Delete playlist");
    await sure();
    await waitFor(() => expect(at()).toBe("/library"));
    expect((await app.store.playlists()).map(({ name, count }) => [name, count])).toEqual([["Morning", 1]]);
    expect(app.store.isLiked("a:1004")).toBe(true);
  });

  it("while its page goes away, it does not say that the playlist is not there", async () => {
    await playlist(five());
    await tap("Edit");
    const lost: boolean[] = [];
    app.store.watch(() => lost.push(screen.queryByText("This playlist is not there any more.") !== null));
    await tap("Delete playlist");
    await sure();
    expect(lost).toEqual([false]);
  });

  it("a phone that cannot store says so, and the list shows what is really there", async () => {
    await playlist(five());
    await tap("Edit");
    const full = async () => { throw new Error("database or disk is full"); };
    app.store.move = full;
    await tap("Move Duet up");
    expect(await screen.findByText("That did not work. Perhaps the phone is full.")).toBeTruthy();
    expect(seen()).toEqual(["First Song", "Second Song", "Duet", "Lonely Song", "Tamil Song"]);
  });
});
