// What stays on the visitor's device: when it is written, what several tabs do to each other, and that nothing strange gets in.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fileOf, restore } from "../src/copy.ts";
import { latest, type Mine, MOST, Own, readMine, rowsOf, type Saved, saved, tidy } from "../src/mine.ts";
import { renumber } from "../src/moved.ts";
import { factsOf } from "../src/words.ts";
import { ROW, small } from "./small.ts";

const KEY = "song-next-door";
const FIRST: Mine = { agreed: 0, keep: false, small: false, may: "", keys: true, likes: [], lately: [], lists: [] };
const song = (id: number, at = id): Saved => ({ id, title: `Song ${id}`, singer: `Singer ${id}`, at });
const songs = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => song(from + i));
const ids = (all: Saved[]) => all.map(({ id }) => id);

/** What the browser keeps, for all tabs together */
let kept: Map<string, string>;
/** forbidden: every call fails. full: only writing does. slow: how many letters there is room for */
let store: { forbidden: boolean; room: number };
interface Tab { own: Own; told: number; hear: (() => void)[] }
let tabs: Tab[];
/** The tab that writes: the browser tells all others */
let writing: Tab | undefined;

beforeEach(() => {
  [kept, store, tabs, writing] = [new Map(), { forbidden: false, room: Infinity }, [], undefined];
  const may = () => { if (store.forbidden) throw new DOMException("no", "SecurityError"); };
  const change = (what: () => void) => {
    const before = kept.get(KEY);
    what();
    if (kept.get(KEY) !== before) for (const tab of tabs) if (tab !== writing) late.push(...tab.hear.slice(0, 1));
  };
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => { may(); return kept.get(key) ?? null; },
    setItem: (key: string, text: string) => {
      may();
      if (text.length > store.room) throw new DOMException("full", "QuotaExceededError");
      change(() => kept.set(key, text));
    },
    removeItem: (key: string) => { may(); change(() => kept.delete(key)); },
  });
});
afterEach(() => vi.unstubAllGlobals());

/** What the browser has still to tell: it comes a moment after the change */
let late: (() => void)[] = [];
function tellAll() {
  for (let i = 0; late.length; i++) {
    expect(i, "the tabs never stop telling each other").toBeLessThan(20);
    const now = late;
    late = [];
    for (const hear of now) {
      writing = tabs.find((tab) => tab.hear.includes(hear));
      hear();
    }
  }
  writing = undefined;
}

/** Opens the site in a new tab. */
function open(): Tab {
  const tab: Tab = { own: undefined as unknown as Own, told: 0, hear: [] };
  vi.stubGlobal("addEventListener", (what: string, hear: () => void) => { expect(["storage", "pageshow"]).toContain(what); tab.hear.push(hear); });
  tab.own = new Own(() => { tab.told++; });
  tabs.push(tab);
  return tab;
}
/** Something happens in this tab, and a moment later the others know. */
function on(tab: Tab, what: (own: Own) => void) {
  writing = tab;
  what(tab.own);
  tellAll();
}
const close = (tab: Tab) => { tabs = tabs.filter((other) => other !== tab); };
const record = () => (kept.has(KEY) ? JSON.parse(kept.get(KEY)!) : null);

describe("the question", () => {
  it("comes with the first thing worth keeping. Until the answer nothing is written, and everything works", () => {
    for (const thing of [(own: Own) => own.like(song(1)), (own: Own) => own.make("Party"), (own: Own) => own.setKeys(false), (own: Own) => restore(own, JSON.stringify({ [KEY]: 1, likes: [song(3)] }))]) {
      const tab = open();
      expect([tab.own.asks, tab.own.stored, tab.own.mine]).toEqual([false, false, FIRST]);
      on(tab, thing);
      expect([tab.own.asks, tab.own.stored, tab.own.mine.may, kept.size]).toEqual([true, false, "", 0]);
      expect(tab.own.mine).not.toEqual(FIRST);
    }
  });

  it("does not come because a song was opened or heard, but a yes keeps those songs too", () => {
    const tab = open();
    on(tab, (own) => own.heard(song(5)));
    expect([tab.own.asks, ids(tab.own.mine.lately), kept.size]).toEqual([false, [5], 0]);
    on(tab, (own) => own.like(song(6)));
    on(tab, (own) => own.answer(true));
    expect([ids(record().lately), ids(record().likes)]).toEqual([[5], [6]]);
  });

  it("a yes keeps everything that is there, and later visits find it without being asked", () => {
    const tab = open();
    on(tab, (own) => own.like(song(1)));
    on(tab, (own) => own.like(song(2)));
    on(tab, (own) => own.answer(true));
    expect([tab.own.asks, tab.own.stored, tab.own.refused]).toEqual([false, true, false]);
    expect([...kept.keys()]).toEqual([KEY]);
    close(tab);
    const later = open();
    expect(later.own.mine).toEqual({ ...FIRST, may: "yes", likes: [song(2), song(1)] });
    on(later, (own) => own.like(song(3)));
    on(later, (own) => own.unlike(1));
    expect([later.own.asks, later.own.stored]).toEqual([false, true]);
    expect(ids(open().own.mine.likes)).toEqual([3, 2]);
  });

  it("a no keeps nothing, not even the no, and is not asked again until the page is opened anew", () => {
    const tab = open();
    on(tab, (own) => own.like(song(1)));
    on(tab, (own) => own.answer(false));
    on(tab, (own) => own.like(song(2)));
    on(tab, (own) => own.make("Party", [song(9)]));
    expect([tab.own.asks, tab.own.stored, kept.size, ids(tab.own.mine.likes), tab.own.mine.lists.length]).toEqual([false, false, 0, [2, 1], 1]);
    const later = open();
    expect(later.own.mine).toEqual(FIRST);
    on(later, (own) => own.like(song(3)));
    expect(later.own.asks).toBe(true);
  });

  it("a yes also counts after a no, and then keeps what has come together", () => {
    const tab = open();
    on(tab, (own) => own.like(song(1)));
    on(tab, (own) => own.answer(false));
    on(tab, (own) => own.like(song(2)));
    on(tab, (own) => own.unlike(1));
    on(tab, (own) => own.answer(true));
    expect([tab.own.stored, ids(record().likes)]).toEqual([true, [2]]);
    on(tab, (own) => own.answer(false)); // there is no way back but "Delete everything"
    expect([tab.own.mine.may, tab.own.stored]).toEqual(["yes", true]);
  });
});

