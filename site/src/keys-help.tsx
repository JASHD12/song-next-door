// The panel that explains the keys. The keys themselves are in keys.tsx, which the first view needs.
import { useLayoutEffect, useRef } from "preact/hooks";
import { keysOf } from "./keys.tsx";
import type { Page } from "./page.ts";
import { FULL } from "./settings.ts";
import { Sheet } from "./sheet.tsx";

/** What stands on a key, and how a screen reader says it: most of them pass over a lone "?" without a word */
const FACE: Record<string, [shown: string, said?: string]> = { " ": ["Space"], "/": ["/", "Slash"], "?": ["?", "Question mark"] };

function Face({ name }: { name: string }) {
  const [shown, said] = FACE[name] ?? [name.toUpperCase()];
  return <kbd>{said ? <><span aria-hidden="true">{shown}</span><span class="unseen">{said}</span></> : shown}</kbd>;
}

/** The panel with all keys. */
export function KeysHelp({ page }: { page: Page }) {
  const { listening, look, own, panel } = page;
  const beside = listening?.open ?? false;
  const on = own?.mine.keys !== false;
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => heading.current?.focus(), []);

  // Like every panel it makes room for the next one, and goes with the page on which it was opened, and with the dock.
  const from = useRef({ beside, count: look.count });
  useLayoutEffect(() => {
    if (panel || listening?.listed || beside !== from.current.beside || look.count !== from.current.count) page.help(false);
  });

  return (
    <Sheet beside={beside} class="keys" labelledby="keys" gone={() => page.help(false)}>
      {(close) => (
        <>
          <div class="head">
            <h2 id="keys" tabIndex={-1} ref={heading}>Keyboard</h2>
            <button type="button" onClick={close}>Close</button>
          </div>
          {/* Before the list: beside the dock the panel is low, and this must be in sight */}
          <button type="button" class="check" role="switch" aria-checked={on} aria-describedby="keys-off" onClick={() => own?.setKeys(!on)}><span class="box" /> Use these keys</button>
          <p id="keys-off" class="hint">{on ? "They do nothing while you type." : "They are off. “Keyboard” at the end of the page opens this list."}</p>
          <dl>
            {keysOf(FULL).map(({ keys, says }) => (
              <div key={says}>
                <dt>{keys.map((name, i) => <span key={name}>{i > 0 && " or "}<Face name={name} /></span>)}</dt>
                <dd>{says}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </Sheet>
  );
}
