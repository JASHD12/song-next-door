// Cover, clip and badge: tests 24 to 27, 29 and 31 of HANDOVER-APP.md, as far as they are about these components. No test calls Apple.
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Linking, StyleSheet, View } from "react-native";
import { AppProvider } from "../app-context.tsx";
import { DARK, LIGHT } from "../parts/theme.ts";
import type { Track } from "../shared.ts";
import { CLIPS } from "../texts.ts";
import { type PretendApp, pretendApp, ROW } from "../test/pretend.tsx";
import { APPS } from "./apps.ts";
import { Cover, Listen, OpenFull } from "./parts.tsx";

const LINK = "https://music.apple.com/in/song/1001";
const COVER = "https://is1-ssl.mzstatic.com/1001/100x100bb.jpg";
const SHARP = "https://is1-ssl.mzstatic.com/1001/264x264bb.webp";

let openURL: jest.Spied<typeof Linking.openURL>;
beforeEach(() => {
  jest.restoreAllMocks();
  openURL = jest.spyOn(Linking, "openURL").mockReset().mockResolvedValue(undefined);
});

interface Told { onClip?: () => void; onBadge?: () => void }

/** A card as the song page has it: cover, clip, badge and "Open the full song" of one song */
const Card = ({ app, id, onClip, onBadge }: Told & { app: PretendApp; id: number }) => {
  const song = app.songs.kept(ROW.first + id - 1001);
  return (
    <View testID={`card ${id}`}>
      <Cover id={id} title={song.title} size={88} />
      <Listen id={id} title={song.title} wall={0} onClip={onClip} onBadge={onBadge} />
      <OpenFull song={song} wall={0} />
    </View>
  );
};

/** Draws cards. clips: is the switch on? answered: has Apple answered? track: what it answered, in place of the usual */
async function draw({ ids = [1001], clips = true, answered = true, track, ...told }: Told & { ids?: number[]; clips?: boolean; answered?: boolean; track?: Partial<Track> } = {}) {
  const app = await pretendApp();
  app.switches.clips = clips;
  if (answered) app.clips.want(ids);
  if (track) {
    const usual = app.clips.track.bind(app.clips);
    app.clips.track = (id) => { const found = usual(id); return found && { ...found, ...track }; };
  }
  const start = jest.spyOn(app.clips, "start");
  const stop = jest.spyOn(app.clips, "stop");
  await render(<AppProvider app={app}>{ids.map((id) => <Card key={id} app={app} id={id} {...told} />)}</AppProvider>);
  return { app, start, stop, change: (to: () => void) => act(async () => to()) };
}

/** Every picture on the screen, whoever may see it */
const pictures = () => screen.container.queryAll((one) => one.type.includes("ExpoImage"));
const addressOf = (picture: ReturnType<typeof pictures>[number] | undefined) => (picture?.props["source"] as { uri: string }[] | undefined)?.[0]?.uri;
const cover = () => pictures()[0];
const hear = () => screen.getByRole("button", { name: "Hear a clip of First Song" });
const badge = () => screen.getByRole("link", { name: "Listen on Apple Music" });
const all = { includeHiddenElements: true };

/** Is there anything of Apple's, seen or unseen? "Open the full song" may stay */
function nothingOfApples() {
  expect(pictures()).toEqual([]);
  for (const words of [CLIPS.hear, CLIPS.stop, CLIPS.courtesy]) expect(screen.queryByText(words, all)).toBeNull();
  expect(screen.queryByLabelText(CLIPS.badge, all)).toBeNull();
  expect(screen.getByTestId("card 1001").children).toHaveLength(1);
}

it("24, 29: with clips off nothing of Apple's is drawn, no room is kept, and Apple is asked nothing", async () => {
  const { app } = await draw({ clips: false, answered: false });
  nothingOfApples();
  expect(app.clips.wanted).toEqual([]);
  expect(screen.getByText("Open the full song")).toBeTruthy();
});

it("29: when the switch goes off, everything of Apple's leaves the page at once", async () => {
  const { app, change } = await draw();
  expect(pictures()).toHaveLength(2);
  await change(() => { app.switches.clips = false; app.switches.tell(); });
  nothingOfApples();
});