describe("the settings of the player", () => {
  it("are kept without the question, as they always were", () => {
    const tab = open();
    on(tab, (own) => own.set({ agreed: 1, keep: true }));
    on(tab, (own) => own.set({ small: true }));
    expect([...kept]).toEqual([[KEY, '{"agreed":1,"keep":true,"small":true}']]);
    expect(open().own.mine).toEqual({ ...FIRST, agreed: 1, keep: true, small: true });
  });

  it("bring nothing else into the record, neither before the answer nor after a no", () => {
    const tab = open();
    on(tab, (own) => own.like(song(1)));
    on(tab, (own) => own.set({ small: true }));
    expect(record()).toEqual({ agreed: 0, keep: false, small: true });
    on(tab, (own) => own.answer(false));
    on(tab, (own) => own.set({ keep: true }));
    expect(record()).toEqual({ agreed: 0, keep: true, small: true });
    expect(ids(tab.own.mine.likes)).toEqual([1]);
  });

  it("an old record with nothing but them is taken over, and grows with a yes", () => {
    kept.set(KEY, '{"agreed":1,"keep":true,"small":false}');
    const tab = open();
    expect(tab.own.mine).toEqual({ ...FIRST, agreed: 1, keep: true });
    on(tab, (own) => own.like(song(1)));
    expect([tab.own.asks, record()]).toEqual([true, { agreed: 1, keep: true, small: false }]);
    on(tab, (own) => own.answer(true));
    expect(record()).toEqual({ ...FIRST, agreed: 1, keep: true, may: "yes", likes: [song(1)] });
  });
});

describe("several tabs", () => {
  /** Two tabs of a visitor who has said yes, with the songs 1 and 2 liked */
  function two(): [Tab, Tab] {
    kept.set(KEY, JSON.stringify({ ...FIRST, may: "yes", likes: [song(2), song(1)] }));
    return [open(), open()];
  }

  it("each change is added to what the others did, also before they were told", () => {
    const [a, b] = two();
    writing = a;
    a.own.like(song(3));
    writing = b;
    b.own.like(song(4)); // the browser has not told it yet
    b.own.unlike(1);
    const list = b.own.make("Party", [song(7)]);
    writing = a;
    a.own.addTo(list, song(8));
    tellAll();
    for (const { own } of [a, b, open()]) {
      expect(ids(own.mine.likes)).toEqual([4, 3, 2]);
      expect(own.mine.lists.map(({ name, songs }) => [name, ids(songs)])).toEqual([["Party", [7, 8]]]);
      expect(own.stored).toBe(true);
    }
  });

  it("draw anew when another one has changed something, and only then", () => {
    const [a, b] = two();
    on(a, (own) => own.like(song(3)));
    expect([a.told, b.told, ids(b.own.mine.likes)]).toEqual([1, 1, [3, 2, 1]]);
    on(a, (own) => own.like(song(3)));
    on(a, (own) => own.unlike(77));
    on(a, (own) => own.rename(5, "No such list"));
    expect([a.told, b.told]).toEqual([1, 1]);
    b.hear.forEach((hear) => hear()); // the browser shows it again, and nothing has happened
    expect(b.told).toBe(1);
  });

  it("a page that the browser had put aside looks again when it is shown", () => {
    const [a, b] = two();
    writing = a;
    a.own.like(song(3));
    late = []; // nobody tells a page that is put aside
    expect(ids(b.own.mine.likes)).toEqual([2, 1]);
    b.hear[1]!();
    expect(ids(b.own.mine.likes)).toEqual([3, 2, 1]);
  });

  it("what was deleted in one does not come back from another", () => {
    const [a, b] = two();
    on(b, (own) => own.set({ small: true }));
    on(a, (own) => own.forget());
    for (const { own } of [a, b]) expect([own.mine, own.stored]).toEqual([FIRST, false]);
    on(b, (own) => own.like(song(5)));
    expect([kept.size, b.own.asks, ids(b.own.mine.likes)]).toEqual([0, true, [5]]);
    // The same if the other tab has not been told yet.
    on(b, (own) => own.answer(true));
    writing = a;
    a.own.forget();
    writing = b;
    b.own.like(song(6));
    expect([kept.size, ids(b.own.mine.likes)]).toEqual([0, [6]]);
  });

  it("a yes in one answers the question of the other, and both keep all", () => {
    const [a, b] = [open(), open()];
    on(a, (own) => own.like(song(1)));
    on(b, (own) => own.like(song(2)));
    const list = b.own.make("Party", [song(9)]);
    expect([a.own.asks, b.own.asks, kept.size]).toEqual([true, true, 0]);
    on(a, (own) => own.answer(true));
    for (const { own } of [a, b, open()]) {
      expect([own.asks, own.stored, ids(own.mine.likes), own.mine.lists.map(({ id }) => id)]).toEqual([false, true, [2, 1], [list]]);
    }
  });

  it("one that has said no keeps to itself, and takes nothing out of the record", () => {
    const [a, b] = [open(), open()];
    on(b, (own) => own.like(song(2)));
    on(b, (own) => own.answer(false));
    on(a, (own) => own.like(song(1)));
    on(a, (own) => own.answer(true));
    on(b, (own) => own.like(song(3)));
    on(b, (own) => own.set({ keep: true }));
    expect([ids(b.own.mine.likes), b.own.stored]).toEqual([[3, 2], false]);
    expect(record()).toEqual({ ...FIRST, may: "yes", keep: true, likes: [song(1)] });
    expect([ids(a.own.mine.likes), a.own.mine.keep]).toEqual([[1], true]);
    on(b, (own) => own.answer(true));
    for (const { own } of [a, b]) expect([ids(own.mine.likes), own.stored]).toEqual([[3, 2, 1], true]);
  });

  it("a yes after a no keeps what came since, also if everything was deleted elsewhere meanwhile", () => {
    const [a, b] = two();
    const c = open();
    on(c, (own) => own.forget());
    on(b, (own) => own.like(song(5)));
    on(b, (own) => own.answer(false));
    on(a, (own) => own.like(song(6)));
    on(a, (own) => own.answer(true));
    writing = a;
    a.own.forget(); // b does not know it yet
    writing = b;
    b.own.answer(true);
    tellAll();
    expect([ids(record().likes), b.own.stored]).toEqual([[5], true]);
  });
});

