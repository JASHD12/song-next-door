// Words, signs, buttons, pages and panels. Tests 15 and 18 of section 13 of HANDOVER-APP.md, as far as a machine can see them
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, Text, type ViewStyle } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { contrast } from "../test/contrast.ts";
import { show } from "../test/pretend.tsx";
import { Button, type ButtonProps, IconButton } from "./button.tsx";
import { Icon, type IconName } from "./icon.tsx";
import { Line } from "./line.tsx";
import { Panel } from "./panel.tsx";
import { Screen } from "./screen.tsx";
import { DARK, LIGHT, TARGET } from "./theme.ts";
import { Body, Heading, Quiet } from "./words.tsx";

let mockScheme = "light";
jest.mock("react-native/Libraries/Utilities/useColorScheme", () => ({ __esModule: true, default: () => mockScheme }));
beforeEach(() => { mockScheme = "light"; });

const no = () => {};
const styleOf = (node: { props: Record<string, unknown> }) => StyleSheet.flatten(node.props.style as object) as Record<string, unknown>;

describe("words", () => {
  const LONG = "A song with a very long name that goes on and on ".repeat(7).slice(0, 300);
  it.each([LONG, "Dil <b>Se</b> & more", "கண்ணே கலைமானே"])("%s: shown in full, and it grows with the phone's setting", async (words) => {
    await render(<><Heading>{words}</Heading><Heading level={2}>{words}</Heading><Heading level={3}>{words}</Heading><Body>{words}</Body><Quiet>{words}</Quiet></>);
    const all = screen.getAllByText(words);
    expect(all).toHaveLength(5);
    for (const { props } of all) {
      expect(props).not.toHaveProperty("numberOfLines");
      expect(props.allowFontScaling).not.toBe(false);
    }
    expect(screen.getAllByRole("header", { name: words })).toHaveLength(3);
  });

  it("a name in other letters gets those of the phone, with higher lines", async () => {
    await render(<Heading>कल रात की बात</Heading>);
    const style = styleOf(screen.getByRole("header"));
    expect([style.fontFamily, style.fontWeight]).toEqual([undefined, "800"]);
    expect(Number(style.lineHeight)).toBeGreaterThanOrEqual(1.3 * Number(style.fontSize));
  });
});

