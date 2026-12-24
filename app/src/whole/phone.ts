// A pretend phone for whole stories: the real makeApp() and the real pages, on stand-ins for everything that is the phone's or the web's.
//   const phone = new Phone();                    clips off, no player, as a new app. new Phone({ player: true }) has artist songs
//   await phone.start();                          the listener opens the app. start(link): with a link
//   await phone.see("Loading songs…");            waits until the text is in sight, and fails after a while with all that is in sight instead
//   await phone.tap("Search"); await phone.type("Search", "tumhi ho"); await phone.back();
//   await phone.stop(); await phone.start();      the database and the files stay, everything else is new, as after a restart
//   await phone.end();                            for afterEach: no complaint, no stray address, nothing of Apple's kept
// It follows Android where the two kinds of phones differ: that app comes first.
import { jest } from "@jest/globals";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { format } from "node:util";
import type * as FileSystem from "expo-file-system";
import type * as Native from "react-native";
import { CLIPS, HOME, SEARCH, WELCOME, WORDS } from "../texts.ts";
import { type Names, Speaker } from "./sound.ts";
import { nativeSqlite } from "./sqlite.ts";
import { type Call, SITE, SONGS, Web } from "./web.ts";

/** A piece of the screen, as the test renderer knows it */
export interface Piece { type: string; props: Record<string, unknown>; children: (Piece | string)[] }
type Name = string | RegExp;
type Later = (job: () => void, ms: number) => ReturnType<typeof setTimeout>;
interface Alert { title: string; message: string; buttons: { text?: string; onPress?: () => void }[] }
interface Picture { address: string; policy: unknown; page: string }

const HERE = join(process.cwd(), "src");
const inside = (name: string, path: string) => join(dirname(require.resolve(`${name}/package.json`)), path);
/** The time of the first start. All stories begin here, so that nothing depends on the day of the test */
const BEGIN = Date.parse("2027-01-15T09:00:00+05:30");
const STEP = 20;
/** Milliseconds between two taps of a quick listener */
const FINGER = 450;

const plain = (text: string) => text.replace(/\s+/g, " ").trim();
const fits = (text: string, name: Name) => (typeof name === "string" ? plain(text) === name : name.test(plain(text)));

export class Phone {
  readonly web = new Web();
  speaker!: Speaker;
  /** Addresses that the app opened in other apps, and texts and files that it shared */
  readonly opened: string[] = [];
  readonly shared: string[] = [];
  readonly sent: { name: string; text: string }[] = [];
  readonly pictures: Picture[] = [];
  /** The file that the listener will choose in the phone's window. null: closes the window */
  picks: { name: string; text: string } | null = null;
  /** No app of the phone can open these addresses */
  unknown = /^$/;
  alert: Alert | null = null;
  /** Everything the app wrote to console.error and console.warn */
  readonly complaints: string[] = [];
  /** Cache folder and documents, while the phone is off */
  readonly files = new Map<string, Uint8Array | null>();
  readonly folder = mkdtempSync(join(tmpdir(), "phone-"));
  private time = BEGIN;
  private over = false;
  private tapped = 0;
  private seed = 1;
  private run = { on: false };
  private sqlite: ReturnType<typeof nativeSqlite> | undefined;
  private lib!: typeof import("expo-router/testing-library") & typeof import("@testing-library/react-native");
  private container: Piece | null = null;
  private native!: typeof Native;
  private later: Later = setTimeout;
  private links = new Set<(event: { url: string }) => void>();
  private states = new Set<(state: string) => void>();
  private backs: (() => boolean | null | undefined)[] = [];
  /** Timers of the app that came due while it was not on the screen: Android lets none of them run */
  private held: (() => void)[] | null = null;
  private readonly undo: (() => void)[] = [];

  constructor(private readonly kind: { player?: boolean; site?: string } = {}) {
    const complain = (...what: unknown[]) => {
      // The website's server runs here too, and writes into its own log
      if (!/^(event not saved|chart songs not read):/.test(String(what[0]))) this.complaints.push(format(...what));
    };
    this.replace(console, "error", complain);
    this.replace(console, "warn", complain);
    this.replace(Math, "random", () => { this.seed = (this.seed * 48271) % 2147483647; return this.seed / 2147483647; });
    this.mock();
  }

