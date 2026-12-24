import { asked } from "./shared.ts";

/** The page of the app for an address of the website: /song/tum-hi-ho-1073359419, /?song=1073359419, /?singer=Arijit+Singh, /?best=hi-1990 or /?chart=india */
export function pageFor(address: string): string {
  const url = new URL(address, "https://site.invalid");
  const what = asked(url);
  if (!what) return "/";
  if ("my" in what) return "/library"; // what somebody keeps in a browser is not on this phone
  if (!("song" in what)) return `/list${url.search}`;
  return Number.isSafeInteger(what.song) && what.song > 0 ? `/song/${what.song}` : "/";
}
