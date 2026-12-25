// About: only numbers that we measured, the thanks that belong there, and nothing that is not in this build of the app.
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Linking } from "react-native";
import AboutRoute from "../app/(tabs)/(library)/about.tsx";
import { AppProvider } from "../app-context.tsx";
import { builtIn } from "../data.ts";
import { pretendApp } from "../test/pretend.tsx";
import { ABOUT } from "../texts.ts";
import { AboutPage } from "./about.tsx";

const { data, international, site } = JSON.parse(readFileSync(path.join(__dirname, "../../../docs/results.json"), "utf8"));

async function open(changes: Parameters<typeof pretendApp>[0] = {}) {
  const app = await pretendApp(changes);
  await render(<AppProvider app={app}><AboutPage /></AppProvider>);
  return app;
}

it("its numbers are those of docs/results.json and of the built-in songs", () => {
  const times = (percent: number) => `1 of ${Math.round(100 / percent)}`;
  expect(ABOUT.known).toContain(`knows ${builtIn().songs.length.toLocaleString("en-IN")} songs`);
  expect(ABOUT.learned).toContain(`from ${(data.plays / 1e6).toFixed(1)} million plays of Indian songs and ${(international.plays / 1e6).toFixed(1)} million of international ones, by ${data.listeners.toLocaleString("en-IN")} members`);
  expect(ABOUT.tested).toContain(`on ${data.strangers} people`);
  expect(ABOUT.tested).toContain(`In about ${times(site["Song Next Door"].right)} cases`);
  expect(ABOUT.tested).toContain(`by the same singer it was ${times(site["same singer"].right)}.`);
});

it("thanks everybody whose work is in the app, and says with whom we are not connected", async () => {
  await open();
  expect(AboutRoute).toBe(AboutPage);
  expect(screen.getAllByRole("header").map((title) => title.props["children"])).toEqual(["About", ABOUT.songs, ABOUT.picks, ABOUT.thanks]);
  for (const name of ["ListenBrainz", "MusicBrainz", "MetaBrainz Foundation", "Wikidata", "Anek"]) expect(screen.getAllByText(new RegExp(name)).length).toBeGreaterThan(0);
  expect(screen.getByText("Song Next Door is not connected with Apple, YouTube, Spotify, Amazon or JioSaavn.")).toBeTruthy();
  expect(screen.getByText("Apple and Apple Music are trademarks of Apple Inc., registered in the U.S. and other countries.")).toBeTruthy();
  // No other sentence names a music service
  expect(Object.values(ABOUT).filter((text) => /youtube|spotify|amazon|saavn|gaana/i.test(text))).toEqual([ABOUT.notConnected]);
});

it("speaks of clips, chart songs and artists only while the app has them, and never shows or asks for anything of Apple's", async () => {
  const app = await open({ site: "" });
  for (const text of [ABOUT.apple, ABOUT.chart, ABOUT.artists]) expect(screen.queryByText(text)).toBeNull();
  expect(screen.getByText(`${ABOUT.what} ${ABOUT.noClip}`)).toBeTruthy();

  app.switches.clips = true;
  app.player.on = true;
  await act(() => { app.switches.tell(); app.player.tell(); });
  for (const text of [ABOUT.apple, ABOUT.artists]) expect(screen.getByText(text)).toBeTruthy();
  expect(screen.getByText(`${ABOUT.what} ${ABOUT.clip}`)).toBeTruthy();
  expect(app.clips.wanted).toEqual([]);
  expect(screen.queryByRole("image")).toBeNull();

  await screen.unmount();
  await open();
  expect(screen.getByText(ABOUT.chart)).toBeTruthy();
});

it("leads to the sources of the data", async () => {
  const opened = jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("no browser"));
  await open();
  for (const name of ["ListenBrainz", "MusicBrainz", "Wikidata"]) await fireEvent.press(screen.getByRole("button", { name }));
  expect(opened.mock.calls).toEqual([["https://listenbrainz.org"], ["https://musicbrainz.org"], ["https://www.wikidata.org"]]);
  opened.mockRestore();
});
