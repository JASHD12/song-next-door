// The real cache folder of the phone. What each call has to do stands in contracts.ts. Tests of other parts take src/test/disk.ts instead.
import { Directory, File, Paths } from "expo-file-system";
import type { Disk } from "../contracts.ts";

/** "next/<version>/12.json" -> its place in the cache folder. Each part is a name of its own, so that nothing in it can lead elsewhere */
const parts = (path: string): string[] => path.split("/").filter((name) => name && name !== "." && name !== "..");
const fileAt = (path: string): File => new File(Paths.cache, ...parts(path));
const folderAt = (path: string): Directory => new Directory(Paths.cache, ...parts(path));

/** Android does not make the folders on the way by itself */
const wayTo = (file: File): void => { file.parentDirectory.create({ intermediates: true, idempotent: true }); };

export class PhoneDisk implements Disk {
  async read(path: string): Promise<string | null> {
    const file = fileAt(path);
    return file.exists ? file.text() : null;
  }

  async write(path: string, text: string): Promise<void> {
    const file = fileAt(path);
    wayTo(file);
    await file.write(text);
  }

  async move(from: string, to: string): Promise<void> {
    const place = fileAt(to);
    wayTo(place);
    await fileAt(from).move(place, { overwrite: true });
  }

  async remove(path: string): Promise<void> {
    if (!parts(path).length) return; // never the whole cache folder: other parts of the phone's software keep things in it
    for (const thing of [fileAt(path), folderAt(path)]) if (thing.exists) thing.delete();
  }

  async list(folder: string): Promise<string[]> {
    const there = folderAt(folder);
    return there.exists ? there.list().map((thing) => thing.name) : [];
  }
}