  // -------------------------------------------------------------------------------------------------------------------
  // On and off

  /** The listener opens the app, or a link opens it */
  async start(link?: string): Promise<void> {
    if (this.run.on) throw new Error("the app is open already");
    const run = (this.run = { on: true });
    jest.useRealTimers();
    jest.resetModules();
    jest.useFakeTimers();
    this.lib = quietly(() => require("expo-router/testing-library") as typeof this.lib);
    // Only now: loading all that has begun a new pretend clock, and the one before stands still for good
    jest.setSystemTime(this.time);
    const { setTimeout: later } = globalThis;
    this.later = (job, ms) => later(() => { if (run.on) job(); }, ms);
    this.held = null;
    this.replaceTimers();
    this.speaker = new Speaker((address) => this.web.sound(address), this.later);
    this.sqlite = nativeSqlite(join(this.folder, "SQLite"), (job) => new Promise((done, fail) => { this.later(() => { try { done(job()); } catch (error) { fail(error); } }, 1); }));
    this.prepare(link);
    const { createElement } = require("react") as typeof import("react");
    const { ExpoRoot } = require("expo-router") as { ExpoRoot: React.ComponentType<{ context: unknown }> };
    process.env["EXPO_ROUTER_IMPORT_MODE"] = "sync";
    // No `location`: the router asks the phone for the link itself, as in a real app
    const page = createElement(ExpoRoot, { context: this.lib.getMockContext("./src/app") });
    this.container = ((await this.lib.render(page)) as unknown as { container: Piece }).container;
  }

  /** The app is closed by force: what it was still doing is lost */
  async stop(): Promise<void> {
    if (!this.run.on) return;
    this.time = Date.now();
    this.pack();
    this.run.on = false;
    this.speaker.off();
    this.sqlite?.off();
    this.container = null;
    await this.lib.cleanup();
    jest.useRealTimers();
    this.links.clear();
    this.states.clear();
    this.backs = [];
  }
  /** The app stays closed, or on the screen of another app, for so long */
  wait(ms: number): void {
    if (this.run.on) jest.setSystemTime(Date.now() + ms);
    else this.time += ms;
  }

  /** The app leaves the screen, but goes on running */
  async leave(): Promise<void> {
    this.speaker.leave();
    this.held = [];
    await this.state("background");
  }
  async comeBack(): Promise<void> {
    this.speaker.comeBack();
    const due = this.held ?? [];
    this.held = null;
    await this.state("active");
    await this.lib.act(async () => { for (const job of due) job(); });
    await this.pass(STEP);
  }
  /** iPhones say "inactive" while their own windows lie over the app */
  async state(to: "active" | "inactive" | "background"): Promise<void> {
    (this.native.AppState as { currentState: string }).currentState = to;
    await this.lib.act(async () => { for (const tell of [...this.states]) tell(to); });
    await this.pass(STEP);
  }
  /** A link of another app, while this one is running */
  async link(address: string): Promise<void> {
    await this.lib.act(async () => { for (const tell of [...this.links]) tell({ url: address }); });
    await this.pass(STEP);
  }

