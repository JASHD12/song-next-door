// Placeholder until the real part arrives. Its owner replaces the whole file.
import type { SQLiteDatabase } from "expo-sqlite";

/** The text of the file of "Save my library" */
export async function writeLibrary(_db: SQLiteDatabase, _now: number): Promise<string> { return ""; }

/** Adds what is in such a text, all or nothing. false: it is not a saved library, and nothing has changed */
export async function readLibrary(_db: SQLiteDatabase, _text: string): Promise<boolean> { return false; }