describe("buttons", () => {
  const walls = [0, 1, 2, 3, 4, 5].flatMap((wall) => (["wall", "clip", "quiet"] as const).map((kind) => ({ kind, wall })));
  const kinds = [{ kind: "plain" as const }, { kind: "yellow" as const }, { kind: "quiet" as const }, ...walls].map((props): ButtonProps => ({ label: "Like", onPress: no, ...props }));
  const states = [{}, { selected: true }, { disabled: true }, { selected: true, disabled: true }, { busy: true }];
  it.each(["light", "dark"])("%s: large enough for a finger, and their words can be read in every state", async (scheme) => {
    mockScheme = scheme;
    const theme = scheme === "dark" ? DARK : LIGHT;
    for (const kind of kinds) for (const state of states) {
      await render(<Button {...kind} {...state} />);
      const style = styleOf(screen.getByRole("button"));
      const words = styleOf(screen.getByText("Like"));
      expect(style.minHeight).toBeGreaterThanOrEqual(TARGET);
      expect(style.minWidth).toBeGreaterThanOrEqual(TARGET);
      const ground = style.backgroundColor === "transparent" ? (kind.wall === undefined ? theme.page : theme.wall(kind.wall)) : String(style.backgroundColor);
      const seen = contrast(String(words.color), ground);
      expect({ ...kind, ...state, onPress: 0, enough: seen >= 4.5 }).toEqual({ ...kind, ...state, onPress: 0, enough: true });
      await screen.unmount();
    }
  });

  it("have a role, a label, a hint and a state for the screen reader", async () => {
    await render(<><Button label="Like" says="Like Tum Hi Ho" hint="It goes into your library" onPress={no} /><Button label="Hindi" selected onPress={no} /><Button label="Five more" busy disabled onPress={no} /></>);
    expect(screen.getByRole("button", { name: "Like Tum Hi Ho" }).props.accessibilityHint).toBe("It goes into your library");
    expect(screen.getByRole("button", { name: "Hindi", selected: true })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Five more", busy: true, disabled: true })).toBeTruthy();
  });

  it("every state can be seen without its colour", async () => {
    const icons = () => screen.queryAllByTestId("icon", { includeHiddenElements: true }).length;
    await render(<Button label="Hindi" onPress={no} />);
    expect([styleOf(screen.getByRole("button")).borderStyle, icons()]).toEqual(["solid", 0]);
    await screen.rerender(<Button label="Hindi" selected onPress={no} />); // a tick
    expect(icons()).toBe(1);
    await screen.rerender(<Button label="Hindi" selected icon={null} onPress={no} />);
    expect(icons()).toBe(0);
    await screen.rerender(<Button label="Hindi" disabled onPress={no} />);
    expect(styleOf(screen.getByRole("button")).borderStyle).toBe("dashed");
  });

  it("do nothing while they are switched off", async () => {
    const tap = jest.fn();
    await render(<><Button label="On" onPress={tap} /><Button label="Off" disabled onPress={tap} /><IconButton icon="next" label="Next" disabled onPress={tap} /></>);
    for (const name of ["On", "Off", "Next"]) await fireEvent.press(screen.getByRole("button", { name }));
    expect(tap).toHaveBeenCalledTimes(1);
  });

  it("an icon alone and a line of a panel are large enough too", async () => {
    await render(<><IconButton icon="heart" label="Like" onPress={no} /><Line label="Rain" below="3 songs" checked onPress={no} /></>);
    expect(styleOf(screen.getByRole("button", { name: "Like" }))).toMatchObject({ minWidth: TARGET, minHeight: TARGET });
    expect(styleOf(screen.getByRole("checkbox", { name: "Rain, 3 songs", checked: true })).minHeight).toBeGreaterThanOrEqual(TARGET);
  });
});

it("the empty heart is one line of short pieces around its middle. A box with some of its sides, turned on its corner, is only a few dots on Android 7", async () => {
  await render(<Icon name="heart" size={24} colour="#abcdef" />);
  const pieces = screen.getByTestId("icon", { includeHiddenElements: true }).children.map((piece) => StyleSheet.flatten((piece as unknown as { props: { style: ViewStyle } }).props.style) as ViewStyle);
  expect(pieces.length).toBeGreaterThan(10);
  expect(pieces.filter((style) => Object.keys(style).some((key) => /^border.*Width$/.test(key)))).toEqual([]);
  const across = pieces.map(({ left, width }) => Number(left) + Number(width) / 2);
  expect(across.reduce((sum, x) => sum + x, 0) / across.length).toBeCloseTo(12, 5);
});

const ICONS: IconName[] = ["heart", "heart-full", "search", "back", "menu", "up", "down", "close", "play", "pause", "next", "previous", "shuffle", "repeat", "repeat-one", "sleep", "share", "settings", "plus", "check"];
it.each(ICONS)("the sign %s is drawn, in the size and colour that is asked for, and a screen reader passes over it", async (name) => {
  await render(<Icon name={name} size={48} colour="#abcdef" />);
  expect(screen.queryByTestId("icon")).toBeNull();
  const icon = screen.getByTestId("icon", { includeHiddenElements: true });
  expect(styleOf(icon)).toMatchObject({ width: 48, height: 48 });
  expect(JSON.stringify(icon.toJSON())).toContain("#abcdef");
});

describe("a page", () => {
  it("has a head, a way back and its content, below the phone's own bars", async () => {
    await render(
      <SafeAreaInsetsContext.Provider value={{ top: 40, bottom: 20, left: 0, right: 0 }}>
        <Screen title="Liked songs" back head="wall" wall={2} under={<Body>24 songs</Body>} right={<IconButton icon="settings" label="Settings" onPress={no} />}><Text>inside</Text></Screen>
      </SafeAreaInsetsContext.Provider>,
    );
    for (const name of ["Back", "Settings"]) expect(screen.getByRole("button", { name })).toBeTruthy();
    for (const words of ["24 songs", "inside"]) expect(screen.getByText(words)).toBeTruthy();
    let head = screen.getByRole("header", { name: "Liked songs" }).parent;
    while (head && styleOf(head)?.paddingTop === undefined) head = head.parent;
    expect(styleOf(head!)).toMatchObject({ paddingTop: 40, backgroundColor: LIGHT.wall(2) });
  });

  it("without a title it has no empty one for the screen reader", async () => {
    await render(<Screen title="" under={<Body>box</Body>} scroll={false}><Text>inside</Text></Screen>);
    expect(screen.queryByRole("header")).toBeNull();
    expect(screen.getByText("box")).toBeTruthy();
  });

  it("leads back, and Home if there is nothing before it", async () => {
    const { at } = await show(<Screen title="Settings" back />, "/settings");
    await fireEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(at()).toBe("/");
  });
});

describe("a panel", () => {
  it("closes with its button and with Android's Back, and covers everything", async () => {
    const close = jest.fn();
    await render(<Panel title="Add to playlist" wall={2} onClose={close}><Button label="New playlist" onPress={no} /></Panel>);
    expect(screen.getByRole("header", { name: "Add to playlist" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "New playlist" })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Close" }));
    const modal = screen.container.queryAll((node) => typeof node.props.onRequestClose === "function")[0]!;
    await fireEvent(modal, "requestClose");
    expect(close).toHaveBeenCalledTimes(2);
    expect(modal.props.transparent ?? false).toBe(false);
    expect(modal.props.presentationStyle).toBe("fullScreen");
  });

  it("leads the screen reader to its title", async () => {
    const led = jest.spyOn(require("react-native").AccessibilityInfo as { sendAccessibilityEvent: (...all: unknown[]) => void }, "sendAccessibilityEvent");
    await render(<Panel title="Add to playlist" onClose={no} />);
    const modal = screen.container.queryAll((node) => typeof node.props.onShow === "function")[0]!;
    await fireEvent(modal, "show");
    expect(led).toHaveBeenCalledWith(expect.anything(), "focus");
  });
});
