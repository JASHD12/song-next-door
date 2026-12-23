// The start view: six songs to begin with, and the best-known songs of each language.
import { useEffect, useRef } from "preact/hooks";
import type { Library } from "./library.ts";
import type { Page } from "./page.ts";
import { EXAMPLES } from "./settings.ts";
import { SongLine, SongTile } from "./song.tsx";
import { buttonLanguages, languageName } from "./words.ts";

export function Start({ page, lib }: { page: Page; lib: Library }) {
  const examples = EXAMPLES.map((id) => lib.shop.rowOf.get(id)).filter((row) => row !== undefined);
  // The list opens below the buttons, which may be the bottom of the screen: show at least where it begins.
  const list = useRef<HTMLHeadingElement>(null);
  const opened = useRef(page.language);
  useEffect(() => {
    if (page.language && page.language !== opened.current) list.current?.scrollIntoView({ block: "nearest" });
    opened.current = page.language;
  }, [page.language]);
  return (
    <>
      <section aria-labelledby="examples">
        <h2 id="examples">Start with one of these</h2>
        <ul class="tiles">{examples.map((row) => <li key={row}><button type="button" class="line" onClick={() => page.pick(row)}><SongTile lib={lib} row={row} /></button></li>)}</ul>
      </section>
      <section aria-labelledby="languages">
        <h2 id="languages">Or choose a language</h2>
        <div class="choices">
          {buttonLanguages(lib).map(([code, name]) => (
            <button key={code} type="button" class="button" aria-expanded={page.language === code} onClick={() => page.list(code)}>{name}</button>
          ))}
        </div>
        {page.language && (
          <>
            <h3 ref={list}>Best known in {languageName(lib, page.language)}</h3>
            <ul class="lines">{lib.shop.popular(page.language).slice(0, 12).map((row) => <li key={row}><button type="button" class="line" onClick={() => page.pick(row)}><SongLine lib={lib} row={row} /></button></li>)}</ul>
          </>
        )}
      </section>
    </>
  );
}