it("26: cover, clip, badge with the song's link and the courtesy line are in the same card", async () => {
  const { app } = await draw({ ids: [1001, 1002] });
  for (const id of [1001, 1002]) {
    const card = screen.getByTestId(`card ${id}`);
    const inside = (words: string) => card.queryAll((one) => one.props["accessibilityLabel"] === words || one.children.includes(words));
    expect(card.queryAll((one) => one.type.includes("ExpoImage")).map(addressOf)).toEqual([SHARP.replace("1001", `${id}`), expect.not.stringContaining("mzstatic")]);
    expect(inside(`Hear a clip of ${app.songs.kept(id - 1001).title}`)).toHaveLength(1);
    expect(inside("provided courtesy of iTunes")).toHaveLength(1);
    const [link, ...more] = inside("Listen on Apple Music");
    expect(more).toEqual([]);
    openURL.mockClear();
    if (link) await fireEvent.press(link);
    expect(openURL.mock.calls).toEqual([[`https://music.apple.com/in/song/${id}`]]);
  }
});

it("26: without a good link for the badge there is neither cover nor clip", async () => {
  await draw({ track: { link: "" } });
  nothingOfApples();
});

it("a song that Apple does not have, or an answer that never came, leaves no hole and no word", async () => {
  const { app, change } = await draw({ answered: false });
  app.clips.track = () => undefined;
  await change(() => app.clips.want([1001]));
  nothingOfApples();
});

it("the room is kept while Apple has not answered, and nothing moves when it does", async () => {
  /** What decides the room that things take: their measures, and the words in them. Colours and pictures do not */
  const MEASURE = /^(width|height|min|max|flex|align|justify|padding|margin|gap|row|column|border\w*Width|font|line|position|top|left)/;
  type Thing = ReturnType<typeof pictures>[number];
  const room = (one: Thing | string): unknown => {
    if (typeof one === "string") return one;
    const style = (StyleSheet.flatten(one.props["style"]) ?? {}) as Record<string, unknown>;
    // A box with both measures fixed, such as the cover's, takes the same room whatever is in it
    if (typeof style["width"] === "number" && typeof style["height"] === "number") return [style["width"], style["height"]];
    return { style: Object.entries(style).filter(([name]) => MEASURE.test(name)).sort(), inside: one.children.map(room) };
  };
  const { app, start, change } = await draw({ answered: false });
  const card = screen.getByTestId("card 1001");
  const before = room(card);
  // Unseen, for eyes, fingers and screen readers
  expect(pictures()).toEqual([]);
  expect(screen.getByText("Hear a clip", all)).not.toBeVisible();
  expect(screen.queryByRole("button", { name: /clip/ })).toBeNull();
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.queryByText("provided courtesy of iTunes")).toBeNull();
  expect(StyleSheet.flatten(card.queryAll((one) => one.props["aria-hidden"] === true)[0]?.props["style"])).toMatchObject({ opacity: 0, pointerEvents: "none" });
  await change(() => app.clips.want([1001]));
  expect(room(card)).toEqual(before);
  expect(hear()).toBeVisible();
  expect(start).not.toHaveBeenCalled();
});

it("27: the cover comes at 264 pixels, then from Apple's own address, then it is a letter. No picture is ever kept", async () => {
  await draw();
  expect(addressOf(cover())).toBe(SHARP);
  await fireEvent(cover()!, "error", { nativeEvent: { error: "404" } });
  expect(addressOf(cover())).toBe(COVER);
  for (const picture of pictures()) {
    expect(picture.props["cachePolicy"]).toBe("none");
    expect(picture.props["placeholder"] ?? []).toEqual([]);
  }
  await fireEvent(cover()!, "error", { nativeEvent: { error: "404" } });
  expect(pictures()).toHaveLength(1); // the badge
  expect(screen.getByText("F", all)).toBeTruthy();
  expect(badge()).toBeVisible();
});

it("a song without a cover has its letter, and one without a clip has only the room of the button", async () => {
  await draw({ track: { cover: "", clip: "" } });
  expect(pictures()).toHaveLength(1);
  expect(screen.getByText("F", all)).toBeTruthy();
  expect(screen.queryByRole("button", { name: /clip/ })).toBeNull();
  expect(screen.getByText("Hear a clip", all)).not.toBeVisible();
  expect(badge()).toBeVisible();
  expect(screen.getByText("provided courtesy of iTunes")).toBeVisible();
});

