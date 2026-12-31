// The privacy policy: all of it is on the page, and what it says is what the code does. If a test here fails because the code has changed,
// change src/privacy-text.ts too, with its day.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Linking } from "react-native";
import PrivacyRoute from "../app/(tabs)/(library)/app-privacy.tsx";
import { AppProvider } from "../app-context.tsx";
import { CHANGED, LEAD, PRIVACY, TITLE } from "../privacy-text.ts";
import { CONTACT, NAME, SONGS } from "../settings.ts";
import { pretendApp } from "../test/pretend.tsx";
import { AppPrivacyPage } from "./app-privacy.tsx";

const website = path.join(__dirname, "../../..");
const read = (...file: string[]) => readFileSync(path.join(website, ...file), "utf8");
const all = [...LEAD, ...PRIVACY.flatMap(({ title, text }) => [title, ...text.flat()])];
const said = all.join("\n");

it("every word of it is on the page, with headings for the screen reader and the way to reach us", async () => {
  const app = await pretendApp();
  app.switches.clips = true;
  await render(<AppProvider app={app}><AppPrivacyPage /></AppProvider>);
  expect(PrivacyRoute).toBe(AppPrivacyPage);
  expect(screen.getAllByRole("header").map((title) => title.props["children"])).toEqual([TITLE, ...PRIVACY.map(({ title }) => title)]);
  for (const text of all) expect(screen.getByText(text)).toBeTruthy();
  expect(screen.getByText(`Last changed on ${CHANGED}`)).toBeTruthy();

  const opened = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  await fireEvent.press(screen.getByRole("button", { name: "Contact" }));
  expect(opened.mock.calls).toEqual([[CONTACT]]);
  opened.mockRestore();
  // The page speaks of Apple's clips, and shows none
  expect(app.clips.wanted).toEqual([]);
  expect(screen.queryByRole("image")).toBeNull();
});

it("the stores want: the name of the app, the words privacy policy, a way to reach us, and a day that exists", () => {
  expect(TITLE).toBe("Privacy policy");
  expect(LEAD[0]).toContain(`the privacy policy of the app ${NAME}`);
  expect(said).not.toMatch(/android|google|play store|iphone/i); // Apple refuses an app that speaks of other phones
  // The last part speaks of a public page. For a mailbox it needs other words
  expect(CONTACT).toMatch(/^https:/);
  expect(PRIVACY.at(-1)?.text[0]).toContain("our public page");
  expect(CHANGED).toMatch(/^\d{1,2} [A-Z][a-z]+ 20\d\d$/);
  expect(Date.parse(`${CHANGED} UTC`)).not.toBeNaN();
});

it("names everything that the server stores of a vote, and the days until it is deleted", () => {
  const steps = readdirSync(path.join(website, "worker/migrations")).sort().map((file) => read("worker/migrations", file));
  const table = /CREATE TABLE events \((.*?)\n\);/s.exec(steps.join("\n"))?.[1] ?? "";
  const kept: Record<string, string> = {
    id: "", // a number of the row, for the database itself
    sid: "a random number, new at every start of the app and with every new visit",
    kind: "which of these you tapped, and when",
    from_id: "the song of the page and the song on the card",
    to_id: "the song of the page and the song on the card",
    card: "the card's place, why the song was there, and the version of our song list",
    src: "the card's place, why the song was there, and the version of our song list",
    version: "the card's place, why the song was there, and the version of our song list",
    at: "which of these you tapped, and when",
  };
  expect([...table.matchAll(/^ {2}([a-z_]+) [A-Z]/gm)].map(([, name]) => name)).toEqual(Object.keys(kept));
  expect(steps.join("\n")).not.toMatch(/ALTER TABLE events/);
  for (const words of Object.values(kept)) expect(said).toContain(words);
  // The kinds of tap, and nothing beside them
  expect(read("worker/src/event.ts")).toContain('const KINDS = ["like", "skip", "clip", "open"];');
  expect(said).toContain("when you like or skip a pick on the page of a song, play its clip or open it");

  // The server deletes the votes after the days that are written there
  const [, limit = ""] = /DELETE FROM events WHERE at < \?"\)\.bind\(now - (\w+)\)/.exec(read("worker/src/chart.ts")) ?? [];
  const days = Number(new RegExp(`const ${limit} = (\\d+) \\* DAY`).exec(read("worker/src/chart.ts"))?.[1]);
  expect(days).toBeGreaterThan(0);
  expect(said.match(/after \d+ days/g)).toEqual([`after ${days} days`, "after 30 days", `after ${days} days`]);
});

it("says which charts the app asks for, and when", () => {
  const code = read("app/src/songs/songs.ts");
  expect(code).toContain('setting("send") !== "yes"');
  expect(said).toContain("With a yes, the app also asks our website for Apple's charts of the languages that you chose");
  expect(said).toContain("If a link names Apple's chart of a language, the app asks our website for that chart");
});

