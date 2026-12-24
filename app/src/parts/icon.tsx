// Placeholder until the real part arrives. Its owner replaces the whole file.
export type IconName =
  | "home" | "search" | "library" | "settings" | "back" | "close" | "menu" | "heart" | "heart-full" | "plus" | "share" | "check" | "delete" | "edit" | "up" | "down" | "go" | "history"
  | "play" | "pause" | "next" | "previous" | "shuffle" | "repeat" | "repeat-one" | "sleep" | "queue";

export function Icon(_: { name: IconName; size?: number | undefined; colour?: string | undefined }) { return null; }
