// The search inside a list, what stays the same after a change, and how a list follows the store.
import { describe, expect, it, jest } from "@jest/globals";
import { act, screen } from "@testing-library/react-native";
import { useCallback } from "react";
import { AccessibilityInfo, Text } from "react-native";
import { useApp } from "../app-context.tsx";
import type { Kept } from "../contracts.ts";
import { ARTIST_SONGS, pretendApp, ROW, show } from "../test/pretend.tsx";
import { factsFor, mergeSongs, songsLike, Told, useStored } from "./saved.tsx";

const song = (id: number, title: string, singers: string[] = [], film = ""): Kept => ({ key: `a:${id}`, title, singers, film, year: 0, language: "hi" });

describe("search inside a list", () => {
  const songs = [
    song(1, "Tum Hi Ho", ["Arijit Singh"], "Aashiqui 2"),
    song(2, "Channa Mereya", ["Arijit Singh", "Pritam"], "Ae Dil Hai Mushkil"),
    song(3, "Raabta", ["Shreya Ghoshal", "Arijit Singh"], "Agent Vinod"),
    song(4, "நெஞ்சே எழு", ["A.R. Rahman"], "Maryan"),
    song(5, "Jeena Jeena", ["Atif Aslam"], "Badlapur"),
    song(6, "Tum Se Hi", ["Mohit Chauhan"], "Jab We Met"),
  ];
  const found = (text: string) => songsLike(songs, text).map(({ key }) => Number(key.slice(2)));

  it("finds title, film and every singer, in any spelling, in the order of the list", () => {
    expect(found("tumhi ho")).toEqual([1]);
    expect(found("तुम ही हो")).toEqual([1]);
    expect(found("aashiqui")).toEqual([1]);
    expect(found("ashikui 2")).toEqual([1]);
    expect(found("arijeet")).toEqual([1, 2, 3]);
    expect(found("pritam")).toEqual([2]);
    expect(found("SHREYA")).toEqual([3]);
    expect(found("tum")).toEqual([1, 6]);
  });

  it("finds words from different places, but only if no song has them as they stand", () => {
    expect(found("arijit aashiqui")).toEqual([1]);
    expect(found("mushkil  arijit")).toEqual([2]);
    expect(found("tum hi")).toEqual([1]); // "Tum Se Hi" has both words too, and stays out
    expect(found("rahman & maryan")).toEqual([4]);
    expect(found("arijit rahman")).toEqual([]);
  });

  it("goes on finding a song while its name is being typed", () => {
    for (const name of ["Jeena Jeena", "Tum Hi Ho", "Shreya Ghoshal", "Badlapur", "Ae Dil Hai Mushkil"]) {
      const whole = found(name);
      expect(whole).toHaveLength(1);
      for (let letters = 1; letters < name.length; letters++) expect(found(name.slice(0, letters))).toContain(whole[0]);
    }
  });

  it("finds Tamil letters as they are written, and nothing for signs or a song that is not there", () => {
    expect(found("நெஞ்சே")).toEqual([4]);
    expect(found("காதல்")).toEqual([]);
    expect([found("!!"), found("&"), found("xqzt")]).toEqual([[], [], []]);
  });
});

it("a song that has not changed stays the same object, and so does the list", () => {
  const [one, two, three] = [song(1, "One", ["Asha"]), song(2, "Two"), song(3, "Three")];
  const old = [one, two, three];
  expect(mergeSongs(old, structuredClone(old))).toBe(old);
  const turned = mergeSongs(old, structuredClone([three, one, two]));
  expect(turned.map((now, i) => now === [three, one, two][i])).toEqual([true, true, true]);
  const renamed = mergeSongs(old, [{ ...one, singers: ["Bela"] }, { ...two }]);
  expect([renamed[0]?.singers, renamed[0] === one, renamed[1] === two, renamed.length]).toEqual([["Bela"], false, true, 2]);
});

it("the facts are those of every other list, and those that were stored when the song has left our list", async () => {
  const app = await pretendApp();
  const facts = (row: number) => factsFor(app.songs.kept(row), app);
  expect([facts(ROW.first), facts(ROW.sameAlbum), facts(ROW.lonely)]).toEqual([["Big Film", "Asha", "2001"], ["Small Album", "Asha", "2005"], []]);
  const gone: Kept = { key: "a:9999", title: "Old Song", singers: ["Zeba", "Yash"], film: "Old Film", year: 1999, language: "hi" };
  expect(factsFor(gone, app)).toEqual(["Old Film", "Zeba", "1999"]);
  expect(factsFor({ ...gone, film: "Old Song", year: 0 }, app)).toEqual(["Zeba"]); // a name that says nothing new, and no year
  // Until the songs are open, what was stored
  app.songs.lib = null;
  expect(factsFor({ ...gone, key: "a:1001" }, app)).toEqual(["Old Film", "Zeba", "1999"]);
});

