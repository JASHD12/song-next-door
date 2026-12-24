// The question before anything of the visitor's songs is kept on this device. A stand-in until the real one comes.
import type { Own } from "./mine.ts";

/** Shown while own.asks is true. */
export function Keep({}: { own: Own }) {
  return null;
}