  /** For afterEach. What no story may ever do is checked here, so that every story checks it */
  async end(): Promise<void> {
    if (this.over) return;
    this.over = true;
    await this.stop();
    const kept = [...readdirSync(this.folder, { recursive: true, withFileTypes: true })].filter((file) => file.isFile())
      .map((file) => [file.name, readFileSync(join(file.parentPath, file.name), "latin1")] as const);
    for (const [name, bytes] of this.files) if (bytes) kept.push([name, Buffer.from(bytes).toString("latin1")]);
    rmSync(this.folder, { recursive: true, force: true });
    for (const undo of this.undo.reverse()) undo();
    const wrong = [
      ...this.complaints.map((text) => `The app complained: ${text}`),
      ...this.web.strays.map((address) => `Nobody plays this address: ${address}`),
      ...(this.speaker?.wrong ?? []).map((what) => `Not allowed: ${what}`),
      ...kept.filter(([, text]) => /mzstatic|itunes\.apple|music\.apple/.test(text)).map(([name]) => `Something of Apple's was kept in ${name}`),
      ...this.pictures.filter(({ address, policy }) => address.includes("mzstatic") && policy !== "none").map(({ address }) => `Kept in the phone's store of pictures: ${address}`),
      ...this.apple().filter(({ page }) => !page.startsWith("/song/")).map(({ page }) => `Apple was asked from the page ${page}`),
      ...this.web.calls.filter(({ quiet }) => !quiet).map(({ address }) => `Kept in the phone's store of answers, or sent with cookies: ${address.href}`),
    ];
    if (wrong.length) throw new Error(wrong.join("\n"));
  }

  // -------------------------------------------------------------------------------------------------------------------
  // What the listener sees and does

  /** Everything that can be read right now, from top to bottom. In front of a panel, only what is in the panel */
  screen(): string[] {
    const texts: string[] = [];
    this.walk((piece) => {
      if (piece.type === "Text") texts.push(plain(this.words(piece)));
      else if (piece.type === "TextInput") texts.push(String(piece.props["value"] || piece.props["placeholder"] || ""));
      return piece.type !== "Text";
    });
    return texts.filter(Boolean);
  }
  sees(name: Name): boolean { return this.screen().some((text) => fits(text, name)); }
  async see(name: Name, ms = 4000): Promise<void> { await this.until(() => this.sees(name), `not in sight: ${name}`, ms); }
  async notSee(name: Name, ms = 4000): Promise<void> { await this.until(() => !this.sees(name), `still in sight: ${name}`, ms); }

  /** The covers of Apple's in sight, by their addresses */
  covers(): string[] {
    const found: string[] = [];
    this.walk((piece) => { if (piece.type === "ExpoImage" && /mzstatic/.test(String(piece.props["source"]))) found.push(String(piece.props["source"])); return true; });
    return found;
  }

  /** What can be tapped, by the name that the screen reader says */
  names(): string[] { return this.targets().map((piece) => this.nameOf(piece)); }
  has(name: Name): boolean { return this.names().some((label) => fits(label, name)); }
  /** Taps the thing with this name. Several of them: `place` counts from 0 */
  async tap(name: Name, place?: number): Promise<void> {
    // Nobody finds the next thing sooner. The app takes a quicker tap for the second half of the first
    if (Date.now() < this.tapped + FINGER) await this.pass(this.tapped + FINGER - Date.now());
    const found = () => this.targets().filter((piece) => fits(this.nameOf(piece), name));
    await this.until(() => found().length > (place ?? 0), `nothing to tap is called ${name}`);
    const all = found();
    if (place === undefined && all.length > 1) throw new Error(`${all.length} things are called ${name}. ${this.sight()}`);
    const piece = all[place ?? 0]!;
    if (this.isOff(piece)) throw new Error(`switched off: ${name}`);
    this.tapped = Date.now();
    await this.lib.fireEvent.press(piece as never);
    await this.pass(STEP);
  }
  /** The first thing with this name, to look at its state */
  thing(name: Name): Piece | undefined { return this.targets().find((piece) => fits(this.nameOf(piece), name)); }
  is(name: Name, state: "selected" | "disabled" | "checked" | "busy" | "expanded"): boolean {
    const piece = this.thing(name);
    if (!piece) throw new Error(`nothing is called ${name}. ${this.sight()}`);
    return Boolean((piece.props["accessibilityState"] as Record<string, unknown> | undefined)?.[state] ?? piece.props[`aria-${state}`]);
  }
  isOff(piece: Piece): boolean { return Boolean((piece.props["accessibilityState"] as { disabled?: boolean } | undefined)?.disabled ?? piece.props["aria-disabled"]); }

