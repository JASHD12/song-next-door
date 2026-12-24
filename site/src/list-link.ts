// A list of songs as a link: the songs stand behind the #, so they never reach our server. A stand-in until the real one comes.
import { SHARED } from "./address.ts";

/** songs: Apple's numbers, in order */
export interface Link { name: string; songs: number[] }

/** Where this list leads, without the name of the site: location.origin + listLink(list) */
export const listLink = (_list: { name: string; songs: { id: number }[] }): string => `${SHARED}#`;
/** What stands behind the #. null: not a list of ours */
export const readLink = (_hash: string): Link | null => null;
