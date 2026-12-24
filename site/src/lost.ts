// On the page "not found": an old address of a song still has its number, and the start page knows what to do with that. And a shared list whose
// # has become %23 on its way is still whole, so it gets its address back.
import { asked, mended, SHARED, songLink } from "./address.ts";
import { placed, standing } from "./folder.ts";

const what = asked(standing());
const list = mended(standing().pathname);
if (what && "song" in what) location.replace(placed(songLink(what.song)));
else if (list) location.replace(placed(list));
// GitHub Pages does not know /list/ with a slash at its end. Cloudflare goes from there to /list by itself.
else if (what && "shared" in what && location.pathname.endsWith("/")) location.replace(placed(SHARED) + location.hash);