describe("a browser that does not let us", () => {
  it("everything works until the page is closed, and the page says so once", () => {
    store.forbidden = true;
    const tab = open();
    expect([tab.own.mine, tab.own.refused, tab.own.asks]).toEqual([FIRST, true, false]);
    on(tab, (own) => own.set({ agreed: 1, keep: true }));
    expect([tab.own.mine.agreed, tab.own.asks]).toEqual([1, false]);
    on(tab, (own) => own.like(song(1)));
    expect([tab.own.asks, tab.own.refused]).toEqual([true, true]);
    on(tab, (own) => own.answer(false));
    on(tab, (own) => own.like(song(2)));
    on(tab, (own) => own.make("Party"));
    expect([tab.own.asks, tab.own.stored, ids(tab.own.mine.likes), tab.own.mine.lists.length]).toEqual([false, false, [2, 1], 1]);
    on(tab, (own) => own.answer(true)); // the visitor wants it all the same
    expect([tab.own.asks, tab.own.refused, tab.own.stored]).toEqual([true, true, false]);
    on(tab, (own) => own.answer(false));
    expect(tab.own.asks).toBe(false);
    on(tab, (own) => own.forget());
    expect([tab.own.mine, tab.own.refused]).toEqual([FIRST, true]);
  });

  it("the same where there is no store at all", () => {
    vi.stubGlobal("localStorage", null);
    const tab = open();
    on(tab, (own) => own.like(song(1)));
    on(tab, (own) => own.answer(true));
    expect([ids(tab.own.mine.likes), tab.own.stored, tab.own.refused, tab.own.asks]).toEqual([[1], false, true, true]);
    on(tab, (own) => own.forget());
    expect(tab.own.mine).toEqual(FIRST);
  });

  it("reads, but does not write: a yes that does not work is told", () => {
    store.room = 0;
    const tab = open();
    on(tab, (own) => own.like(song(1)));
    expect([tab.own.asks, tab.own.refused]).toEqual([true, false]);
    on(tab, (own) => own.answer(true));
    expect([tab.own.asks, tab.own.refused, tab.own.stored, kept.size]).toEqual([true, true, false, 0]);
    on(tab, (own) => own.answer(false)); // "OK"
    on(tab, (own) => own.like(song(2)));
    expect([tab.own.asks, ids(tab.own.mine.likes)]).toEqual([false, [2, 1]]);
  });

  it("full: what is new waits, and is written as soon as there is room", () => {
    kept.set(KEY, JSON.stringify({ ...FIRST, may: "yes", likes: [song(1)] }));
    const [tab, other] = [open(), open()];
    const list = tab.own.make("Party", songs(100, 200));
    tellAll();
    store.room = kept.get(KEY)!.length;
    on(tab, (own) => own.like(song(2)));
    expect([tab.own.asks, tab.own.refused, tab.own.stored, ids(tab.own.mine.likes), ids(record().likes)]).toEqual([true, true, false, [2, 1], [1]]);
    on(tab, (own) => own.answer(false));
    on(tab, (own) => own.like(song(3)));
    expect([tab.own.asks, ids(tab.own.mine.likes)]).toEqual([false, [3, 2, 1]]);
    // Another tab makes room. What waits here comes on top of what it did.
    on(other, (own) => own.drop(list));
    for (const { own } of [tab, other]) expect([own.stored, own.refused, ids(own.mine.likes), own.mine.lists]).toEqual([true, false, [3, 2, 1], []]);
  });
});

describe("likes and songs lately played", () => {
  it("newest first, each once, and one that is put back stands where it stood", () => {
    const { own } = open();
    for (const { id } of songs(1, 5)) { own.like(song(id)); own.heard(song(id)); }
    own.like(song(2, 99)); // liked already: it stays where it is
    expect(own.mine.likes).toEqual([5, 4, 3, 2, 1].map((id) => song(id)));
    own.unlike(3);
    own.unheard(4);
    expect([own.liked(3), own.liked(4), ids(own.mine.likes), ids(own.mine.lately)]).toEqual([false, true, [5, 4, 2, 1], [5, 3, 2, 1]]);
    own.like(song(3));
    own.heard(song(4));
    expect([ids(own.mine.likes), ids(own.mine.lately)]).toEqual([[5, 4, 3, 2, 1], [5, 4, 3, 2, 1]]);
    own.heard(song(2, 50)); // heard again
    own.heard(song(2, 6)); // an older time says nothing new
    expect(own.mine.lately[0]).toEqual(song(2, 50));
    expect(ids(own.mine.lately)).toEqual([2, 5, 4, 3, 1]);
  });

  it("the oldest go when there are too many", () => {
    const { own } = open();
    for (const s of songs(1, MOST.lately + 3)) own.heard(s);
    expect([own.mine.lately.length, own.mine.lately[0]!.id, own.mine.lately.at(-1)!.id]).toEqual([200, 203, 4]);
    restore(own, JSON.stringify({ [KEY]: 1, likes: songs(1, MOST.likes) }));
    own.like(song(5000));
    expect([own.mine.likes.length, own.mine.likes[0]!.id, own.liked(1), own.liked(2)]).toEqual([2000, 5000, false, true]);
  });
});

