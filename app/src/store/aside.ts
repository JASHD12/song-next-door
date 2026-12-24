// A broken database gets another name, so that a new one can begin in its place and nobody's likes are thrown away.
import { defaultDatabaseDirectory } from "expo-sqlite";

/** SQLite keeps an unfinished change in a file beside the database. It belongs to the old file: beside the new one it would do harm */
const BESIDE = ["-journal", "-wal", "-shm", ""];

export async function setAside(name: string, newName: string): Promise<void> {
  // Loaded only now: nearly nobody ever needs it
  const { File } = require("expo-file-system") as typeof import("expo-file-system");
  for (const end of BESIDE) {
    const file = new File(`file://${defaultDatabaseDirectory}`, name + end);
    if (file.exists) file.rename(newName + end);
  }
}
