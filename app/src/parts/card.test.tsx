// Every line of section 7.2 of HANDOVER-APP.md for a card, and test 14: its words are those of the website, unchanged
import { expect, it, jest } from "@jest/globals";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import type { Card } from "../shared.ts";
import { answer, factsOf, nextFacts, reasonText } from "../shared.ts";
import { type PretendApp, pretendApp, ROW, show } from "../test/pretend.tsx";
import { SongCard, type SongCardProps } from "./card.tsx";
import { LIGHT, mix } from "./theme.ts";

// Apple's part has tests of its own. Here three plain buttons stand in for it
jest.mock("../apple/parts.tsx", () => {
  const { Text, View } = require("react-native") as typeof import("react-native");
  return {
    Cover: () => <View testID="cover" />,
    Listen: ({ onClip, onBadge }: { onClip: () => void; onBadge: () => void }) => <><Text onPress={onClip}>clip</Text><Text onPress={onBadge}>badge</Text></>,
    OpenFull: ({ onOpen }: { onOpen: () => void }) => <Text onPress={onOpen}>full</Text>,
  };
});

const FROM = ROW.first;
async function dealt(app?: PretendApp, changes: Partial<SongCardProps> = {}) {
  const there = app ?? (await pretendApp());
  there.visit.opened(FROM, "search");
  const { cards } = await there.visit.deal();
  const card = cards[0] as Card;
  there.visit.ways.length = 0;
  const lib = there.songs.lib!;
  const facts = factsOf(lib, card.row);
  const at = await show(<SongCard row={card.row} from={FROM} card={card} place={2} wall={3} real {...changes} />, "/song/1001", there);
  return { app: there, card, cards, lib, facts, title: facts.title, song: there.songs.kept(card.row), at: at.at };
}
const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));
const text = (words: string, hidden = false) => screen.queryByText(words, { includeHiddenElements: hidden });

it("shows title, facts and reason of every card as the website words them", async () => {
  const app = await pretendApp();
  app.visit.opened(FROM, "search");
  const { cards } = await app.visit.deal();
  expect(cards.length).toBeGreaterThan(3);
  await show(<>{cards.map((card, i) => <SongCard key={card.row} row={card.row} from={FROM} card={card} place={i + 1} wall={i} real />)}</>, "/song/1001", app);
  const lib = app.songs.lib!;
  for (const card of cards) {
    const facts = factsOf(lib, card.row);
    const reason = reasonText(lib, card);
    const all = [...nextFacts(facts, factsOf(lib, FROM), reason), ...(facts.explicit ? ["Explicit"] : [])];
    expect(screen.getAllByText(reason).length).toBeGreaterThan(0);
    if (all.length) expect(text(all.join(" · "))).toBeTruthy();
    expect(screen.getByRole("button", { name: [facts.title, ...all, reason].join(", ") })).toBeTruthy();
  }
});

it("a tap on the front opens the song, and nothing is a vote", async () => {
  const { app, title, song, at } = await dealt();
  await fireEvent.press(screen.getByText(title));
  expect(at()).toBe(`/song/${song.key.slice(2)}?from=card`);
  expect(app.votes.sent).toEqual([]);
  expect(app.store.liked).toEqual([]);
});

it("Like: \"Liked\" and the words of answer, the end of the visit, the liked songs, and one vote", async () => {
  const { app, card, facts, title, song } = await dealt();
  const said = jest.spyOn(require("react-native").AccessibilityInfo, "announceForAccessibility");
  await press(`Like ${title}`);
  expect(text("Liked")).toBeTruthy();
  expect(text(answer("liked", facts))).toBeTruthy();
  expect(text(reasonText(app.songs.lib!, card))).toBeNull();
  expect(app.visit.rows.at(-1)).toBe(card.row);
  expect(app.store.liked.map(({ key }) => key)).toEqual([song.key]);
  expect(app.votes.sent).toEqual([{ kind: "like", from: FROM, to: card.row, card: 2, src: card.src, real: true }]);
  expect(said).toHaveBeenCalledWith(`Liked. ${answer("liked", facts)}`);
});

it("Skip: \"Skipped\" and the words of answer, the skips, and one vote. The liked songs stay as they are", async () => {
  const { app, card, facts, title, song } = await dealt();
  await press(`Skip ${title}`);
  expect(text("Skipped")).toBeTruthy();
  expect(text(answer("skipped", facts))).toBeTruthy();
  expect(app.store.skipped.map(({ key }) => key)).toEqual([song.key]);
  expect(app.store.liked).toEqual([]);
  expect(app.visit.rows).toEqual([FROM]);
  expect(app.votes.sent.map(({ kind, to }) => [kind, to])).toEqual([["skip", card.row]]);
});