describe("lists", () => {
  it("are made, named, filled, sorted and deleted", () => {
    const { own } = open();
    const [party, rain] = [own.make("Party"), own.make("  Rain\n songs ", [song(1), song(2), song(2)])];
    expect(party).not.toBe(rain);
    for (const id of [party, rain]) expect(String(id)).toMatch(/^[1-9]\d{0,8}$/); // as in the address of the list
    const list = (id: number) => own.mine.lists.find((l) => l.id === id);
    expect(own.mine.lists.map(({ name, songs }) => [name, ids(songs)])).toEqual([["Party", []], ["Rain  songs", [1, 2]]]);
    for (const id of [3, 4, 5, 4]) own.addTo(rain, song(id));
    expect(ids(list(rain)!.songs)).toEqual([1, 2, 3, 4, 5]);
    const moved = (from: number, to: number) => { own.move(rain, from, to); return ids(list(rain)!.songs); };
    expect(moved(0, 2)).toEqual([2, 3, 1, 4, 5]);
    expect(moved(4, 0)).toEqual([5, 2, 3, 1, 4]);
    expect(moved(1, 99)).toEqual([5, 3, 1, 4, 2]);
    expect(moved(4, -1)).toEqual([2, 5, 3, 1, 4]);
    expect(moved(3, 3)).toEqual([2, 5, 3, 1, 4]);
    expect(moved(9, 0)).toEqual([2, 5, 3, 1, 4]);
    own.takeOut(rain, 3);
    own.takeOut(rain, 77);
    own.rename(rain, "Monsoon");
    own.rename(rain, " \n");
    expect([list(rain)!.name, ids(list(rain)!.songs), ids(list(party)!.songs)]).toEqual(["Monsoon", [2, 5, 1, 4], []]);
    own.drop(rain);
    own.drop(rain);
    own.addTo(rain, song(1));
    expect(own.mine.lists.map(({ id }) => id)).toEqual([party]);
  });

  it("move the song that the visitor sees, also if another tab has just changed the list", () => {
    kept.set(KEY, JSON.stringify({ ...FIRST, may: "yes", lists: [{ id: 7, name: "Party", made: 1, songs: songs(1, 5) }] }));
    const [a, b] = [open(), open()];
    writing = a;
    a.own.takeOut(7, 1);
    writing = b;
    b.own.move(7, 2, 0); // the third song that stands there is still number 3
    tellAll();
    for (const { own } of [a, b]) expect(ids(own.mine.lists[0]!.songs)).toEqual([3, 2, 4, 5]);
  });

  it("have limits, and a list never loses a song because of them", () => {
    const { own } = open();
    const long = own.make("x".repeat(500), songs(1, MOST.songs + 1));
    own.addTo(long, song(9000));
    expect([own.mine.lists[0]!.name.length, own.mine.lists[0]!.songs.length, own.mine.lists[0]!.songs.at(-1)!.id]).toEqual([80, 500, 500]);
    for (let i = own.mine.lists.length; i < MOST.lists; i++) expect(own.make(`List ${i}`)).toBeGreaterThan(0);
    expect([own.make("One more"), own.mine.lists.length, own.mine.lists[0]!.id]).toEqual([0, 100, long]);
    expect(own.make("")).toBe(0);
    own.drop(long);
    expect(own.make("")).toBeGreaterThan(0);
    expect(own.mine.lists.at(-1)!.name).toBe("My list");
  });
});