  /** Types into the field with this name or placeholder, letter by letter */
  async type(name: Name, text: string): Promise<void> {
    await this.until(() => this.field(name) !== undefined, `no field is called ${name}`);
    for (let end = 1; end <= text.length; end++) {
      await this.lib.fireEvent.changeText(this.field(name) as never, text.slice(0, end));
      await this.pass(60);
    }
    if (!text) await this.lib.fireEvent.changeText(this.field(name) as never, "");
    await this.pass(STEP);
  }
  async enter(name: Name): Promise<void> {
    const field = this.field(name);
    await this.lib.fireEvent(field as never, "submitEditing", { nativeEvent: { text: field?.props["value"] ?? "" } });
    await this.pass(STEP);
  }
  /** Turns the page on until the text is in sight: long lists draw only what is near the screen */
  async down(to: Name): Promise<void> {
    await this.until(() => this.screen().length > 0, "nothing is in sight");
    for (let turns = 0; !this.sees(to); turns++) {
      let list: Piece | undefined;
      this.walk((piece) => { if (piece.type === "RCTScrollView" && !piece.props["horizontal"]) list ??= piece; return !list; });
      if (!list || turns > 40) throw new Error(`not on this page: ${to}\n${this.sight()}`);
      // A phone tells a list how large it is, and how large its rows are. Here every row is a screen high
      const rows = list.children.flatMap((inner) => (typeof inner === "string" ? [] : inner.children)).filter((row) => typeof row !== "string") as Piece[];
      const [width, high] = [360, 600];
      const height = (rows.length + 1) * high;
      await this.lib.fireEvent(list as never, "layout", { nativeEvent: { layout: { x: 0, y: 0, width, height: high } } });
      for (const [i, row] of rows.entries()) if (row.props["onLayout"]) await this.lib.fireEvent(row as never, "layout", { nativeEvent: { layout: { x: 0, y: i * high, width, height: high } } });
      await this.lib.fireEvent(list as never, "contentSizeChange", width, height);
      await this.lib.fireEvent(list as never, "scroll", { nativeEvent: { contentOffset: { x: 0, y: Math.min(turns + 1, rows.length) * high }, contentSize: { width, height }, layoutMeasurement: { width, height: high } } });
      await this.pass(100);
    }
  }
  /** Android's own Back: a panel closes, or the page before comes back. false: the app would leave the screen */
  async back(): Promise<boolean> {
    let gone = true;
    const panel = this.top();
    await this.lib.act(async () => {
      if (panel) (panel.props["onRequestClose"] as (() => void) | undefined)?.();
      else gone = [...this.backs].reverse().some((back) => back());
    });
    await this.pass(STEP);
    return gone;
  }
  /** One of the buttons of the phone's own small window */
  async answer(button: string): Promise<void> {
    await this.until(() => this.alert !== null, "no small window of the phone");
    const { buttons } = this.alert!;
    const chosen = buttons.find(({ text }) => text === button);
    if (!chosen) throw new Error(`no button "${button}" among ${buttons.map(({ text }) => text).join(", ")}`);
    this.alert = null;
    await this.lib.act(async () => { chosen.onPress?.(); });
    await this.pass(STEP);
  }

  /** The address of the page in sight, such as "/song/1073359419?from=search" */
  page(): string {
    const { navigationRef } = require(inside("expo-router", "build/global-state/navigationRef.js")) as { navigationRef: { current: { getRootState(): unknown } | null } };
    const { getRouteInfoFromState } = require(inside("expo-router", "build/global-state/getRouteInfoFromState.js")) as { getRouteInfoFromState(state: unknown): { pathnameWithParams: string } };
    return this.run.on && navigationRef.current ? getRouteInfoFromState(navigationRef.current.getRootState()).pathnameWithParams : "";
  }
  // Whole ways, for the stories that begin behind them

