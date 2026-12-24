// Links from outside: the website's addresses, and the app's own songnextdoor://. The phone hands them over here, whether the app is closed or open.
import { Linking } from "react-native";
import { browserFor, pageFor } from "../links.ts";
import { SITE } from "../settings.ts";

/** Milliseconds. If the same address is back so soon, the phone has given it to the app again, and not to a browser */
const ROUND = 5000;
let sent = { address: "", at: 0 };

/** The page to open. null: the app stays where it is */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
  try {
    if (!/^https?:/i.test(path)) return path;
    const address = browserFor(path, SITE);
    if (!address) return pageFor(path);
    const back = address === sent.address && Math.abs(Date.now() - sent.at) < ROUND;
    sent = { address, at: Date.now() };
    if (!back) Linking.openURL(address).catch(() => { /* there is no browser */ });
    return initial ? "/" : null;
  } catch {
    return "/"; // this is no address at all
  }
}
