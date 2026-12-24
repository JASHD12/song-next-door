import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { it } from "@jest/globals";
import { BUILT_IN, builtIn } from "../data.ts";
import { type Card, choose, deal, type Library, NOTHING, type NextFile, openLibrary } from "../shared.ts";
it("literal rule against filling up", async () => {
  const lib: Library = await openLibrary(builtIn());
  const { shop } = lib;
  for (let n = 0; n < 256; n++) for (const [id, list] of Object.entries(JSON.parse(readFileSync(path.join(__dirname, `../../../site/public/data/${BUILT_IN}/next/${n}.json`), "utf8")) as NextFile)) shop.next.set(shop.rowOf.get(Number(id)) ?? -1, list);
  const go = (row: number, fill: boolean) => {
    const m = choose(NOTHING, row);
    let shown: number[] = [];
    const seen = new Set<number>(); let last: number[] = []; let same = 0; let fresh = 0; let emptied = 0; let least = 9;
    for (let i = 0; i < 50; i++) {
      let cards: Card[] = deal(shop, { ...m, shown }).cards;
      if (cards.length < 5) {
        if (!fill) { const again = deal(shop, { ...m, shown: [] }).cards; if (again.length > cards.length) { cards = again; shown = []; emptied++; } }
        else {
          const own = cards.length === 4 && cards.every((c) => c.src === "new" || c.because >= 0);
          const known = own ? deal(shop, { ...m, shown: cards.map((c) => c.row) }).cards.find((c) => c.src === "popular") : undefined;
          if (known) cards = [...cards, known];
          else { const again = deal(shop, { ...m, shown: [] }).cards; if (again.length > cards.length) { cards = again; shown = []; emptied++; } }
        }
      }
      const rows = cards.map((c) => c.row);
      least = Math.min(least, rows.length);
      if (new Set(rows.map((r) => shop.base(r))).size !== rows.length) throw new Error("twice in one set");
      same += rows.filter((c) => last.includes(c)).length;
      fresh += rows.filter((c) => !seen.has(c)).length;
      rows.forEach((c) => seen.add(c)); last = rows; shown = [...shown, ...rows];
    }
    return { distinct: seen.size, same, emptied, least };
  };
  const languages = [...new Set(shop.songs.map((s) => s.language))];
  const out: string[] = ["language songs | literal: distinct songs in 50 sets, repeated from the set just before, times emptied, least cards | filled up: the same"];
  for (const l of languages) {
    const rows = shop.songs.flatMap((s, r) => (s.language === l ? [r] : []));
    const some = rows.length > 30 ? Array.from({ length: 30 }, (_, i) => rows[Math.floor((i * rows.length) / 30)]!) : rows;
    const avg = (xs: number[]) => (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1);
    const show = (fill: boolean) => { const r = some.map((row) => go(row, fill)); return `${avg(r.map((x) => x.distinct))} (least ${Math.min(...r.map((x) => x.distinct))}), ${avg(r.map((x) => x.same))}, ${avg(r.map((x) => x.emptied))}, ${Math.min(...r.map((x) => x.least))}`; };
    out.push(`${l || "-"} ${rows.length} | ${show(false)} | ${show(true)}`);
  }
  writeFileSync("/tmp/claude-0/s/631886491561/scratchpad/many2.txt", out.join("\n"));
}, 600_000);
