// On the page "not found": an old address of a song still has its number, and the start page knows what to do with that. And a shared list whose
// # has become %23 on its way is still whole, so it gets its address back.
import { asked, mended, songLink } from "./address.ts";

const what = asked(location);
const list = mended(location.pathname);
if (what && "song" in what) location.replace(songLink(what.song));
else if (list) location.replace(list);
