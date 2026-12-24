// The page of an artist song: tests 40 and 41 as far as they can be seen on it, and "Report this song"
import { beforeEach, expect, it, jest } from "@jest/globals";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { Linking } from "react-native";
import type { ArtistSong } from "../contracts.ts";
import { TWICE } from "../parts/taps.ts";
import { ARTIST_SONGS, pretendApp, show } from "../test/pretend.tsx";
import { ArtistSongPage } from "./song-page.tsx";

let mockMail = ""; // Jest wants this name
jest.mock("../settings.ts", () => Object.defineProperty({ ...(jest.requireActual("../settings.ts") as object) }, "MAIL", { get: () => mockMail }));
beforeEach(() => { mockMail = ""; });

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const press = (name: string | RegExp) => fireEvent.press(button(name));
const add = (id: string, title: string, artists: string[]): ArtistSong => ({ ...ARTIST_SONGS[0]!, id, title, artists });

async function page(id = "test000001", { on = true, songs = ARTIST_SONGS, site = "https://site.example" } = {}) {
  const app = await pretendApp({ site });
  app.artists.songs = songs;
  app.player.on = on;
  return show(<ArtistSongPage id={id} />, `/artist-song/${id}`, app);
}
const queue = (app: Awaited<ReturnType<typeof page>>["app"]) => [app.player.now?.title, ...app.player.queue.map(({ title }) => title)];

it("has the title, the facts and the length, and nothing of Apple's", async () => {
  await page("test000001", { songs: [{ ...ARTIST_SONGS[0]!, explicit: true }] });
  expect(screen.getByRole("header", { name: "Own Song" })).toBeTruthy();
  expect(screen.getByText(/^Farah.*2026.*Hindi.*Explicit$/)).toBeTruthy();
  expect(screen.getByText("The full song, 3:00")).toBeTruthy();
  expect(screen.queryByText(/clip|iTunes|Open the full song/i)).toBeNull();
});

it("Play plays it, and more songs by the artist follow. A second tap pauses it, and it goes on where it was", async () => {
  const { app } = await page();
  await press("Play");
  expect(queue(app)).toEqual(["Own Song", "Night Song"]);
  await press("Pause"); // the second half of a double tap
  expect(app.player.now?.playing).toBe(true);
  await act(async () => { app.player.seek(60); jest.advanceTimersByTime(TWICE); });
  await press("Pause");
  expect(app.player.now?.playing).toBe(false);
  await act(async () => { jest.advanceTimersByTime(TWICE); });
  await press("Play");
  expect(app.player.now).toMatchObject({ playing: true, at: 60 });
});

it("a song that fails says so, and Play tries again", async () => {
  const { app } = await page();
  await press("Play");
  await act(async () => { app.player.now = { ...app.player.now!, playing: false, error: "Could not play this song. Check your connection." }; app.player.tell(); jest.advanceTimersByTime(TWICE); });
  expect(screen.getByText("Could not play this song. Check your connection.")).toBeTruthy();
  await press("Play");
  expect(app.player.now).toMatchObject({ playing: true, error: "" });
});

it("Like and Share do what they say, and there is no Share while the website has no address", async () => {
  const { app } = await page();
  await press("Like Own Song");
  expect(app.store.liked.map(({ key }) => key)).toEqual(["o:test000001"]);
  await press("Share Own Song");
  expect(app.shared.map(({ key }) => key)).toEqual(["o:test000001"]);
  await press("Add to playlist: Own Song");
  expect(await screen.findByRole("header", { name: "Add to playlist" })).toBeTruthy();
  await screen.unmount();
  await page("test000001", { site: "" });
  expect(screen.queryByRole("button", { name: /Share/ })).toBeNull();
});

it("more songs by each of its artists stand below it, each once. A tap plays them from there, and their menu leads to their page", async () => {
  const songs = [add("test000001", "Together", ["Farah", "Gopal"]), add("test000002", "Hers", ["Farah"]), add("test000003", "Theirs", ["Gopal", "Farah"]), add("test000004", "His", ["Gopal"]), add("test000005", "Nobody's", ["Hema"])];
  const { app, at } = await page("test000001", { songs });
  expect(screen.getAllByRole("header").map((header) => header.props["children"])).toEqual(["Together", "More by Farah", "More by Gopal"]);
  expect(screen.queryByText("Nobody's")).toBeNull();
  await press(/^Theirs/);
  expect(queue(app)).toEqual(["Theirs"]);
  await press(/^Hers/);
  expect(queue(app)).toEqual(["Hers", "Theirs"]);
  await press("More for Hers");
  await press("About this song");
  expect(at()).toBe("/artist-song/test000002?from=list");
});

it("a complaint opens a mail with the number of the song. Without a mail app, the address stands there", async () => {
  await page();
  expect(screen.queryByRole("button", { name: "Report this song" })).toBeNull(); // nobody could read it yet
  await screen.unmount();
  mockMail = "songs@site.example";
  const open = jest.spyOn(Linking, "openURL").mockResolvedValueOnce().mockRejectedValueOnce(new Error("no mail app"));
  await page();
  await press("Report this song");
  const mail = new URL(String(open.mock.calls[0]?.[0]));
  expect([mail.protocol, mail.pathname, mail.searchParams.get("subject")]).toEqual(["mailto:", "songs@site.example", "Report this song: test000001"]);
  expect(mail.searchParams.get("body")).toBe('I want to report "Own Song" by Farah, song test000001. The reason: ');
  await press("Report this song");
  expect(screen.getByText("Please write to songs@site.example and name the song test000001.")).toBeTruthy();
});

it("a song that was taken away shows what the library knows, and nothing that plays", async () => {
  const app = await pretendApp();
  app.player.on = true;
  await app.store.like(app.artists.kept(ARTIST_SONGS[0]!));
  await show(<ArtistSongPage id="test000001" />, "/artist-song/test000001", app);
  expect(await screen.findByRole("header", { name: "Own Song" })).toBeTruthy();
  expect(screen.getByText("Farah")).toBeTruthy();
  expect(screen.getByText("This song is no longer available.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Play|Share|Report/ })).toBeNull();
  await press("Liked");
  expect(app.store.liked).toEqual([]);
  expect(screen.queryByRole("button", { name: "Liked" })).toBeNull();
});

it("test 41: while the player is switched off, no song can be played here", async () => {
  await page("test000001", { on: false });
  expect(await screen.findByText("This song is no longer available.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Play/ })).toBeNull();
});
