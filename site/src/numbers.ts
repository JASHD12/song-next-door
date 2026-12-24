// The visitor's own numbers: how many songs, by whom, from when. A stand-in until the real one comes.
import type { Library } from "./library.ts";
import type { Mine } from "./mine.ts";

export interface Count { name: string; songs: number }
export interface Numbers { /** Different songs, liked or played */ songs: number; singers: Count[] }

export const numbers = (_lib: Library, mine: Mine): Numbers => ({ songs: new Set([...mine.likes, ...mine.lately].map((s) => s.id)).size, singers: [] });