it("a vote cannot be taken back, and a double tap counts once", async () => {
  const { app, title } = await dealt();
  const like = screen.getByRole("button", { name: `Like ${title}` });
  const skip = screen.getByRole("button", { name: `Skip ${title}` });
  await act(async () => { for (const button of [like, like, skip]) button.props.onClick?.({ stopPropagation() {} }); }); // all before anything is drawn
  await press(`Liked ${title}`);
  await press(`Skip ${title}`);
  expect(app.votes.sent.map(({ kind }) => kind)).toEqual(["like"]);
  expect(app.store.skipped).toEqual([]);
  expect(screen.getByRole("button", { name: `Liked ${title}`, selected: true, disabled: true })).toBeTruthy();
  expect(screen.getByRole("button", { name: `Skip ${title}`, disabled: true })).toBeTruthy();
});

it("clip, badge and \"Open the full song\" are sent, and change nothing in the library", async () => {
  const app = await pretendApp();
  app.switches.clips = true;
  const { title } = await dealt(app, { place: 1 });
  for (const what of ["clip", "badge", "full"]) await fireEvent.press(screen.getByText(what));
  expect(app.votes.sent.map(({ kind, card }) => [kind, card])).toEqual([["clip", 1], ["open", 1], ["open", 1]]);
  expect(app.store.liked).toEqual([]);
  expect(app.visit.rows).toEqual([FROM]);
  expect(screen.getByRole("button", { name: `Like ${title}` })).toBeTruthy();
});

it("a card that was dealt with a stand-in list sends nothing, but the listener's library hears of it", async () => {
  const app = await pretendApp();
  app.switches.clips = true;
  const { title } = await dealt(app, { real: false });
  await press(`Like ${title}`);
  for (const what of ["clip", "badge", "full"]) await fireEvent.press(screen.getByText(what));
  expect(app.votes.sent).toEqual([]);
  expect(app.store.liked).toHaveLength(1);
});

it("begins with Like, also for a song that was liked long ago: a vote is about this card", async () => {
  const app = await pretendApp();
  app.store.liked = Array.from({ length: 9 }, (_, row) => app.songs.kept(row));
  const { title } = await dealt(app);
  expect(screen.getByRole("button", { name: `Like ${title}`, selected: false })).toBeTruthy();
});

type Node = { type: string; props: Record<string, unknown>; children: (Node | string)[] | null };
/** Everything that takes room: without colours, how strong something is, and what a screen reader hears */
const room = (node: Node | string): unknown => {
  if (typeof node === "string") return node;
  const { color, backgroundColor, borderColor, opacity, ...style } = StyleSheet.flatten(node.props.style as object) as Record<string, unknown> ?? {};
  return [node.type, style, (node.children ?? []).map(room)];
};
const cardNow = () => JSON.parse(JSON.stringify(screen.getByRole("button", { name: /^(Like|Liked) / }).parent!.parent!.toJSON())) as Node;

it.each(["Like", "Skip"])("nothing moves after %s: only colours change, and what is seen of the three texts", async (name) => {
  const app = await pretendApp();
  app.switches.clips = true;
  const { title } = await dealt(app);
  const front = () => room(screen.getByText(title).parent!.parent!.parent!.toJSON() as unknown as Node);
  const feet = () => screen.getAllByRole("button", { name: /^(Like|Skip)/ }).slice(-2).map((button) => {
    const { flexBasis, flexGrow, minHeight, borderWidth, paddingVertical, paddingHorizontal } = StyleSheet.flatten(button.props.style) as Record<string, number>;
    return { flexBasis, flexGrow, minHeight, above: borderWidth! + paddingVertical!, beside: borderWidth! + paddingHorizontal! }; // a thicker frame takes its room from the inside
  });
  const before = [front(), feet()];
  await press(`${name} ${title}`);
  expect([front(), feet()]).toEqual(before);
});

it("after a skip the wall and the words fade, but the badge does not", async () => {
  const app = await pretendApp();
  app.switches.clips = true;
  const { title } = await dealt(app);
  const wall = () => StyleSheet.flatten(cardNow().props.style as object) as Record<string, unknown>;
  expect(wall().backgroundColor).toBe(LIGHT.wall(3));
  await press(`Skip ${title}`);
  expect(wall().backgroundColor).toBe(mix(LIGHT.wall(3), LIGHT.page, 0.45));
  const faded = (words: string) => {
    for (let at = screen.getByText(words).parent; at; at = at.parent) if (Number((StyleSheet.flatten(at.props.style) as { opacity?: number } | undefined)?.opacity ?? 1) < 1) return true;
    return false;
  };
  expect([faded(title), faded("badge")]).toEqual([true, false]);
});

it("cards 2 to 5 look alike in every way, the first one is larger", async () => {
  const app = await pretendApp();
  app.switches.clips = true;
  const { card } = await dealt(app);
  const seen: unknown[] = [];
  for (const place of [2, 3, 4, 5, 1]) {
    await screen.unmount();
    await show(<SongCard row={card.row} from={FROM} card={card} place={place} wall={3} real />, "/song/1001", app);
    seen.push(cardNow());
  }
  const [second, ...others] = seen;
  expect(others.slice(0, 3)).toEqual([second, second, second]);
  expect(others[3]).not.toEqual(second);
});

it("without clips there is no room for them", async () => {
  await dealt();
  expect(screen.queryByText("clip")).toBeNull();
  expect(screen.queryByTestId("cover", { includeHiddenElements: true })).toBeNull();
});
