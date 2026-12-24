// The test copy on GitHub Pages does not stand at "/" but in a folder: see site/.env.pages. The rest of the site knows nothing of that. It names
// every page and file as if it stood at "/", and only where an address goes to the browser, or comes from it, the folder is added or taken away.
// Not in address.ts, because the phone app uses that file too.

/** "/song-next-door" on the test copy, "" on the real site */
const FOLDER: string = import.meta.env.VITE_FOLDER ?? "";

/** An address of ours as the browser needs it */
export const placed = (address: string): string => FOLDER + address;

/** Where the browser is, without the folder */
export const standing = (): { pathname: string; search: string } => ({ pathname: location.pathname.slice(FOLDER.length) || "/", search: location.search });
