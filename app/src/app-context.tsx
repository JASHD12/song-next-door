// Hands the parts of the app to every page and component: const { store, songs } = useApp(); useWatch(store, songs);
import { createContext, type ReactNode, useCallback, useContext, useSyncExternalStore } from "react";
import type { App, Watched } from "./contracts.ts";

const Context = createContext<App | null>(null);

export const AppProvider = ({ app, children }: { app: App; children?: ReactNode }) => <Context.Provider value={app}>{children}</Context.Provider>;

export function useApp(): App {
  const app = useContext(Context);
  if (!app) throw new Error("useApp() needs an <AppProvider> around it");
  return app;
}

/** How often each part has changed, and the components to draw after its next change. One watcher for each part, however many rows are on screen */
interface Changes { count: number; draw: Set<() => void> }
const seen = new WeakMap<Watched, Changes>();

function changesOf(thing: Watched): Changes {
  let changes = seen.get(thing);
  if (!changes) {
    const all: Changes = (changes = { count: 0, draw: new Set() });
    seen.set(thing, all);
    thing.watch(() => {
      all.count++;
      for (const draw of [...all.draw]) draw();
    });
  }
  return changes;
}

/** Draws the component again after every change of these parts, also after one that came between drawing and now. Always the same parts, in the same order */
export function useWatch(...things: Watched[]): void {
  const watch = useCallback((draw: () => void) => {
    const all = things.map(changesOf);
    for (const { draw: set } of all) set.add(draw);
    return () => { for (const { draw: set } of all) set.delete(draw); };
  }, things);
  useSyncExternalStore(watch, () => things.reduce((sum, thing) => sum + changesOf(thing).count, 0));
}