describe("reading", () => {
  it("a broken or strange record is like a first visit, never an error", () => {
    for (const text of [null, "", "{", "null", "7", '"text"', "[]", '{"agreed":"1","keep":"yes","small":1}', '{"may":"no"}', '{"may":true}', '{"likes":[{"id":1,"title":"A"}]}']) expect(readMine(text), String(text)).toEqual(FIRST);
    expect(readMine('{"agreed":1,"keep":"yes"}')).toEqual({ ...FIRST, agreed: 1 });
  });

  it("every field is checked", () => {
    const strange = [null, undefined, 7, "text", [], {}, true, [[]], { id: 5 }, { id: 5, title: 5 }, { id: "5", title: "A" }, { id: 0, title: "A" }, { id: -5, title: "A" }, { id: 1.5, title: "A" }, { id: 1e12, title: "A" }, { id: 5, title: " \n\u0000" }, { id: null, title: "A" }];
    const fine = { id: 5, title: "A", singer: "B", at: 6 };
    const one = (x: unknown) => readMine(JSON.stringify({ may: "yes", likes: [x] })).likes[0];
    for (const x of strange) expect(one(x), JSON.stringify(x)).toBeUndefined();
    expect(one({ ...fine, more: "x", __proto__: { bad: 1 } })).toEqual(fine);
    for (const at of [-1, 1.5, "6", null, 9e15, "1e999"]) expect(one({ ...fine, at })).toEqual({ ...fine, at: 0 });
    for (const singer of [null, 7, {}, undefined]) expect(one({ ...fine, singer })).toEqual({ ...fine, singer: "" });
    expect(one({ ...fine, title: "é".repeat(999), singer: "🎵".repeat(999) })).toEqual({ ...fine, title: "é".repeat(200), singer: "🎵".repeat(200) });

    for (const list of [...strange.slice(0, 8), {}, { id: 0 }, { id: "7", name: "A" }, { id: 1e9, name: "A" }]) expect(readMine(JSON.stringify({ may: "yes", lists: [list] })).lists, JSON.stringify(list)).toEqual([]);
    expect(readMine(JSON.stringify({ may: "yes", lists: [{ id: 7 }, { id: 7, name: "Twice" }, { id: 8, name: "B".repeat(99), made: "x", songs: [...strange, fine, fine] }] })).lists)
      .toEqual([{ id: 7, name: "My list", made: 0, songs: [] }, { id: 8, name: "B".repeat(80), made: 0, songs: [fine] }]);

    const all = readMine(JSON.stringify({ may: "yes", keys: false, likes: [...strange, ...songs(1, 2100), song(1)], lately: songs(1, 300), lists: Array.from({ length: 120 }, (_, i) => ({ id: i + 1, name: "L", made: 5, songs: songs(1, 520) })) }));
    expect([all.keys, all.likes.length, all.lately.length, all.lists.length, ...new Set(all.lists.map((l) => l.songs.length))]).toEqual([false, 2000, 200, 100, 500]);
    for (const keys of [undefined, null, 0, "no"]) expect(readMine(JSON.stringify({ may: "yes", keys })).keys).toBe(true);
    for (const x of [{}, "text", 7, null]) expect(readMine(JSON.stringify({ may: "yes", likes: x, lately: x, lists: x }))).toEqual({ ...FIRST, may: "yes" });
  });

  it("text from outside is one line that cannot turn round what stands beside it", () => {
    expect(tidy("  A\u202eB\nC\tD\u2066E\u2028F\u0007 ", 80)).toBe("A B C D E F");
    expect(tidy("ab\ud83d", 80)).toBe("ab"); // half a letter, which no address can hold
    expect(() => encodeURIComponent(tidy("\udc00x\ud800y".repeat(300), 200))).not.toThrow();
    expect(tidy("a".repeat(79) + " b", 80)).toBe("a".repeat(79));
    // Letters that are joined by signs of their own, as in Malayalam, and a family of four stay as they are.
    for (const text of ["തുമ്പി", "ന്‍", "क्‍ष", "👨‍👩‍👧‍👦", "<b>&amp;</b>"]) expect(tidy(text, 80)).toBe(text);
    for (const x of [null, undefined, 7, {}, ["a"]]) expect(tidy(x, 80)).toBe("");
  });

  it("what comes in by a call is checked as well", () => {
    const { own } = open();
    for (const x of [null, undefined, {}, { id: 5 }, { id: NaN, title: "A" }] as unknown as Saved[]) { own.like(x); own.heard(x); own.addTo(1, x); }
    expect([own.mine, own.asks]).toEqual([FIRST, false]);
    own.like({ id: 5, title: "A\n", singer: undefined, at: NaN, more: 1 } as unknown as Saved);
    expect(own.mine.likes).toEqual([{ id: 5, title: "A", singer: "", at: 0 }]);
  });
});

