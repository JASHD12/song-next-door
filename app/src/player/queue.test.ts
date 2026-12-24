// Test 35, the order of the songs. A queue is written as text: "1 [2] 3" means that song 2 is on, after song 1 and before song 3.
import { describe, expect, it } from "@jest/globals";
import type { Key } from "../contracts.ts";
import { addToQueue, before, begin, coming, EMPTY, following, fromText, move, only, playNext, type Queue, shuffle, takeOut, toText } from "./queue.ts";

const key = (n: number | string) => `o:test00000${n}` as Key;
const name = (k: Key) => k.slice(-1);
const text = ({ songs, at }: Queue) => songs.map((entry, i) => (i === at ? `[${name(entry.key)}]` : name(entry.key))).join(" ");
/** The order of its list */
const list = (queue: Queue) => queue.list.map((entry) => name(entry.key)).join(" ");
const make = (written: string): Queue => {
  const words = written.split(" ");
  const on = words.findIndex((word) => word.startsWith("["));
  return { ...begin(words.map((word) => key(word.replace(/\W/g, ""))), undefined, false, () => 0), at: on };
};
/** Always takes the last song that is left */
const last = () => 0.999;
const sorted = (queue: Queue) => queue.songs.map((entry) => name(entry.key)).sort().join(" ");

describe("a new queue", () => {
  it("is the list in which the song was tapped, with that song on", () => {
    expect(text(begin([1, 2, 3, 4].map(key), key(3), false, last))).toBe("1 2 [3] 4");
    expect(text(begin([1, 2, 3].map(key), undefined, false, last))).toBe("[1] 2 3");
    expect(text(begin([1, 2, 3].map(key), key(9), false, last))).toBe("[1] 2 3");
  });

  it("while shuffle is on, it begins with the song that was tapped, and all the others follow mixed", () => {
    const queue = begin([1, 2, 3, 4].map(key), key(2), true, last);
    expect([text(queue), list(queue)]).toEqual(["[2] 4 3 1", "1 2 3 4"]);
    expect(text(begin([1, 2, 3, 4].map(key), undefined, true, last))).toBe("[4] 3 2 1");
  });
});

describe("shuffle", () => {
  it("mixes only what comes after the song that is on, and keeps each song once", () => {
    expect(text(shuffle(make("1 [2] 3 4 5"), true, last))).toBe("1 [2] 5 4 3");
    for (let i = 0; i < 50; i++) {
      const queue = shuffle(make("1 [2] 3 4 5 6 7 8"), true, Math.random);
      expect([sorted(queue), text(queue).slice(0, 5)]).toEqual(["1 2 3 4 5 6 7 8", "1 [2]"]);
    }
  });

  it("off, it goes back to the order of the list, from the song that is on", () => {
    const queue = shuffle(make("[1] 2 3 4 5"), true, last);
    expect(text(queue)).toBe("[1] 5 4 3 2");
    expect(text(shuffle({ ...queue, at: 2 }, false, last))).toBe("1 2 3 [4] 5");
  });

  it("twice the same changes nothing, and it can be switched on before the first song", () => {
    const queue = make("[1] 2 3");
    expect(shuffle(queue, false, last)).toBe(queue);
    expect(shuffle(EMPTY, true, last)).toEqual({ ...EMPTY, shuffled: true });
    expect(shuffle(shuffle(EMPTY, true, last), false, last)).toEqual(EMPTY);
  });
});

it("next and previous stop at the ends, or go around", () => {
  expect([following(make("[1] 2"), false), following(make("1 [2]"), false), following(make("1 [2]"), true), following(EMPTY, true)]).toEqual([1, null, 0, null]);
  expect([before(make("1 [2]"), false), before(make("[1] 2"), false), before(make("[1] 2 3"), true), before(EMPTY, true)]).toEqual([0, null, 2, null]);
});