  /** Answers the questions of the first start. What is left out is skipped */
  async welcome({ languages = ["Hindi"], app = "", send }: { languages?: string[]; app?: string; send?: boolean } = {}): Promise<void> {
    await this.see(WELCOME.title.languages);
    for (const language of languages) await this.tap(language);
    await this.tap(languages.length ? WELCOME.next : WELCOME.skip);
    await this.see(WELCOME.title.app);
    if (app) await this.tap(app);
    await this.tap(app ? WELCOME.next : WELCOME.skip);
    if (this.kind.site !== "") {
      await this.see(WELCOME.title.question);
      await this.tap(send === undefined ? WELCOME.skip : send ? CLIPS.yes : CLIPS.no);
    }
    await this.see(HOME.examples);
  }
  /** From any page: the tab Search, and the letters */
  async look(text: string): Promise<void> {
    await this.tab(WORDS.search, "/search");
    await this.type(SEARCH.box, text);
  }
  /** The first page of a tab. A tab that is open leads there from every page in it, another one first to the page where it was left */
  async tab(name: string, first: string): Promise<void> {
    await this.tap(name);
    if (this.page().split("?")[0] !== first) await this.tap(name);
  }
  /** From any page: the tab Search, the letters, and the song with exactly this title */
  async find(text: string, title: string): Promise<void> {
    await this.look(text);
    await this.tap(new RegExp(`^${title}, `), 0);
    await this.see(title);
    await this.dealt();
  }
  /** Waits for five cards that can be voted on */
  async dealt(ms?: number): Promise<string[]> {
    await this.until(() => this.cards().length === 5, "no five cards", ms);
    return this.cards();
  }
  /** The titles on the cards, from top to bottom */
  cards(): string[] { return this.names().flatMap((name) => /^Skip(?:ped)? (.+)$/.exec(name)?.[1] ?? []); }

  apple(): Call[] { return this.web.calls.filter(({ address }) => address.hostname === "itunes.apple.com"); }

  async pass(ms: number): Promise<void> { await this.lib.act(async () => { await jest.advanceTimersByTimeAsync(ms); }); }
  async until(check: () => boolean, what: string, ms = 4000): Promise<void> {
    for (let waited = 0; !check(); waited += STEP) {
      if (waited > ms) throw new Error(`${what}\n${this.sight()}`);
      await this.pass(STEP);
    }
  }
  /** For the message of a story that failed */
  private sight(): string { return `Page: ${this.page()}\nIn sight: ${JSON.stringify(this.screen())}\nTo tap: ${JSON.stringify(this.names())}\nComplaints: ${this.complaints.join("\n") || "none"}`; }

  // -------------------------------------------------------------------------------------------------------------------
  // Reading the screen

  private style(piece: Piece): Record<string, unknown> { return (this.native.StyleSheet.flatten(piece.props["style"] as never) ?? {}) as Record<string, unknown>; }
  /** A page under another one, or in another tab, is drawn but not in sight */
  private isAway(piece: Piece): boolean {
    const { type, props } = piece;
    if (type === "RNSScreen" && (props["aria-hidden"] || props["activityState"] === 0)) return true;
    const { display, opacity } = this.style(piece);
    return display === "none" || opacity === 0;
  }
  /** Every piece in sight. `see` answers false when nothing inside matters */
  private walk(see: (piece: Piece) => boolean, from: Piece | null = this.top() ?? this.container): void {
    for (const child of from?.children ?? []) if (typeof child !== "string" && !this.isAway(child) && see(child)) this.walk(see, child);
  }
  /** The panel that lies over everything else */
  private top(): Piece | undefined {
    let top: Piece | undefined;
    this.walk((piece) => { if (piece.type === "Modal") top = piece; return true; }, this.container);
    return top;
  }
  private words(piece: Piece): string { return piece.children.map((child) => (typeof child === "string" ? child : this.words(child))).join(piece.type === "Text" ? "" : " "); }
  private nameOf(piece: Piece): string { return plain(String(piece.props["accessibilityLabel"] ?? piece.props["aria-label"] ?? this.words(piece))); }
  private targets(): Piece[] {
    const found: Piece[] = [];
    this.walk((piece) => {
      if (piece.type !== "TextInput" && (typeof piece.props["onClick"] === "function" || typeof piece.props["onPress"] === "function")) found.push(piece);
      return true;
    });
    return found;
  }
  private field(name: Name): Piece | undefined {
    let found: Piece | undefined;
    this.walk((piece) => {
      if (piece.type === "TextInput" && [piece.props["accessibilityLabel"], piece.props["placeholder"]].some((label) => typeof label === "string" && fits(label, name))) found ??= piece;
      return true;
    });
    return found;
  }

