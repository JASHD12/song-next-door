// Endless songs from one song, singer or film. A stand-in until the real one comes.
import type { Asked } from "./address.ts";

/** Where a radio begins, written as in an address: songs by Apple's number, films together with one of their songs */
export type Seed = Extract<Asked, { song: number } | { singer: string } | { film: string }>;