describe("the file for a new phone", () => {
  /** A phone with songs 1 to 4 liked, 3 to 6 lately played, and two lists */
  function full(): Own {
    const { own } = open();
    for (const s of songs(1, 4)) own.like(s);
    for (const s of songs(3, 6)) own.heard(s);
    own.make("Party", songs(10, 12));
    own.make("<img src=x onerror=alert(1)>", [song(1), song(20)]);
    own.set({ agreed: 1, keep: true, small: true });
    own.setKeys(false);
    return own;
  }

  it("brings everything to a new phone, but not the settings", () => {
    const own = full();
    const text = fileOf(own);
    const { likes, lately, lists } = own.mine;
    expect(JSON.parse(text)).toMatchObject({ [KEY]: 1, likes, lately, lists });
    for (const word of ["agreed", "keep", "small", "may", "keys"]) expect(text).not.toContain(`"${word}"`);
    kept.clear();
    const tab = open();
    expect(restore(tab.own, text)).toEqual({ songs: 10, lists: 2 });
    expect(tab.own.mine).toEqual({ ...FIRST, likes, lately, lists });
    expect([tab.own.asks, kept.size]).toEqual([true, 0]);
    tab.own.answer(true);
    expect(open().own.mine).toEqual({ ...FIRST, may: "yes", likes, lately, lists });
  });

  it("only adds: nothing that is there goes, and the second time there is nothing new", () => {
    const text = fileOf(full());
    kept.clear();
    const tab = open();
    const { own } = tab;
    own.like(song(2, 99));
    own.like(song(30));
    const mine = own.make("Mine", [song(1)]);
    expect(restore(own, text)).toEqual({ songs: 9, lists: 2 }); // of the ten in the file song 2 is liked here already, and in no other place of it
    expect(ids(own.mine.likes)).toEqual([2, 30, 4, 3, 1]);
    expect(own.mine.likes[0]).toEqual(song(2, 99));
    expect(own.mine.lists.map(({ name }) => name)).toEqual(["Mine", "Party", "<img src=x onerror=alert(1)>"]);
    // A list that lost a song since then gets it back, and keeps its new name.
    const party = own.mine.lists[1]!.id;
    own.takeOut(party, 11);
    own.addTo(party, song(40));
    own.rename(party, "Dance");
    const told = tab.told;
    expect(restore(own, text)).toEqual({ songs: 1, lists: 0 });
    expect([own.mine.lists[1]!.name, ids(own.mine.lists[1]!.songs)]).toEqual(["Dance", [10, 12, 40, 11]]);
    expect(tab.told).toBe(told + 1);
    const before = own.mine;
    expect(restore(own, text)).toEqual({ songs: 0, lists: 0 });
    expect([own.mine === before, tab.told, own.mine.lists[0]!.id]).toEqual([true, told + 1, mine]);
  });

  it("a file without anything new does not bring the question", () => {
    const { own } = open();
    expect(restore(own, fileOf(open().own))).toEqual({ songs: 0, lists: 0 });
    expect(own.asks).toBe(false);
  });

  it("adds no more than there is room for", () => {
    const { own } = open();
    restore(own, JSON.stringify({ [KEY]: 1, likes: songs(1, 1999), lately: songs(1, 199), lists: Array.from({ length: 99 }, (_, i) => ({ id: i + 1, name: "L", made: 1, songs: i ? [] : songs(1, 499) })) }));
    const more = songs(5001, 5010);
    expect(restore(own, JSON.stringify({ [KEY]: 1, likes: more, lately: more, lists: [{ id: 1, songs: more }, { id: 500, songs: [] }, { id: 501, songs: [] }] }))).toEqual({ songs: 1, lists: 1 });
    const { likes, lately, lists } = own.mine;
    expect([likes.length, lately.length, lists.length, lists[0]!.songs.length]).toEqual([2000, 200, 100, 500]);
    expect([own.liked(1), own.liked(5001), own.liked(5002), lately.at(-1)!.id, lists.at(-1)!.id]).toEqual([true, true, false, 1, 500]);
  });

  it("any other file changes nothing", () => {
    const own = full();
    const before = own.mine;
    const picture = String.fromCharCode(...Array.from({ length: 500 }, (_, i) => (i * 7919) % 256));
    const ours = fileOf(own);
    const strange = ["", " ", "{", "null", "true", "7", '"song-next-door"', "[]", "{}", "[1,2,3]", "a,b\n1,2", "<!doctype html><p>Song Next Door</p>", picture, ours.slice(0, -5), `${ours}x`,
      '{"likes":[{"id":1,"title":"A"}]}', // no name of ours in it
      '{"song-next-door":2,"likes":[{"id":77,"title":"A"}]}', // from a later version of this site
      '{"song-next-door":"1","likes":[{"id":77,"title":"A"}]}', '{"song-next-door":null}', `[${ours}]`,
      JSON.stringify(own.mine), // the record itself is not a file
      `{"song-next-door":1,"likes":[{"id":77,"title":"A"}],"x":"${"x".repeat(MOST.file)}"}`, // far too large
      "[".repeat(100_000)];
    for (const text of strange) expect(restore(own, text), text.slice(0, 60)).toBeNull();
    expect(own.mine).toBe(before);
  });

  it("one of ours that somebody has changed brings only what makes sense", () => {
    const { own } = open();
    for (const text of ['{"song-next-door":1}', '{"song-next-door":1,"likes":7,"lately":{},"lists":"x"}', '{"song-next-door":1,"likes":[null,{"id":"x"}],"lists":[7,{"name":"No number"}]}']) expect(restore(own, text), text).toEqual({ songs: 0, lists: 0 });
    const file = { [KEY]: 1, agreed: 1, may: "yes", keys: false, keep: true, likes: [{ id: 5, title: `A${"x".repeat(5000)}\u202e`, singer: ["B"], at: "now", page: "https://bad.example" }], lists: [{ id: 6, name: "\u0000", songs: [{ id: 7, title: "C" }, 8] }] };
    expect(restore(own, JSON.stringify(file))).toEqual({ songs: 2, lists: 1 });
    expect(own.mine).toEqual({ ...FIRST, likes: [{ id: 5, title: `A${"x".repeat(199)}`, singer: "", at: 0 }], lists: [{ id: 6, name: "My list", made: 0, songs: [{ id: 7, title: "C", singer: "", at: 0 }] }] });
  });
});

it("Delete everything leaves nothing, and the next like asks again", () => {
  const tab = open();
  on(tab, (own) => own.set({ agreed: 1, keep: true, small: true }));
  on(tab, (own) => { own.like(song(1)); own.make("Party"); own.heard(song(2)); own.setKeys(false); own.answer(true); });
  expect(kept.size).toBe(1);
  const { told } = tab;
  on(tab, (own) => own.forget());
  expect([kept.size, tab.own.mine, tab.own.stored, tab.own.asks, tab.told]).toEqual([0, FIRST, false, false, told + 1]);
  on(tab, (own) => own.like(song(3)));
  expect([tab.own.asks, kept.size]).toEqual([true, 0]);
  // Also what was never written, and the no.
  on(tab, (own) => own.answer(false));
  on(tab, (own) => own.forget());
  expect(tab.own.mine).toEqual(FIRST);
  on(tab, (own) => own.like(song(4)));
  expect(tab.own.asks).toBe(true);
});

it("the short cuts of the keyboard stay off after a yes, and are on again when everything is deleted", () => {
  const tab = open();
  on(tab, (own) => own.setKeys(true)); // they are on already
  expect([tab.own.asks, tab.told]).toEqual([false, 0]);
  on(tab, (own) => own.setKeys(false));
  expect([tab.own.asks, tab.own.mine.keys, kept.size]).toEqual([true, false, 0]);
  on(tab, (own) => own.answer(true));
  const other = open();
  expect(other.own.mine.keys).toBe(false);
  on(other, (own) => own.forget());
  expect(tab.own.mine.keys).toBe(true);
});

