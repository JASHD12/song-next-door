// The menu of a song, and "Add to playlist"
import { expect, it, jest } from "@jest/globals";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { ARTIST_SONGS, pretendApp, ROW, show } from "../test/pretend.tsx";
import { AddToPlaylist } from "./add.tsx";
import { SongMenu } from "./menu.tsx";
import { TWICE } from "./taps.ts";

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
const tick = (name: string | RegExp) => fireEvent.press(screen.getByRole("checkbox", { name }));
/** Timers stand still in these tests, so a second tap is always a quick one, unless time goes on */
const wait = () => act(async () => { jest.advanceTimersByTime(TWICE + 1); });

async function menu(changes: Parameters<typeof pretendApp>[0] = {}) {
  const app = await pretendApp(changes);
  const close = jest.fn();
  await show(<SongMenu song={app.songs.kept(ROW.first)} onClose={close} />, "/", app);
  return { app, close };
}

it("Like fills the heart, a second tap empties it, and nothing is a vote", async () => {
  const { app } = await menu();
  await press("Like First Song");
  expect(app.store.liked.map(({ key }) => key)).toEqual(["a:1001"]);
  expect(screen.getByRole("button", { name: "Liked First Song", selected: true })).toBeTruthy();
  await press("Liked First Song"); // the second half of a double tap
  expect(app.store.liked).toHaveLength(1);
  await wait();
  await press("Liked First Song");
  expect(app.store.liked).toHaveLength(0);
  expect(app.votes.sent).toEqual([]);
  expect(app.visit.rows).toEqual([]);
});

it("Share is there only while the website has an address", async () => {
  const { app } = await menu();
  await press("Share First Song");
  await press("Share First Song");
  expect(app.shared.map(({ key }) => key)).toEqual(["a:1001"]);
  await screen.unmount();
  await menu({ site: "" });
  expect(screen.queryByRole("button", { name: /Share/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /queue/ })).toBeNull();
});

it("an artist song can be played next and go into the queue, but has no page to share", async () => {
  const app = await pretendApp();
  app.artists.songs = ARTIST_SONGS;
  app.player.on = true;
  const [song, , last] = ARTIST_SONGS;
  app.player.addToQueue(`o:${last!.id}`);
  await show(<SongMenu song={app.artists.kept(song!)} onClose={() => {}} />, "/", app);
  expect(screen.queryByRole("button", { name: /Share/ })).toBeNull();
  await press("Play next");
  expect(app.player.queue.map(({ title }) => title)).toEqual(["Own Song", "Morning Song"]);
  await press("Plays next"); // the second half of a double tap
  expect(app.player.queue).toHaveLength(2);
  await press("Add to queue");
  expect(app.player.queue.map(({ title }) => title)).toEqual(["Own Song", "Morning Song", "Own Song"]);
  expect(screen.getByText("Added to the queue")).toBeTruthy();
});

it("the playlists open in the same panel", async () => {
  const { app, close } = await menu();
  await act(async () => { await app.store.makePlaylist("Rain"); });
  await press("Add to playlist: First Song");
  expect(screen.getByRole("header", { name: "Add to playlist" })).toBeTruthy();
  await tick("Rain, 0 songs");
  expect(app.store.lists[0]?.songs.map(({ key }) => key)).toEqual(["a:1001"]);
  await press("Close");
  expect(close).toHaveBeenCalledTimes(1);
});

it("a tick stands where the song already is. A tap adds it, another one takes it out, a double tap counts once", async () => {
  const app = await pretendApp();
  const song = app.songs.kept(ROW.first);
  await app.store.addTo(await app.store.makePlaylist("Rain"), song);
  await app.store.makePlaylist("Road");
  await show(<AddToPlaylist song={song} onClose={() => {}} />, "/", app);
  expect(await screen.findByRole("checkbox", { name: "Rain, 1 song", checked: true })).toBeTruthy();
  await tick("Road, 0 songs");
  expect(screen.getByRole("checkbox", { name: "Road, 1 song", checked: true })).toBeTruthy();
  await tick("Road, 1 song");
  expect(app.store.lists.map(({ songs }) => songs.length)).toEqual([1, 1]);
  await wait();
  await tick("Road, 1 song");
  expect(screen.getByRole("checkbox", { name: "Road, 0 songs", checked: false })).toBeTruthy();
  expect(app.store.lists.map(({ songs }) => songs.length)).toEqual([0, 1]);
});

it("a new playlist gets a name and has the song in it, once", async () => {
  const app = await pretendApp();
  await app.store.makePlaylist("Rain");
  await show(<AddToPlaylist song={app.songs.kept(ROW.tamil)} onClose={() => {}} />, "/", app);
  await fireEvent.press(await screen.findByRole("button", { name: "New playlist" }));
  const field = screen.getByLabelText("Name of the new playlist");
  expect(screen.getByRole("button", { name: "Save", disabled: true })).toBeTruthy();
  await fireEvent.changeText(field, " rain ");
  await press("Save");
  expect(screen.getByText("You already have a playlist with this name.")).toBeTruthy();
  await fireEvent.changeText(field, "  Night   drive ");
  await act(async () => { for (let i = 0; i < 2; i++) screen.getByLabelText("Name of the new playlist").props.onSubmitEditing({}); }); // twice before the store has answered
  expect(app.store.lists.map(({ playlist, songs }) => [playlist.name, songs.length])).toEqual([["Night drive", 1], ["Rain", 0]]);
  expect(await screen.findByRole("checkbox", { name: "Night drive, 1 song", checked: true })).toBeTruthy();
  expect(screen.queryByLabelText("Name of the new playlist")).toBeNull();
});

it("without any playlist the field is there at once", async () => {
  const app = await pretendApp();
  await show(<AddToPlaylist song={app.songs.kept(ROW.first)} onClose={() => {}} />, "/", app);
  expect(await screen.findByLabelText("Name of the new playlist")).toBeTruthy();
});

it("says so when the store cannot keep it, and the tick goes back", async () => {
  const app = await pretendApp();
  await app.store.makePlaylist("Rain");
  app.store.addTo = async () => { throw new Error("full"); };
  await show(<AddToPlaylist song={app.songs.kept(ROW.first)} onClose={() => {}} />, "/", app);
  await fireEvent.press(await screen.findByRole("checkbox", { name: "Rain, 0 songs" }));
  expect(await screen.findByText("That did not work. Perhaps the phone is full.")).toBeTruthy();
  expect(screen.getByRole("checkbox", { name: "Rain, 0 songs", checked: false })).toBeTruthy();
});
