// What stands above the page once the visitor asks for it: the panel of a song, "Up next", the dock and the help for the keys. And the houses next
// door under a list. All of it is in one file of its own, because nobody needs it for the first picture. late.tsx loads it.
import "./parts.css";
import { Dock } from "./dock.tsx";
import { KeysHelp } from "./keys-help.tsx";
import type { Page } from "./page.ts";
import { Panel } from "./panel.tsx";
import { UpNext } from "./up-next.tsx";

export { Related } from "./related.tsx";

export function Parts({ page }: { page: Page }) {
  const { lib, listening, playing } = page;
  return (
    <>
      {page.panel && <Panel key={page.panel.row} page={page} song={page.panel} />}
      {lib && listening?.listed && playing && <UpNext page={page} lib={lib} listening={listening} song={playing} />}
      {listening && playing && <Dock page={page} listening={listening} song={playing} />}
      {page.helps && <KeysHelp page={page} />}
    </>
  );
}