describe("the usual app for full songs", () => {
  it("lasts for the visit without a question, is written with a yes, and can be taken back", () => {
    const tab = open();
    on(tab, (own) => own.setUsual("Spotify"));
    expect([tab.own.mine.usual, tab.own.asks, tab.told, kept.size]).toEqual(["Spotify", false, 1, 0]);
    on(tab, (own) => own.setUsual("Spotify"));
    expect(tab.told).toBe(1);
    on(tab, (own) => own.like(song(1)));
    on(tab, (own) => own.answer(true));
    expect([record().usual, open().own.mine.usual]).toEqual(["Spotify", "Spotify"]);
    on(tab, (own) => own.setUsual("JioSaavn"));
    expect(tabs.map(({ own }) => own.mine.usual)).toEqual(["JioSaavn", "JioSaavn"]);
    on(tab, (own) => own.setUsual(""));
    expect(tabs.map(({ own }) => "usual" in own.mine)).toEqual([false, false]);
    expect(record()).not.toHaveProperty("usual");
  });

  it("after a no it still counts until the page is closed, and nothing of it is written, also not with the player's settings", () => {
    const tab = open();
    on(tab, (own) => { own.like(song(1)); own.answer(false); own.setUsual("Spotify"); });
    on(tab, (own) => own.set({ agreed: 1 }));
    expect(tab.own.mine.usual).toBe("Spotify");
    expect(kept.get(KEY)).not.toContain("Spotify");
    expect(open().own.mine.usual).toBeUndefined();
  });

  it("goes with Delete everything, in all tabs", () => {
    const tab = open();
    on(tab, (own) => { own.setUsual("Spotify"); own.answer(true); });
    const other = open();
    expect(other.own.mine.usual).toBe("Spotify");
    on(other, (own) => own.forget());
    expect([tab.own.mine, other.own.mine, kept.size]).toEqual([FIRST, FIRST, 0]);
  });

  it("comes along in the file, but never takes the place of a choice that is there", () => {
    const old = open();
    on(old, (own) => { own.like(song(1)); own.setUsual("Spotify"); });
    const text = fileOf(old.own);
    expect(fileOf(open().own)).not.toContain("usual");
    const { own } = open();
    expect(restore(own, text)).toEqual({ songs: 1, lists: 0, usual: "Spotify" });
    expect(own.mine.usual).toBe("Spotify");
    own.setUsual("JioSaavn");
    expect(restore(own, text)).toEqual({ songs: 0, lists: 0 });
    expect(own.mine.usual).toBe("JioSaavn");
  });

  it("anything strange in the record or the file is no choice, or a short plain text", () => {
    for (const usual of [7, null, {}, ["Spotify"], "", " \n "]) {
      expect(readMine(JSON.stringify({ may: "yes", usual }))).toEqual({ ...FIRST, may: "yes" });
      expect(restore(open().own, JSON.stringify({ [KEY]: 1, usual }))).toEqual({ songs: 0, lists: 0 });
    }
    expect(readMine(JSON.stringify({ may: "yes", usual: `Spot\u202e${"x".repeat(500)}` })).usual).toHaveLength(MOST.name);
    expect(readMine(JSON.stringify({ usual: "Spotify" }))).toEqual(FIRST); // without a yes nobody has written this
  });
});

it("a song is kept with its title and main singer, and found again as long as we have it", async () => {
  const lib = await small();
  vi.useFakeTimers({ now: 1234 });
  const [duet, lonely] = [ROW.duet, ROW.lonely].map((row) => saved({ id: lib.shop.song(row).id, facts: factsOf(lib, row) }));
  vi.useRealTimers();
  expect([duet, lonely]).toEqual([{ id: 1004, title: "Duet", singer: "Bela", at: 1234 }, { id: 1006, title: "Lonely Song", singer: "", at: 1234 }]);
  expect(rowsOf(lib, [lonely!, song(424242), duet!])).toEqual([ROW.lonely, ROW.duet]);
});

it("a song from the chart of a language keeps that language, and no other word is taken for one", async () => {
  const lib = await small();
  const facts = factsOf(lib, ROW.first);
  expect(saved({ id: 7, facts, chart: "kn" }).chart).toBe("kn");
  expect("chart" in saved({ id: 7, facts })).toBe(false);
  const read = (chart: unknown) => readMine(JSON.stringify({ may: "yes", likes: [{ ...song(7), chart }] })).likes[0];
  expect(read("kn")).toEqual({ ...song(7), chart: "kn" });
  for (const chart of ["xx", "", 5, null, ["kn"], "kn&song=1"]) expect(read(chart)).toEqual(song(7));
});

describe("a song that had a wrong number", () => {
  // 11 is 1 now, and 12 is 2
  const MOVED = new Map([[11, 1], [12, 2]]);
  const left = { queue: { at: Date.now(), place: 1, repeat: "off", lists: [], songs: [{ ...song(4), list: -1 }, { ...song(11), list: -1 }] }, visit: { at: Date.now(), quiet: false, songs: [song(12), song(3)] } };

  it("keeps its likes, its places in lists and in the queue, and the device gets the new number with the next change", () => {
    kept.set(KEY, JSON.stringify({ may: "yes", likes: [song(11, 9), song(3, 2)], lately: [song(12, 5)], lists: [{ id: 5, name: "Party", made: 1, songs: [song(3), song(11), song(4)] }], going: left }));
    const tab = open();
    tab.own.know(renumber(MOVED));
    const { likes, lately, lists, going } = tab.own.mine;
    expect([ids(likes), ids(lately), ids(lists[0]!.songs), tab.own.liked(1), tab.own.liked(11)]).toEqual([[1, 3], [2], [3, 1, 4], true, false]);
    expect([going?.queue?.songs.map(({ id }) => id), going?.queue?.place, going?.visit?.songs.map(({ id }) => id)]).toEqual([[4, 1], 1, [2, 3]]);
    expect(ids(record().likes)).toEqual([11, 3]); // reading alone writes nothing
    on(tab, (own) => own.like(song(7, 20)));
    expect([ids(record().likes), ids(record().lists[0].songs)]).toEqual([[7, 1, 3], [3, 1, 4]]);
    on(tab, (own) => own.unlike(1));
    expect(ids(open().own.mine.likes)).toEqual([7, 3]);
  });

  it("stands once if both numbers were there, at the first of its places", () => {
    kept.set(KEY, JSON.stringify({ may: "yes", likes: [song(1, 9), song(3, 5), song(11, 2)], lists: [{ id: 5, name: "Party", made: 1, songs: [song(11), song(3), song(1)] }] }));
    const { own } = open();
    own.know(renumber(MOVED));
    expect([ids(own.mine.likes), own.mine.likes[0]!.at, ids(own.mine.lists[0]!.songs)]).toEqual([[1, 3], 9, [1, 3]]);
  });

  it("is found again when another tab writes the old number, and in a file from before", () => {
    const [tab, old] = [open(), open()];
    on(tab, (own) => own.like(song(3)));
    on(tab, (own) => own.answer(true));
    tab.own.know(renumber(MOVED));
    on(old, (own) => own.like(song(11, 50))); // a page that was opened before the change
    expect(ids(tab.own.mine.likes)).toEqual([1, 3]);
    expect(restore(tab.own, JSON.stringify({ [KEY]: 1, likes: [song(11), song(12)] }))).toEqual({ songs: 1, lists: 0 });
    expect(ids(tab.own.mine.likes)).toEqual([1, 2, 3]);
  });

  it("nothing is written before a yes", () => {
    const { own } = open();
    own.know(renumber(MOVED));
    expect([kept.size, own.asks]).toEqual([0, false]);
  });
});

