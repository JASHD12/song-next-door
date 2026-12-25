// Draws a QR code, by the rules of ISO/IEC 18004. Our own, because no other server may see what stands in it, and small, because it can only do
// what "Copy my songs to another device" needs: an address whose first part has any signs and whose second part only digits and capital letters.
// It uses the lowest level of repair: nobody spills coffee on a screen, and the squares stay larger.

/** For each version up to 25: so many signs of repair has each block, and so many blocks there are. From the tables of the standard, level L */
const REPAIR = [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26];
const BLOCKS = [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12];
/** The 45 signs that two and two take 11 bits. An address has no room for the blank and the percent sign */
const SIGNS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";

const sizeOf = (version: number) => 17 + 4 * version;
/** The middles of the small squares, along each side */
function middles(version: number): number[] {
  if (version === 1) return [];
  const count = Math.floor(version / 7) + 2;
  const step = 2 * Math.ceil((version * 4 + 4) / (count * 2 - 2));
  return [6, ...Array.from({ length: count - 1 }, (_, i) => sizeOf(version) - 7 - i * step).reverse()];
}
/** So many bytes fit in, those of repair included */
function bytesIn(version: number): number {
  const small = middles(version).length;
  const taken = 3 * 64 + 2 * 15 + 1 + (version > 1 ? 25 * (small * small - 3) + 2 * (sizeOf(version) - 16) - 10 * (small - 2) : 2 * (sizeOf(version) - 16)) + (version > 6 ? 36 : 0);
  return (sizeOf(version) ** 2 - taken) >> 3;
}
const dataIn = (version: number) => bytesIn(version) - REPAIR[version - 1]! * BLOCKS[version - 1]!;
/** So many bits the two parts take, before the ending */
const bitsOf = (head: number, tail: number, version: number) => 4 + (version < 10 ? 8 : 16) + 8 * head + 4 + (version < 10 ? 9 : 11) + 11 * (tail >> 1) + 6 * (tail % 2);

/** So many capital letters and digits fit behind `head`, in a code of this version. */
export function roomFor(head: string, version: number): number {
  const left = 8 * dataIn(version) - bitsOf(new TextEncoder().encode(head).length, 0, version);
  return Math.max(0, 2 * Math.floor(left / 11) + (left % 11 >= 6 ? 1 : 0));
}

// Reed and Solomon's repair counts in a field of 256 numbers, where adding is ^.
const POWERS: number[] = [];
for (let i = 0, x = 1; i < 255; i++, x = (x << 1) ^ (x > 127 ? 0x11d : 0)) POWERS.push(x);
const LOGS: number[] = [];
POWERS.forEach((x, i) => { LOGS[x] = i; });
const times = (a: number, b: number) => (a && b ? POWERS[(LOGS[a]! + LOGS[b]!) % 255]! : 0);

function repair(data: number[], count: number): number[] {
  let by = [1];
  for (let i = 0; i < count; i++) by = [...by, 0].map((x, k) => x ^ times(by[k - 1] ?? 0, POWERS[i]!));
  const left = Array<number>(count).fill(0);
  for (const byte of data) {
    const first = byte ^ left.shift()!;
    left.push(0);
    for (let k = 0; k < count; k++) left[k]! ^= times(by[k + 1]!, first);
  }
  return left;
}

/** All bytes in the order in which they are drawn: one of each block in turns, first the data, then the repair */
function bytesOf(head: string, tail: string, version: number): number[] {
  const bits: number[] = [];
  const put = (n: number, count: number) => { for (let i = count - 1; i >= 0; i--) bits.push((n >> i) & 1); };
  const text = new TextEncoder().encode(head);
  put(4, 4);
  put(text.length, version < 10 ? 8 : 16);
  for (const byte of text) put(byte, 8);
  put(2, 4);
  put(tail.length, version < 10 ? 9 : 11);
  for (const two of tail.match(/..?/g) ?? []) {
    const [a, b] = [...two].map((sign) => SIGNS.indexOf(sign));
    if (b === undefined) put(a!, 6);
    else put(45 * a! + b, 11);
  }
  const room = dataIn(version);
  put(0, Math.min(4, 8 * room - bits.length));
  put(0, -bits.length & 7);
  const data = Array.from({ length: bits.length / 8 }, (_, i) => bits.slice(8 * i, 8 * i + 8).reduce((n, bit) => 2 * n + bit, 0));
  for (let i = 0; data.length < room; i++) data.push(i % 2 ? 0x11 : 0xec);

  const [count, count2] = [BLOCKS[version - 1]!, REPAIR[version - 1]!];
  const short = Math.floor(room / count);
  let from = 0;
  // The last blocks may have one byte more
  const blocks = Array.from({ length: count }, (_, i) => data.slice(from, (from += short + (i >= count - (room % count) ? 1 : 0))));
  const repairs = blocks.map((block) => repair(block, count2));
  const turns = (all: number[][], most: number) => Array.from({ length: most }, (_, i) => all.flatMap((block) => (i < block.length ? [block[i]!] : []))).flat();
  return [...turns(blocks, short + 1), ...turns(repairs, count2)];
}

