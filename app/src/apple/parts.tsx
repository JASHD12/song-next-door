// Placeholder until the real part arrives. Its owner replaces the whole file.
import type { Kept } from "../contracts.ts";

export function Cover(_: { id: number; title: string; size: number }) { return null; }
/** Clip button, badge and "provided courtesy of iTunes" */
export function Listen(_: { id: number; title: string; wall: number; onClip?: (() => void) | undefined; onBadge?: (() => void) | undefined }) { return null; }
/** "Open the full song", with its panel */
export function OpenFull(_: { song: Kept; wall: number; onOpen?: (() => void) | undefined }) { return null; }
/** The text and the two buttons of section 7.5 */
export function Question(_: { onAnswer: () => void }) { return null; }
export function UsualApp(_: { value: string | undefined; onChange: (name: string) => void }) { return null; }
