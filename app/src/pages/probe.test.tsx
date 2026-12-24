import { expect, it, jest } from "@jest/globals";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { testRouter } from "expo-router/testing-library";
import { ROW, show } from "../test/pretend.tsx";
import { SongPage } from "./song.tsx";

jest.mock("../parts/card.tsx", () => {
  const { Pressable, Text } = require("react-native") as typeof import("react-native");
  const { useApp } = require("../app-context.tsx") as typeof import("../app-context.tsx");
  const { openSong } = require("../go.ts") as typeof import("../go.ts");
  return {
    SongCard: ({ row, from, card, place, wall, real }: { row: number; from: number; card: object; place: number; wall: number; real: boolean }) => {
      const { songs } = useApp();
      return <Pressable testID={`card ${place}`} accessibilityLabel={songs.kept(row).title} onPress={() => openSong(songs.keyOf(row), "card")}><Text>{JSON.stringify({ row, from, card, wall, real })}</Text></Pressable>;
    },
  };
});

it("probe", async () => {
  const { app, at } = await show(<SongPage />, "/song/1001?from=search");
  await act(async () => {});
  console.log(at(), JSON.stringify(screen.toJSON(), null, 1).slice(0, 7000));
  console.log(app.visit.ways, app.store.opened.length, app.clips.wanted, app.switches.asked);
  await fireEvent.press(screen.getByTestId("card 1"));
  await act(async () => {});
  console.log(at(), screen.queryAllByText("Next songs").length, screen.queryAllByText("Next songs", { includeHiddenElements: true }).length, app.visit.ways);
  await act(async () => { testRouter.back(); });
  console.log(at(), screen.queryAllByText("Next songs").length, app.clips.wanted, app.switches.asked);
  expect(ROW.first).toBe(0);
});
