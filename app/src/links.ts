// What an address of the website means in the app. `asked` of the website's address.ts reads it, so both always agree.
import { asked, bestList, chartList, filmList, languageList, mended, singerList } from "./shared.ts";

/** Stands in where an address has no host of its own. Nobody ever calls it */
const NOWHERE = "https://site.invalid";
/** Letters. More than any film or singer needs: the longest name in our list has 64 */
const LONGEST = 300;
/** Letters of a shared list. 200 songs with the longest name take 1,700: see list-link.ts */
const LETTERS = 2000;

const cut = (name: string) => name.slice(0, LONGEST);
const list = (address: string) => `/list${address.slice(1)}`;
/** With the # of a shared list, also if a program has written it as %23 */
function read(address: string): URL {
  const url = new URL(address, NOWHERE);
  const shared = mended(url.pathname);
  return shared ? new URL(shared, NOWHERE) : url;
}

/**
 * The page of the app for an address of the website: /song/tum-hi-ho-1073359419, /?song=1073359419, /?singer=Arijit+Singh,
 * /?song=…&chart=kn, /?film=…&of=…, /?language=Tamil, /?best=hi-1990, /?chart=india, or a shared list: /list#…. Home for anything else.
 */
export function pageFor(address: string): string {
  const url = read(address);
  const what = asked(url);
  if (!what) return "/";
  if ("song" in what) return Number.isSafeInteger(what.song) && what.song > 0 ? `/song/${what.song}${what.chart ? `?chart=${what.chart}` : ""}` : "/";
  if ("my" in what) return "/library"; // what somebody keeps in a browser is not on this phone
  // A page of the app gets its list as a parameter. The part behind the # has only letters and digits. What a chat has put behind them goes
  if ("shared" in what) return `/shared?list=${/^#?([0-9A-Za-z]*)/.exec(url.hash)?.[1]?.slice(0, LETTERS) ?? ""}`;
  if ("singer" in what) return list(singerList(cut(what.singer)));
  if ("film" in what) return list(filmList(cut(what.film), what.of));
  if ("language" in what) return list(languageList(cut(what.language)));
  if ("best" in what) return list(bestList(what.best.language, what.best.decade));
  if ("chart" in what) return list(chartList);
  return "/"; // /?find=…: only the website has a page of all finds
}

/**
 * The address to open in the browser, if only the website has this page: /about, /privacy, and pages that came after this build.
 * "": the app has it. Addresses below /song/ and shared lists are never sent away, not even broken ones: the phone gives those to the app, so
 * the browser would send them back without end. The host is always our own, whatever stands in the link. site: "" while it has none.
 */
export function browserFor(address: string, site: string): string {
  const url = read(address);
  if (!site || url.pathname === "/" || url.pathname.startsWith("/song/") || asked(url)) return "";
  return site + url.pathname + url.search + url.hash;
}
