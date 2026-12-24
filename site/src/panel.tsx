// The panel "More" of a song: its place in the queue, and its links to other apps. It never shows a cover or a clip: Apple's may not
// promote another service.
import { useState } from "preact/hooks";
import { appLinks } from "./apps.ts";
import type { Library } from "./library.ts";
import type { Page } from "./page.ts";
import { Sheet } from "./sheet.tsx";
import { posterSize } from "./song.tsx";
import { factsOf } from "./words.ts";

export function Panel({ page, lib, row }: { page: Page; lib: Library; row: number }) {
  const { title, singers } = factsOf(lib, row);
  const { listening } = page;
  const [said, say] = useState("");
  const line = (where: "playNext" | "add", words: string) => () => {
    listening?.[where](row);
    say(words);
  };
  return (
    <Sheet beside={listening?.open ?? false} labelledby="panel" describedby="searches" gone={() => page.open(null)}>
      {(close) => (
        <>
          <h2 id="panel" class={posterSize(title)}>{title}</h2>
          {singers[0] && <p>{singers[0]}</p>}
          {listening?.open && !listening.asks && listening.row !== row && listening.videoOf(row) && (
            <>
              <div class="choices">
                <button type="button" class="button" onClick={line("playNext", "It plays after this song.")}>Play next</button>
                <button type="button" class="button" onClick={line("add", "It is the last of your songs now.")}>Add to the queue</button>
              </div>
              <p class="hint" role="status">{said}</p>
            </>
          )}
          <ul>
            {appLinks(title, singers[0] ?? "").map(([name, address]) => <li key={name}><a class="button" href={address} target="_blank" rel="noopener" onClick={() => page.left(row)}>{name}</a></li>)}
          </ul>
          <p id="searches" class="hint">Each app opens with a search for this song.</p>
          <button type="button" class="button wide" onClick={close}>Close</button>
        </>
      )}
    </Sheet>
  );
}