describe("the history", () => {
  it("holds every song whose page was open, newest first and once, apart from lately, and nobody is asked because of it", () => {
    const tab = open();
    on(tab, (own) => { own.saw(song(1, 10)); own.saw(song(2, 20)); own.saw(song(1, 30)); });
    expect([ids(tab.own.mine.seen!), tab.own.mine.lately, tab.own.asks, kept.size]).toEqual([[1, 2], [], false, 0]);
    // The yes keeps what was open before it, too. A no keeps nothing.
    on(tab, (own) => own.like(song(3)));
    on(tab, (own) => own.answer(true));
    expect([ids(record().seen), record().lately]).toEqual([[1, 2], []]);
    expect(ids(open().own.mine.seen!)).toEqual([1, 2]);
    kept.clear();
    const other = open();
    on(other, (own) => { own.like(song(3)); own.answer(false); own.saw(song(4)); });
    expect(kept.size).toBe(0);
  });

  it("is the same in two tabs, has room for 200, and one song or all of it can go and come back", () => {
    kept.set(KEY, JSON.stringify({ may: "yes", likes: [song(9)] })); // a record from before there was a history
    const [a, b] = [open(), open()];
    expect(a.own.mine.seen).toBeUndefined();
    on(a, (own) => own.saw(song(1)));
    on(b, (own) => own.saw(song(2)));
    expect([ids(a.own.mine.seen!), ids(b.own.mine.seen!)]).toEqual([[2, 1], [2, 1]]);
    on(a, (own) => own.unsaw(2));
    expect(ids(b.own.mine.seen!)).toEqual([1]);
    on(b, (own) => own.saw(...songs(1, 230)));
    expect([a.own.mine.seen!.length, ids(a.own.mine.seen!).slice(0, 2)]).toEqual([MOST.seen, [230, 229]]);
    const all = a.own.mine.seen!;
    on(a, (own) => own.unsaw());
    expect([b.own.mine.seen, record().seen]).toEqual([undefined, undefined]);
    on(a, (own) => own.saw(...all));
    expect(b.own.mine.seen).toEqual(all);
    on(a, (own) => own.forget());
    expect([a.own.mine.seen, b.own.mine.seen, kept.size]).toEqual([undefined, undefined, 0]);
  });

  it("goes along in a copy, follows a corrected number, and stays in memory when the store is full", () => {
    kept.set(KEY, JSON.stringify({ may: "yes", seen: [song(11, 9), song(1, 5), song(12, 3), null, { id: "x" }] }));
    const tab = open();
    tab.own.know(renumber(new Map([[11, 1], [12, 2]])));
    expect(ids(tab.own.mine.seen!)).toEqual([1, 2]);
    const text = fileOf(tab.own);
    kept.clear();
    const other = open();
    expect(restore(other.own, text)).toEqual({ songs: 2, lists: 0 });
    expect(restore(other.own, text)).toEqual({ songs: 0, lists: 0 });
    expect(ids(other.own.mine.seen!)).toEqual([1, 2]);
    other.own.answer(true);
    store.room = 5;
    other.own.saw(song(7, 99));
    expect([ids(other.own.mine.seen!), other.own.refused]).toEqual([[7, 1, 2], true]);
  });

  it("stands in one row with the likes for the start page, newest first and each song once", () => {
    const { own } = open();
    own.like(song(1, 50));
    own.saw(song(2, 60), song(1, 20), song(3, 40));
    expect(ids(latest(own.mine, 6))).toEqual([2, 1, 3]);
    expect(ids(latest(own.mine, 2))).toEqual([2, 1]);
  });
});

it("after a yes the browser is asked once to keep the record for good, but not Firefox, which would show a question of its own", () => {
  const persist = vi.fn(() => Promise.resolve(false));
  vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36", storage: { persist } });
  const { own } = open();
  own.know((things) => things);
  own.like(song(1));
  expect(persist).not.toHaveBeenCalled();
  own.answer(true);
  own.know((things) => things);
  expect(persist).toHaveBeenCalledTimes(1);
  open().own.know((things) => things); // a later visit: a browser that said no may say yes now
  expect(persist).toHaveBeenCalledTimes(2);
  vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (X11; Linux x86_64; rv:145.0) Gecko/20100101 Firefox/145.0", storage: { persist } });
  open().own.know((things) => things);
  expect(persist).toHaveBeenCalledTimes(2);
});
