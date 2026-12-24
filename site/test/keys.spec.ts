// Which key counts, and when. What the keys do, and the panel that explains them, is a matter for browser test 46.
import { describe, expect, it } from "vitest";
import { keyOf, keysOf } from "../src/keys.tsx";

/** A pressed key. at: what has the focus, as a selector that it answers to */
const press = (key: string, more: Partial<Record<string, unknown>> = {}, at: string[] = []) =>
  keyOf({
    key, code: "", altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, isComposing: false, defaultPrevented: false, getModifierState: () => false,
    target: { closest: (parts: string) => (at.some((part) => parts.includes(part)) ? {} : null) },
    ...more,
  } as unknown as Parameters<typeof keyOf>[0]);

describe("which key counts", () => {
  it("letters, large or small, and the signs as they are typed on any keyboard", () => {
    expect(["n", "N", "/", "?", " "].map((key) => press(key))).toEqual(["n", "n", "/", "?", " "]);
    expect(press("/", { code: "Digit7", shiftKey: true })).toBe("/"); // German
    expect(press("?", { code: "KeyM", shiftKey: true })).toBe("?"); // French
    expect(press("a", { code: "KeyQ" })).toBe("a"); // French: what stands on the key counts, not its place
  });
  it("a keyboard that is set to Hindi or Tamil letters works by the place of the key", () => {
    expect(press("ल", { code: "KeyN" })).toBe("n");
    expect(press("ந", { code: "KeyK" })).toBe("k");
    expect(press("य", { code: "Slash" })).toBe("/");
    expect(press("य़", { code: "Slash", shiftKey: true })).toBe(""); // two signs at once: that is no key
    expect(press("ᳵ", { code: "Slash", shiftKey: true })).toBe("?");
    expect(press("१", { code: "Digit1" })).toBe("");
  });
  it("none together with Ctrl, Alt, Meta or AltGr", () => {
    for (const held of ["ctrlKey", "altKey", "metaKey"]) expect(press("k", { [held]: true }), held).toBe("");
    expect(press("ł", { code: "KeyL", getModifierState: (name: string) => name === "AltGraph" })).toBe("");
  });
  it("none while somebody types, or while YouTube's player has the focus", () => {
    for (const at of ["input", "textarea", "select", "[contenteditable]", "iframe"]) for (const key of ["k", "/", "?", " "]) expect(press(key, {}, [at]), at).toBe("");
    expect(press("k", { isComposing: true })).toBe("");
    expect(press("k", { defaultPrevented: true })).toBe("");
  });
  it("the space bar belongs to a button or link that has the focus, and with Shift to the page", () => {
    expect(press(" ", {}, ["button"])).toBe("");
    expect(press("k", {}, ["button"])).toBe("k");
    expect(press(" ", { shiftKey: true })).toBe("");
  });
  it("other keys, and an event without a key, are left alone", () => {
    for (const key of ["Tab", "Escape", "ArrowDown", "Enter", "Dead", "F5", "", undefined]) expect(press(key as string, { code: "KeyK" })).toBe("");
  });
});

describe("the list of keys", () => {
  const named = (full: boolean) => keysOf(full).flatMap(({ keys }) => keys);
  it("a site without full songs has only those that make sense there", () => {
    expect(named(false)).toEqual(["/", "l", "f", "?"]);
    expect(keysOf(false).map(({ says }) => says).join()).not.toMatch(/full song|Up next/);
    expect(named(true)).toEqual(["/", "l", "f", "k", " ", "n", "p", "q", "?"]);
  });
  it("no key stands for two things, and each says what it does", () => {
    expect(new Set(named(true)).size).toBe(named(true).length);
    expect(new Set(keysOf(true).map(({ says }) => says)).size).toBe(keysOf(true).length);
  });
});
