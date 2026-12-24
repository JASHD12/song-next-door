import { pageFor } from "../links.ts";

/** Links from outside: the website's addresses, and the app's own songnextdoor:// */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    return /^https?:/.test(path) ? pageFor(path) : path;
  } catch {
    return "/";
  }
}