  // -------------------------------------------------------------------------------------------------------------------
  // The stand-ins

  private replace(on: object, name: string, value: unknown): void {
    const before = Object.getOwnPropertyDescriptor(on, name);
    Object.defineProperty(on, name, { configurable: true, writable: true, value });
    this.undo.push(() => { if (before) Object.defineProperty(on, name, before); else delete (on as Record<string, unknown>)[name]; });
  }

  /** These stay through every restart: Jest makes new modules with them */
  private mock(): void {
    const actual = jest.requireActual;
    const settings = join(HERE, "settings.ts");
    jest.doMock(settings, () => ({ ...actual<object>(settings), SITE: this.kind.site ?? SITE, CLIPS: true /* Site.app decides */, PLAYER: this.kind.player === true, SONGS: this.kind.player ? SONGS : "", BUILD: 1 }));
    jest.doMock(inside("expo-sqlite", "build/ExpoSQLite.js"), () => ({ __esModule: true, default: this.sqlite?.module }));
    jest.doMock(inside("expo-sqlite", "build/SQLiteDevToolsClient.js"), () => ({ registerDatabaseForDevToolsAsync: async () => {}, unregisterDatabaseForDevToolsAsync: async () => {} }));
    jest.doMock(inside("expo-audio", "build/AudioModule.js"), () => ({ __esModule: true, default: this.speaker.module() }));
    jest.doMock("expo-crypto", () => ({ randomUUID }));
    jest.doMock("expo-sharing", () => ({
      isAvailableAsync: async () => true,
      shareAsync: async (address: string) => { this.sent.push({ name: address.split("/").at(-1) ?? "", text: await new (this.fileSystem().File)(address).text() }); },
    }));
    jest.doMock("expo-image", () => ({ Image: this.picture() }));
    this.replace(globalThis, "fetch", undefined);
    this.replace(globalThis, "crypto", undefined); // phones have none
  }
  /** After a restart everything of React Native is new, so its stand-ins are set anew */
  private prepare(link: string | undefined): void {
    const { run } = this;
    require("expo"); // it brings a fetch of its own, and would put that in the place of ours later on
    Object.defineProperty(globalThis, "fetch", { configurable: true, writable: true, value: this.web.fetch(() => this.page(), () => run.on) });
    const RN = (this.native = require("react-native") as typeof Native);
    const remember = <T>(all: Set<T>, one: T) => { all.add(one); return { remove: () => { all.delete(one); } }; };
    Object.assign(RN.AppState, { currentState: "active", addEventListener: (event: string, tell: (state: string) => void) => (event === "change" ? remember(this.states, tell) : { remove() {} }) });
    const open = async (address: string) => {
      if (this.unknown.test(address)) throw new Error(`Could not open URL '${address}': No Activity found to handle Intent`);
      this.opened.push(address);
      return true;
    };
    const listen = (_: string, tell: (event: { url: string }) => void) => remember(this.links, tell);
    Object.assign(RN.Linking, { openURL: open, canOpenURL: async (address: string) => !this.unknown.test(address), addEventListener: listen });
    Object.assign(require("expo-linking") as object, { addEventListener: listen, getLinkingURL: () => link ?? null, getInitialURL: async () => link ?? null, createURL: (path: string) => `songnextdoor://${path}` });
    Object.assign(RN.Share, { share: async ({ message, url }: { message?: string; url?: string }) => { this.shared.push(message ?? url ?? ""); return { action: "sharedAction" }; } });
    Object.assign(RN.Alert, { alert: (title: string, message = "", buttons: Alert["buttons"] = [{ text: "OK" }]) => { this.alert = { title, message, buttons }; } });
    Object.assign(RN.BackHandler, { addEventListener: (_: string, back: () => boolean) => { this.backs.push(back); return { remove: () => { this.backs = this.backs.filter((other) => other !== back); } }; } });
    const size = { width: 360, height: 780, scale: 3, fontScale: 1 };
    RN.Dimensions.set({ window: size, screen: size });
    const { AbortController } = require(inside("react-native", "src/private/webapis/dom/abort-api/AbortController.js")) as { AbortController: unknown };
    const { AbortSignal_public: AbortSignal } = require(inside("react-native", "src/private/webapis/dom/abort-api/AbortSignal.js")) as { AbortSignal_public: unknown };
    Object.assign(globalThis, { AbortController, AbortSignal });
    this.unpack();
    const picker = require(inside("expo-file-system", "build/ExpoFileSystem.js")) as { default: { pickFileAsync: unknown } };
    picker.default.pickFileAsync = async () => this.pick();
  }