it("an artist song that was taken back says so, but not before the artist songs are open", async () => {
  const app = await pretendApp();
  const [own] = ARTIST_SONGS;
  if (!own) throw new Error("no artist song");
  const mine = app.artists.kept(own);
  const taken: Kept = { ...mine, key: "o:test000009" };
  expect(factsFor(mine, app)).toEqual(["No longer available"]); // the player is off: there are no artist songs in this build
  app.player.on = true;
  expect(factsFor(mine, app)).toEqual(["Farah", "2026"]);
  app.artists.songs = ARTIST_SONGS;
  expect([factsFor(mine, app), factsFor(taken, app)]).toEqual([["Farah", "2026"], ["No longer available"]]);
  // The last one was taken back
  app.artists.songs = [];
  expect(factsFor(mine, app)).toEqual(["Farah", "2026"]);
  app.artists.read = true;
  expect(factsFor(mine, app)).toEqual(["No longer available"]);
});

describe("following the store", () => {
  /** Shows the titles of the liked songs, and hands out what useStored gives */
  function titles() {
    const drawn: string[] = [];
    let stored: ReturnType<typeof useStored<Kept[]>> | undefined;
    const Page = () => {
      const { store } = useApp();
      stored = useStored(useCallback(() => store.likes(), [store]), mergeSongs);
      const text = stored.answer?.map(({ title }) => title).join(", ") ?? "nothing yet";
      drawn.push(text);
      return <Text>{text || "empty"}</Text>;
    };
    return { Page, drawn, get stored() { if (!stored) throw new Error("not drawn yet"); return stored; } };
  }

  it("draws after a change, and not when nothing on the page has changed", async () => {
    const { Page, drawn } = titles();
    const { app } = await show(<Page />, "/liked");
    expect(await screen.findByText("empty")).toBeTruthy();
    await act(() => app.store.like(app.songs.kept(ROW.first)));
    expect(await screen.findByText("First Song")).toBeTruthy();
    const before = drawn.length;
    await act(() => app.store.set("visit", "a tap somewhere"));
    await act(() => app.store.heard(app.songs.kept(ROW.duet)));
    expect(drawn).toHaveLength(before);
  });

  it("asks once more after many changes at once, and an answer that comes late does not win", async () => {
    const app = await pretendApp();
    const answers: ((songs: Kept[]) => void)[] = [];
    app.store.likes = () => new Promise((done) => answers.push(done));
    const { Page, drawn } = titles();
    await show(<Page />, "/liked", app);
    await act(async () => { for (let i = 0; i < 20; i++) app.store.tell(); });
    expect(answers).toHaveLength(1);
    await act(async () => answers[0]?.([song(1, "Old")]));
    expect([answers.length, drawn.includes("Old")]).toEqual([2, false]); // twenty changes, one more question
    await act(async () => answers[1]?.([song(2, "New")]));
    expect(screen.getByText("New")).toBeTruthy();
  });

  it("a page that is not in sight asks nothing, and catches up when it comes back", async () => {
    const { Page } = titles();
    const { app } = await show(<Page />, "/liked");
    const asked = jest.spyOn(app.store, "likes");
    const { router } = require("expo-router") as typeof import("expo-router");
    await act(() => router.push("/settings"));
    await act(() => app.store.like(app.songs.kept(ROW.first)));
    expect(asked).not.toHaveBeenCalled();
    await act(() => router.back());
    expect(await screen.findByText("First Song")).toBeTruthy();
    expect(asked).toHaveBeenCalledTimes(1);
  });

  it("shows a change at once, and what the store has when it could not follow", async () => {
    const list = titles();
    const { app } = await show(<list.Page />, "/liked");
    await act(() => app.store.like(app.songs.kept(ROW.first)));
    const well: boolean[] = [];
    let fail = () => {};
    await act(async () => {
      void list.stored.change(() => [song(1, "Wished")], () => new Promise((_, no) => { fail = () => no(new Error("full")); })).then((it) => well.push(it));
    });
    expect(screen.getByText("Wished")).toBeTruthy();
    await act(async () => fail());
    expect(await screen.findByText("First Song")).toBeTruthy();
    expect(well).toEqual([false]);
  });
});

it("a sentence that changes is read out on an iPhone, but not when it first stands there", async () => {
  const said = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
  let sentence = "2 songs";
  const Page = () => {
    const { store } = useApp();
    useStored(useCallback(() => store.likes(), [store])); // draws again after a change
    return <Told>{sentence}</Told>;
  };
  const { app } = await show(<Page />, "/liked");
  expect(said).not.toHaveBeenCalled();
  sentence = "3 songs";
  await act(() => app.store.like(app.songs.kept(ROW.first)));
  expect(said.mock.calls).toEqual([["3 songs"]]);
  expect(screen.getByText("3 songs").props["accessibilityLiveRegion"]).toBe("polite"); // Android reads it by itself
});
