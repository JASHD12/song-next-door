// Fingers that are quick or shake often tap twice. What a second tap takes back must not happen by that.
import { useRef } from "react";

/** So long, in milliseconds, a second tap on the same thing is taken for a part of the first */
export const TWICE = 400;

/** const once = useOnce(); onPress={() => once("like", like)}: another name is another thing, which counts at once */
export function useOnce(): (name: string, tap: () => void) => void {
  const last = useRef(new Map<string, number>()).current;
  return (name, tap) => {
    const now = performance.now();
    if (now - (last.get(name) ?? -Infinity) < TWICE) return;
    last.set(name, now);
    tap();
  };
}
