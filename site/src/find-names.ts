// Films and singers for the search box. A stand-in until the real one comes.
import type { Library } from "./library.ts";

/** address: where its songs are */
export interface Name { kind: "film" | "singer"; name: string; address: string }

export const findNames = (_lib: Library, _text: string): Name[] => [];