  private replaceTimers(): void {
    const { setTimeout: later, setInterval: often } = globalThis;
    /** While the app is not on the screen, its own timers wait. Those of the phone go on */
    const awake = <T extends unknown[]>(job: (...what: T) => void) => (...what: T) => { if (this.held) this.held.push(() => job(...what)); else job(...what); };
    const timer = <F extends object>(real: F, made: unknown) => Object.assign(made as object, real) as F;
    globalThis.setTimeout = timer(later, (job: () => void, ms?: number, ...what: []) => later(awake(job), ms, ...what));
    globalThis.setInterval = timer(often, (job: () => void, ms?: number, ...what: []) => often(awake(job), ms, ...what));
  }

  private fileSystem() { return require("expo-file-system") as typeof FileSystem; }
  private pack(): void {
    const { Directory, Paths } = this.fileSystem();
    this.files.clear();
    const walk = (folder: FileSystem.Directory) => {
      for (const one of folder.list()) {
        if (one instanceof Directory) { this.files.set(one.uri, null); walk(one); } else this.files.set(one.uri, one.bytesSync());
      }
    };
    for (const folder of [Paths.cache, Paths.document]) walk(folder);
  }
  private unpack(): void {
    const { Directory, File } = this.fileSystem();
    for (const [uri, bytes] of this.files) {
      if (bytes) new File(uri).write(bytes);
      else new Directory(uri).create({ intermediates: true, idempotent: true });
    }
  }
  private pick(): { uri: string } {
    const { Directory, File, Paths } = this.fileSystem();
    if (!this.picks) throw Object.assign(new Error("The file picker was cancelled"), { code: "ERR_PICKER_CANCELLED" });
    const folder = new Directory(Paths.cache, "picked");
    folder.create({ intermediates: true, idempotent: true });
    const file = new File(folder, this.picks.name);
    file.write(this.picks.text);
    return { uri: file.uri };
  }

  /** expo-image: remembers what was asked for, and says after a moment whether it came */
  private picture() {
    return (props: { source?: string | { uri?: string }; cachePolicy?: unknown; onLoad?: (event: object) => void; onError?: (event: object) => void }) => {
      const { createElement, useEffect } = require("react") as typeof import("react");
      const address = typeof props.source === "object" ? props.source.uri ?? "" : props.source ?? "";
      useEffect(() => {
        if (!address) return undefined;
        this.pictures.push({ address, policy: props.cachePolicy, page: this.page() });
        const timer = this.later(() => {
          if (this.web.online) props.onLoad?.({ source: { url: address, width: 100, height: 100 }, cacheType: "none" });
          else props.onError?.({ error: "Failed to load the image" });
        }, 50);
        return () => clearTimeout(timer);
      }, [address]);
      return createElement("ExpoImage", props);
    };
  }
}

/** The testing library wants to clean up after each test by itself. That cannot be said inside a test, and the phone does it */
function quietly<T>(load: () => T): T {
  const world = globalThis as Record<string, unknown>;
  const hooks = ["afterEach", "beforeAll", "afterAll"].map((name) => [name, world[name]] as const);
  for (const [name] of hooks) world[name] = undefined;
  try { return load(); } finally {
    for (const [name, hook] of hooks) world[name] = hook;
    world["IS_REACT_ACT_ENVIRONMENT"] = true;
  }
}

export type { Names };
