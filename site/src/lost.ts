// On the page "not found": an old address of a song still has its number, and the start page knows what to do with that.
import { asked, songLink } from "./address.ts";

const what = asked(location);
if (what && "song" in what) location.replace(songLink(what.song));
