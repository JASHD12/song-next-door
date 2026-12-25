// Rule 5: reasons are exact. 5,000 cards of made-up visits with the real songs: each reason is compared with songs.json, and with what stands on the page.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { openLibrary } from "../src/library.ts";
import { choose, deal, NOTHING, skip } from "../src/memory.ts";
import { FANS, FILM, GUESS, type Next, PLAYED, POPULAR, SINGER, WORLD } from "../src/rank.ts";
import type { NextFile, SongFile } from "../src/types.ts";
import { explained } from "../src/explain.ts";
import { cardReason } from "../src/why.ts";
import { factsOf, nextFacts } from "../src/words.ts";

const data = path.join(import.meta.dirname, "../public/data");
const read = <T>(name: string): T => JSON.parse(readFileSync(path.join(data, name), "utf8")) as T;
const CARDS = 5000;

it("5,000 cards: every reason is true, and the visitor can see from the page what it is about", { timeout: 60_000 }, async () => {
  const { version } = read<{ version: string }>("version.json");
  const lib = await openLibrary(read<SongFile>(`${version}/songs.json`));
  const { shop } = lib;
  for (const name of readdirSync(path.join(data, version, "next"))) for (const [id, list] of Object.entries(read<NextFile>(`${version}/next/${name}`))) shop.next.set(shop.rowOf.get(Number(id)) ?? -1, list as Next[]);
  let seed = 7;
  const random = () => (seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32;
  const count = { cards: 0, played: 0, film: 0, singer: 0, fans: 0, popular: 0, guess: 0, bare: 0, liked: 0, tap: 0 };
  const wrong: string[] = [];
  while (count.cards < CARDS) {
    let here = Math.floor(random() ** 2 * shop.shipped);
    let memory = choose(NOTHING, here);
    const likes = new Set<number>();
    const liked = (id: number) => likes.has(id);
    for (let round = 0; round < 4 && count.cards < CARDS; round++) {
      const { cards, memory: after } = deal(shop, memory, random);
      const now = factsOf(lib, here);
      memory = after;
      for (const card of cards) {
        const [song, from] = [shop.song(card.row), card.because < 0 ? null : shop.song(card.because)];
        const says = cardReason(lib, card, here, liked);
        const about = explained(lib, card, here, liked);
        const facts = factsOf(lib, card.row);
        const line = nextFacts(facts, now, says).join(" · ");
        const theirs = from && factsOf(lib, card.because);
        const fault = (what: string) => wrong.push(`${what}: “${says}” at ${facts.title} (${line}) after ${now.title}`);
        count.cards++;
        if (card.reason !== POPULAR && from && likes.has(from.id) && card.because !== here) {
          count.liked++;
          if (!says.startsWith(`You liked ${from.title}. `)) fault("does not say that the like brought it");
        }
        // Is it true?
        if (card.reason === PLAYED) {
          count.played++;
          if (!shop.next.get(card.because)?.some(([row, , why]) => row === card.row && why === PLAYED)) fault("nobody counted that");
        } else if (card.reason === FILM) {
          count.film++;
          if (song.film < 0 || song.film !== from?.film) fault("not the same film");
        } else if (card.reason === SINGER) {
          count.singer++;
          const name = /lso by (.+?)(, like .+)?$/.exec(says)?.[1] ?? "";
          if (!facts.singers.includes(name) || !theirs?.singers.includes(name)) fault("not by both");
          if (!line.includes(name)) fault("the card does not name them");
        } else if (card.reason === FANS) {
          count.fans++;
          if (!says.endsWith(`Fans of ${theirs?.singers[0]} also play ${facts.singers[0]}`) || !line.includes(facts.singers[0] ?? "-")) fault("other singers");
        } else if (card.reason === POPULAR) {
          count.popular++;
          if (says !== (song.language === WORLD ? "Popular international song" : facts.language ? `Popular in ${facts.language}` : "Popular")) fault("another language");
          if (shop.popular(song.language).indexOf(card.row) >= 200) fault("not well known");
        } else if (card.reason === GUESS) {
          count.guess++;
          if (/^Only our guess$/.test(says)) count.bare++;
          if (/\b[Ii]n [A-Z]|nternational/.test(says.replace(`You liked ${from?.title}. `, "").replace(`, like ${from?.title}`, "")) && (song.language !== from?.language || !facts.language)) fault("another language");
          const years = /from the (\d+)s/i.exec(says)?.[1];
          if (years && ![song.year, from?.year].every((year) => year && year - (year % 10) === Number(years))) fault("another time");
        }
        // Can it be seen what it is about? The song on screen, or one that the reason names, or, after a tap, one that is named there
        const title = from?.title ?? "";
        if (from && card.reason !== POPULAR && card.because !== here && !says.includes(title)) {
          if (about.includes(`“${title}”`)) count.tap++;
          else fault("names no song");
        }
        if (/undefined|null|NaN|“”|You might/.test(says + about)) fault(about);
        if (random() < 0.15) [memory] = [choose(memory, card.row), likes.add(song.id)];
        else if (random() < 0.15) memory = skip(memory, card.row);
      }
      if (cards.length && random() < 0.5) memory = choose(memory, (here = cards[Math.floor(random() * cards.length)]!.row));
    }
  }
  expect(wrong).toEqual([]);
  // Only "Fans of … also play …" after an earlier song needs a tap to name that song
  expect(count.tap).toBeLessThan(CARDS / 100);
});