it("25: nothing plays before a tap, a second tap stops, and only a start is told to the card", async () => {
  const onClip = jest.fn();
  const { app, start, stop, change } = await draw({ onClip });
  expect(start).not.toHaveBeenCalled();
  await fireEvent.press(hear());
  expect(start.mock.calls).toEqual([[1001]]);
  expect(onClip).toHaveBeenCalledTimes(1);
  expect(screen.getByText("Stop")).toBeVisible();
  await change(() => { app.clips.waiting = true; app.clips.tell(); });
  expect(screen.getByRole("button", { name: "Stop the clip of First Song", busy: true })).toBeVisible();
  await change(() => { app.clips.waiting = false; app.clips.tell(); });
  await fireEvent.press(screen.getByRole("button", { name: "Stop the clip of First Song", busy: false }));
  expect(stop).toHaveBeenCalledTimes(1);
  expect(hear()).toBeVisible();
  expect(start).toHaveBeenCalledTimes(1);
  expect(onClip).toHaveBeenCalledTimes(1);
});

it("25: one clip at a time, and after its end nothing starts", async () => {
  const { app, start, change } = await draw({ ids: [1001, 1002] });
  await fireEvent.press(hear());
  await fireEvent.press(screen.getByRole("button", { name: "Hear a clip of Second Song" }));
  expect(screen.getAllByText("Stop")).toHaveLength(1);
  expect(screen.getByRole("button", { name: "Stop the clip of Second Song" })).toBeVisible();
  await change(() => { app.clips.playing = 0; app.clips.tell(); });
  expect(screen.getAllByText("Hear a clip")).toHaveLength(2);
  expect(start).toHaveBeenCalledTimes(2);
});

it("the badge stops the clip and tells the card before it opens the song. A phone that cannot open it stays calm", async () => {
  const order: string[] = [];
  const { app, stop } = await draw({ onBadge: () => order.push("told") });
  stop.mockImplementation(() => { order.push("stopped"); });
  openURL.mockImplementation(async (address) => { order.push(address); throw new Error("no app for it"); });
  await fireEvent.press(badge());
  expect(order).toEqual(["stopped", "told", LINK]);
  expect(app.store.settings.size).toBe(0);
});

it("the badge is 30 high or more, in the shape of Apple's file, with nothing over it", async () => {
  const file = readFileSync(path.join(__dirname, "../../assets/apple-music-badge.svg"), "utf8"); // rules.test.ts compares it with the website's
  const [, wide = 0, high = 0] = (/viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(file) ?? []).map(Number);
  await draw();
  const picture = pictures()[1]!;
  const { width, height, ...others } = StyleSheet.flatten(picture.props["style"]) as { width: number; height: number };
  expect(height).toBeGreaterThanOrEqual(30);
  expect(width / height).toBeCloseTo(wide / high, 5);
  expect(others).toEqual({});
  expect(picture.props).toMatchObject({ contentFit: "contain" });
  expect(picture.props["tintColor"] ?? null).toBeNull();
  // The room around it can be tapped too, and nothing is laid over the badge while a finger is on it
  const { minHeight, justifyContent } = StyleSheet.flatten(badge().props["style"]);
  expect([minHeight, justifyContent]).toEqual([48, "center"]);
  expect(badge().children).toHaveLength(1);
  expect(badge().props["accessibilityHint"]).toBe("First Song");
});

it.each(["", ...APPS])("31: beside Apple's things no other service is named, with the usual app «%s»", async (usual) => {
  const { app, change } = await draw();
  app.store.settings.set("usual_app", usual);
  await change(() => app.store.tell());
  const written = JSON.stringify(screen.toJSON());
  expect(written.replaceAll("Listen on Apple Music", "").replace(/https:\S+?"/g, "")).not.toMatch(/you ?tube|spotify|amazon|saavn|gaana|wynk|hungama|apple music/i);
  expect(written).toContain("Listen on Apple Music");
});

it("the clip button is the strongest one on its wall, by day and by night", async () => {
  await draw();
  const { backgroundColor } = StyleSheet.flatten(hear().props["style"]);
  expect([LIGHT.onWall, DARK.yellow]).toContain(backgroundColor);
  expect(StyleSheet.flatten(screen.getByText("Hear a clip").props["style"]).color).toBe(LIGHT.wall(0));
});
