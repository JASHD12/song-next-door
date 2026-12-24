// A broken library gets another name, with the files that SQLite had beside it, and nothing is deleted.
import { expect, it, jest } from "@jest/globals";
import { Directory, File, Paths } from "expo-file-system";
import { setAside } from "./aside.ts";

// The phone gives this folder without "file://" in front
jest.mock("expo-sqlite", () => ({ defaultDatabaseDirectory: "/mock/document/SQLite" }));

it("takes along the unfinished change, and leaves all other files", async () => {
  const folder = new Directory(Paths.document, "SQLite");
  folder.create();
  for (const name of ["library.db", "library.db-journal", "other.db", "library.db.txt"]) await new File(folder, name).write(name);
  await setAside("library.db", "library-broken-5.db");
  const files = folder.list().map((file) => [file.name, (file as File).textSync()]).sort();
  expect(files).toEqual([["library-broken-5.db", "library.db"], ["library-broken-5.db-journal", "library.db-journal"], ["library.db.txt", "library.db.txt"], ["other.db", "other.db"]]);
});
