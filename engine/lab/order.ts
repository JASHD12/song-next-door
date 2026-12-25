// The best order for up to 30 songs. Plain sums over whole numbers, no random numbers: every machine finds the same order.
// The Python side (order.py) says what the songs cost; it calls this file with node, so there is only one search to trust.
//
// step[i][j]  what it costs when songs i and j stand next to each other. BAN (order.py) for the same singer
// pull[i][j]  how much they want to be near each other: it counts for each place between them
//
// Both tables are the same in both directions. Song 0 stays first, because the visitor chose it. The search moves one song at a
// time, or turns a part around, as long as that makes the order cheaper. Usually that is not the very best order, but near it
// (tests/test_lab_order.py compares them).

/** So many songs at most. More would take longer than a visitor waits. */
export const MOST = 30;

export type Table = readonly (readonly number[])[];

const at = (table: Table, a: number, b: number) => table[a]![b]!;

export function cost(order: readonly number[], step: Table, pull: Table): number {
  let sum = 0;
  for (let i = 0; i < order.length; i++) {
    if (i) sum += at(step, order[i - 1]!, order[i]!);
    for (let j = i + 1; j < order.length; j++) sum += (j - i) * at(pull, order[i]!, order[j]!);
  }
  return sum;
}

/** Changes the order as long as it gets cheaper. */
function improve(order: number[], step: Table, pull: Table): number[] {
  const n = order.length;
  const next = (a: number, b: number) => (b < n ? at(step, order[a]!, order[b]!) : 0);
  // sums[k][m]: how much the song in place k is drawn to all songs in the places before m. With these sums a move costs a few
  // steps to judge, not hundreds. That counts, because the browser runs new code slowly the first time.
  const sums = order.map(() => new Array<number>(n + 1).fill(0));
  const add = () => {
    for (let k = 0; k < n; k++) {
      const [row, mine] = [sums[k]!, pull[order[k]!]!];
      for (let m = 0, sum = 0; m < n; m++) row[m + 1] = sum += mine[order[m]!]!;
    }
  };
  add();
  for (let better = true; better;) {
    better = false;
    // One song to another place: it slides past the others, one after the other, and each time two songs change places.
    for (let from = 1; from < n; from++) {
      const song = order[from]!, mine = sums[from]!;
      const leave = next(from - 1, from) + next(from, from + 1) - (from + 1 < n ? at(step, order[from - 1]!, order[from + 1]!) : 0);
      let best = 0, to = from;
      for (const way of [-1, 1]) {
        let far = 0;
        for (let place = from + way; place >= 1 && place < n; place += way) {
          // The song passes the one in this place. It comes nearer to all songs behind that one, which goes away from them.
          const other = order[place]!, theirs = sums[place]!, both = at(pull, song, other);
          const left = mine[place]! - theirs[place]!, right = mine[n]! - mine[place + 1]! - theirs[n]! + theirs[place + 1]!;
          far += way * (left - right + way * both);
          const [a, b] = way < 0 ? [place - 1, place] : [place, place + 1]; // now it stands between these two
          const enter = at(step, order[a]!, song) + (b < n ? at(step, song, order[b]!) : 0) - next(a, b);
          const gain = leave - enter - far;
          if (gain > best) [best, to] = [gain, place];
        }
      }
      if (to !== from) {
        order.splice(from, 1);
        order.splice(to, 0, song);
        add();
        better = true;
      }
    }
    // A part the other way round. Inside it all distances stay the same.
    for (let i = 1; i < n - 1; i++) {
      for (let j = i + 1; j < n; j++) {
        let change = at(step, order[i - 1]!, order[j]!) - next(i - 1, i);
        if (j + 1 < n) change += at(step, order[i]!, order[j + 1]!) - next(j, j + 1);
        for (let k = i; k <= j; k++) {
          const row = sums[k]!;
          change += (i + j - 2 * k) * (row[i]! + row[j + 1]! - row[n]!); // so many places to the right, times left side less right side
        }
        if (change < 0) {
          for (let l = i, r = j; l < r; l++, r--) [order[l], order[r]] = [order[r]!, order[l]!];
          add();
          better = true;
        }
      }
    }
  }
  return order;
}

/** The songs in their new order, as places in the old one. It begins from the old order and from "always on to the cheapest". */
export function arrange(step: Table, pull: Table): number[] {
  const n = step.length;
  if (n > MOST) throw new RangeError(`at most ${MOST} songs`);
  const old = Array.from({ length: n }, (_, i) => i);
  if (n < 3) return old;
  const near = [0];
  const left = old.slice(1);
  while (left.length) {
    const last = near[near.length - 1]!;
    const best = left.reduce((x, y) => (at(step, last, y) - at(pull, last, y) < at(step, last, x) - at(pull, last, x) ? y : x));
    near.push(best);
    left.splice(left.indexOf(best), 1);
  }
  const [one, two] = [improve(old, step, pull), improve(near, step, pull)];
  return cost(two, step, pull) < cost(one, step, pull) ? two : one;
}