it("our server keeps no log of calls, and no internet address", () => {
  expect(read("wrangler.jsonc")).toMatch(/"invocation_logs": false/);
  // The address is the key of a counter, and goes nowhere else
  const code = (file: string) => read("worker/src", file).replace(/\/\*[^]*?\*\/|(^|\s)\/\/.*$/gm, "");
  const files = readdirSync(path.join(website, "worker/src"), { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".ts"));
  const naming = (what: RegExp) => files.flatMap((file) => (code(file).match(what) ?? []).map((line) => `${file}: ${line.trim()}`));
  expect(naming(/^.*(cf-connecting-ip|x-forwarded-for|x-real-ip|request\.cf\b).*$/gim).toSorted()).toEqual([
    // "Ask for a song" and the door for other programs. Where the address goes from there stands below, line by line
    'ask/index.ts: const who = homeOf(request.headers.get("cf-connecting-ip") ?? "none"), began = Date.now();',
    'ask/speech.ts: const who = homeOf(request.headers.get("cf-connecting-ip") ?? "none");',
    'mcp/door.ts: const home = homeOf(request.headers.get("cf-connecting-ip") ?? "none");',
    'tap.ts: const address = request.headers.get("cf-connecting-ip") ?? "none";',
  ]);
  const uses = (file: string, name: string) => (code(file).match(new RegExp(`^.*\\b${name}\\b.*$`, "gm")) ?? []).map((line) => line.trim());
  expect(uses("mcp/door.ts", "home")).toEqual([
    'const home = homeOf(request.headers.get("cf-connecting-ip") ?? "none");',
    "for (const [limit, key] of [[env.PER_ADDRESS, home], [env.PER_TAB, `program ${home}`]] as const) {",
  ]);
  expect(uses("ask/index.ts", "who")).toEqual([
    // The question of the help card alone, at the test copy: the same two counters as every wish
    'async function tryLook(s: Setup, look: Look, wish: string, env: Env, ctx: Pick<ExecutionContext, "waitUntil"> | undefined, now: number, who: string): Promise<Response> {',
    "const most = careCost(look, wish), no = await reserve(env, most, now, who);",
    "await settle(env, now, most, turn, care === null, false, who);",
    'const who = homeOf(request.headers.get("cf-connecting-ip") ?? "none"), began = Date.now();',
    'if (!(await env.PER_ADDRESS.limit({ key: who })).success) return json({ error: "busy" }, 429);',
    "if (tried) return await tryLook(s, tried, call.wish, env, ctx, now, who);",
    "const no = await reserve(env, most, now, who);",
    'await settle(env, now, most, turn, trouble !== null, trouble?.why === "limit", who);',
  ]);
  expect(uses("ask/speech.ts", "who")).toEqual([
    'const who = homeOf(request.headers.get("cf-connecting-ip") ?? "none");',
    'if (!(await env.PER_ADDRESS.limit({ key: who })).success) return json({ error: "busy" }, 429);',
    "const no = await reserve(env, most, now, who);",
    "await settle(env, now, most, turn, trouble, full, who);",
  ]);
  // The share of an hour: the address is the key of a list in the working memory. No line that names it touches the database or the log.
  // With IPv6 its first 48 bits, the network, are the key of a second share there
  expect(uses("ask/budget.ts", "who")).toEqual([
    'const networkOf = (who: string): string => (who.includes(":") ? `${who.split(":").slice(0, 3).join(":")}::` : "");',
    "function partOf(who: string, now: number, share = A_THIRD): Part {",
    "const mine = parts.get(who) ?? { units: 0, aside: 0, at: now, share };",
    "parts.set(who, mine);",
    "export async function reserve(env: Env, units: number, now: number, who: string): Promise<No | null> {",
    "const n = Math.ceil(units * FINE), name = networkOf(who), mine = partOf(who, now), net = name ? partOf(name, now, NETWORK) : null;",
    "export async function settle(env: Env, now: number, reserved: number, turn: Turn, failed: boolean, full: boolean, who: string): Promise<void> {",
    "const n = Math.ceil(reserved * FINE), all = [parts.get(who), parts.get(networkOf(who))];",
  ]);
  expect(uses("ask/budget.ts", "name")).toHaveLength(1);
  expect(uses("ask/budget.ts", "networkOf")).toHaveLength(3);
  // Nor does the list itself leave the working memory
  expect(uses("ask/budget.ts", "parts").filter((line) => /prepare|bind|console|json|return/i.test(line))).toEqual([]);
  const [, saving = ""] = code("tap.ts").split("export async function saveTap");
  expect(saving.match(/^.*\baddress\b.*$/gm)?.map((line) => line.trim())).toEqual([
    'const address = request.headers.get("cf-connecting-ip") ?? "none";',
    'if (!(await env.PER_ADDRESS.limit({ key: homeOf(address) })).success) return json({ error: "busy" }, 429);',
  ]);
  // What saves a tap gets the checked tap alone, and the log only the name of the tap and the reason
  expect(saving).toContain("await save(tap).run();");
  expect(naming(/^.*console\..*$/gm).filter((line) => /address|request|tap\b(?!\.ts)/.test(line))).toEqual([]);
  expect(said).toContain("We do not store it.");
});

it("knows every place in the app that calls somebody", () => {
  const app = path.join(website, "app/src");
  const files = readdirSync(app, { recursive: true, encoding: "utf8" }).filter((file) => /\.tsx?$/.test(file) && !/\.test\.|^test\/|^whole\/|^licences\.ts$/.test(file));
  const code = (file: string) => read("app/src", file).replace(/\/\*[^]*?\*\/|(^|\s)\/\/.*$/gm, "");
  // start.ts hands the phone's fetch to the parts, and tools.ts has the way they call: without cookies, and nothing of it kept
  const ours = ["apple/switches.ts", "apple/votes.ts", "songs/songs.ts"];
  const apples = ["apple/clips.ts"];
  const artists = ["player/artists.ts", "player/phone-sound.ts"];
  expect(files.filter((file) => /\bfetch\b|XMLHttpRequest|WebSocket|sendBeacon/.test(code(file))).sort()).toEqual([...ours, ...apples, ...artists, "apple/tools.ts", "start.ts"].sort());
  expect(said).toContain("For this app, these are two:");
  // Our server also takes notes about wrong videos. Only the website sends them, so this text need not name them
  expect(files.filter((file) => /api\/wrong|sendWrong/.test(code(file)))).toEqual([]);
  // Artist songs come from an address of their own. Before it is set in step 6, this text must name it, and what is sent about plays
  expect(SONGS).toBe("");
});