/** What is left when n, with `count` zeros behind it, is divided by `by`: the repair of the two short texts about the code itself */
const rest = (n: number, count: number, by: number): number => {
  let left = n << count;
  for (let bit = 31; bit >= count; bit--) if ((left >>> bit) & 1) left ^= by << (bit - count);
  return left;
};

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** How hard a code is to read, by the four rules of the standard: long lines, blocks of one colour, what looks like a corner, and more of one colour than of the other */
function hard(code: boolean[][]): number {
  const size = code.length;
  let sum = 0;
  const lines = [...code, ...code.map((_, x) => code.map((row) => row[x]!))];
  for (const line of lines) {
    const text = line.map(Number).join("");
    for (const { length } of text.match(/0{5,}|1{5,}/g) ?? []) sum += length - 2;
    for (let i = 0; i + 11 <= size; i++) if (text.startsWith("10111010000", i) || text.startsWith("00001011101", i)) sum += 40;
  }
  for (let y = 1; y < size; y++) for (let x = 1; x < size; x++) {
    const dark = code[y]![x];
    if (dark === code[y]![x - 1] && dark === code[y - 1]![x] && dark === code[y - 1]![x - 1]) sum += 3;
  }
  const dark = code.flat().filter(Boolean).length;
  return sum + 10 * Math.floor(Math.abs(20 * dark - 10 * size * size) / (size * size));
}

/** The code of head + tail as rows of squares, true for dark. tail: digits and capital letters. most: the largest version that may be used. null: it does not fit */
export function qrCode(head: string, tail: string, most: number): boolean[][] | null {
  let version = 1;
  while (version <= most && roomFor(head, version) < tail.length) version++;
  if (version > most) return null;

  const size = sizeOf(version);
  const code = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  /** What belongs to the frame, and so has no data */
  const frame = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const set = (x: number, y: number, dark: boolean) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    code[y]![x] = dark;
    frame[y]![x] = true;
  };
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  const square = (x: number, y: number, far: number) => {
    for (let dy = -far; dy <= far; dy++) for (let dx = -far; dx <= far; dx++) {
      const ring = Math.max(Math.abs(dx), Math.abs(dy));
      set(x + dx, y + dy, far === 4 ? ring !== 2 && ring !== 4 : ring !== 1);
    }
  };
  const corners = [[3, 3], [size - 4, 3], [3, size - 4]] as const;
  const at = middles(version);
  for (const y of at) for (const x of at) if (!corners.some(([cx, cy]) => Math.abs(cx - x) < 5 && Math.abs(cy - y) < 5)) square(x, y, 2);
  for (const [x, y] of corners) square(x, y, 4);

  /** The number of the mask, and that this is level L, twice */
  const label = (mask: number) => {
    const n = 8 | mask;
    const bits = ((n << 10) | rest(n, 10, 0x537)) ^ 0x5412;
    const bit = (i: number) => ((bits >> i) & 1) === 1;
    for (let i = 0; i < 15; i++) {
      set(8, i < 6 ? i : i < 8 ? i + 1 : size - 15 + i, bit(i));
      set(i < 8 ? size - 1 - i : i < 9 ? 7 : 14 - i, 8, bit(i));
    }
    set(8, size - 8, true);
  };
  label(0);
  if (version > 6) {
    const bits = (version << 12) | rest(version, 12, 0x1f25);
    for (let i = 0; i < 18; i++) {
      const [a, b] = [size - 11 + (i % 3), Math.floor(i / 3)];
      set(a, b, ((bits >> i) & 1) === 1);
      set(b, a, ((bits >> i) & 1) === 1);
    }
  }

  // The data goes up and down in columns of two, from the right, and past the dotted line on the left.
  const bytes = bytesOf(head, tail, version);
  let i = 0;
  for (let right = size - 1; right > 0; right -= right === 8 ? 3 : 2) {
    const up = ((size - 1 - (right < 6 ? right + 1 : right)) >> 1) % 2 === 0;
    for (let k = 0; k < size; k++) for (const x of [right, right - 1]) {
      const y = up ? size - 1 - k : k;
      if (frame[y]![x]) continue;
      code[y]![x] = (((bytes[i >> 3] ?? 0) >> (7 - (i & 7))) & 1) === 1;
      i++;
    }
  }

  const turn = (mask: number) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!frame[y]![x] && MASKS[mask]!(x, y)) code[y]![x] = !code[y]![x];
  };
  const marks = MASKS.map((_, mask) => {
    turn(mask);
    label(mask);
    const mark = hard(code);
    turn(mask); // and back
    return mark;
  });
  const best = marks.indexOf(Math.min(...marks));
  turn(best);
  label(best);
  return code;
}