describe("Play next and Add to queue", () => {
  it("put the song after the one that is on, or at the end", () => {
    expect(text(playNext(make("1 [2] 3"), key(7)))).toBe("1 [2] 7 3");
    expect(text(addToQueue(make("1 [2] 3"), key(7)))).toBe("1 [2] 3 7");
  });

  it("move a song that is still to come, and leave alone what was heard", () => {
    expect(text(playNext(make("1 [2] 3 4"), key(4)))).toBe("1 [2] 4 3");
    expect(text(addToQueue(make("1 [2] 3 4"), key(3)))).toBe("1 [2] 4 3");
    expect(text(playNext(make("1 [2] 3"), key(1)))).toBe("1 [2] 1 3");
    expect(text(addToQueue(make("1 [2] 3"), key(2)))).toBe("1 [2] 3 2");
  });

  it("keep their place when shuffle goes off", () => {
    const mixed = playNext(shuffle(make("1 [2] 3 4"), true, last), key(7));
    expect([text(mixed), list(mixed)]).toEqual(["1 [2] 7 4 3", "1 2 7 3 4"]);
    expect(text(shuffle(mixed, false, last))).toBe("1 [2] 7 3 4");
    // Song 1 stands there twice. The one that is on is the second
    const twice = { ...addToQueue(shuffle(make("1 [2]"), true, last), key(1)), at: 2 };
    expect(text(shuffle(twice, false, last))).toBe("1 2 [1]");
  });

  it("an empty queue has the song on afterwards", () => {
    expect([text(playNext(EMPTY, key(1))), text(addToQueue(EMPTY, key(1)))]).toEqual(["[1]", "[1]"]);
  });
});

it("a song can be taken out or moved. Places count from the next song", () => {
  const queue = make("1 [2] 3 4 5");
  expect([text(takeOut(queue, 0)), text(takeOut(queue, 2))]).toEqual(["1 [2] 4 5", "1 [2] 3 4"]);
  expect([text(move(queue, 0, 2)), text(move(queue, 2, 0))]).toEqual(["1 [2] 4 5 3", "1 [2] 5 3 4"]);
  for (const wrong of [-1, 3, 0.5, NaN]) expect([takeOut(queue, wrong), move(queue, wrong, 0), move(queue, 0, wrong)]).toEqual([queue, queue, queue]);
  expect(coming(queue).map((entry) => name(entry.key))).toEqual(["3", "4", "5"]);
  // An order made by hand is the order of the list. While the songs are mixed, it is not
  expect(list(move(queue, 0, 2))).toBe("1 2 4 5 3");
  const mixed = move(shuffle(queue, true, last), 0, 2);
  expect([text(mixed), list(mixed)]).toEqual(["1 [2] 4 3 5", "1 2 3 4 5"]);
});

it("songs that left the catalogue leave the queue", () => {
  const without = (...gone: number[]) => (k: Key) => !gone.map(key).includes(k);
  const queue = make("1 [2] 3 4");
  expect([[1], [2], [2, 3], [2, 3, 4], [1, 2, 3, 4]].map((gone) => text(only(queue, without(...gone))))).toEqual(["[2] 3 4", "1 [3] 4", "1 [4]", "[1]", ""]);
  expect(only(queue, without(9))).toBe(queue);
});

describe("the text that is kept", () => {
  it("brings back the queue, both orders, the place and the modes", () => {
    const queue = shuffle(make("1 [2] 3 4"), true, last);
    const back = fromText(toText({ queue, repeat: "all", seconds: 61.7 }));
    expect(back && [text(back.queue), list(back.queue), back.queue.shuffled, back.repeat, back.seconds]).toEqual(["1 [2] 4 3", "1 2 3 4", true, "all", 61]);
    expect(back && text(shuffle(back.queue, false, last))).toBe("1 [2] 3 4");
  });

  it("is checked: nothing strange gets in", () => {
    const good = { songs: [key(1), key(2)], at: 1, seconds: 5, list: [1, 0], shuffled: true, repeat: "none" };
    const read = (changes: object) => fromText(JSON.stringify({ ...good, ...changes }));
    expect(read({})).not.toBeNull();
    for (const wrong of [{ songs: ["a:1"] }, { songs: 5 }, { songs: [1] }, { songs: [] }, { at: 2 }, { at: -1 }, { at: 0.5 }, { at: "1" }]) expect(read(wrong)).toBeNull();
    for (const wrong of ["", "null", "[]", "{", "5"]) expect(fromText(wrong)).toBeNull();
    for (const wrong of [[0, 0], [0], [0, 7], "01", null]) {
      const back = read({ list: wrong });
      expect(back && [text(back.queue), list(back.queue), back.queue.shuffled]).toEqual(["1 [2]", "1 2", false]);
    }
    expect([read({ seconds: -3 })?.seconds, read({ seconds: "9" })?.seconds, read({ repeat: "loud" })?.repeat]).toEqual([0, 0, "none"]);
  });
});
